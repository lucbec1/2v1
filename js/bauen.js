// Reiter „Bauen“ (Anforderungen v2, Abschnitt 5): Input → Lesart bestätigen → drei Vorschläge → Übernehmen.
import { getCtx, esc, toast, imgUrl, slug } from './ctx.js';
import { ask, errMsg, shrink, toBlobs } from './ki.js';
import { diagramSVG } from './pitchdraw.js';
import { mountFeldschema, raumText as raumLabel } from './feldschema.js';
import { icon } from './icons.js';
import { subscribe } from './db.js';
import { lesartPrompt, normalizeLesart, raumFehlt, raumIstPflicht, vorschlagPrompt, buildVorschlag } from './vorschlaege.js';
import { STAGES, STUFEN_JE_TEIL, TEILE, METH, LOADS, GOALS, ELEM, PHASEN, TF_PARTS, SIT_NAMEN } from './konst.js';
import { LOESUNGEN, loesungById } from '../data/loesungen.js';
import { coachingSicht } from './schema.js';
import { saveForms } from './formspeichern.js';
import { kbAuswahl } from './kb-auswahl.js';
import { initStil, stilText, stilProfil, vorbilderFuer, vorbilderText } from './stil.js';
import { appPruefung, pruefPrompt, normalizePruefung, nachbesserPrompt, abschluss, PUNKTE } from './pruefung.js';
import { grundideePrompt, normalizeGrundidee, stufePrompt, zeichnenPrompt, zusammenfuehren } from './reihe.js';
import { sitPikto, ebenenPikto, phaseIcon, elementIcon, spielerIcon, extraIcon, treppe, teilKachel } from './piktos.js';

let root = null, KNOW = [], RULES = [];
const fresh = () => ({
  shots: [], text: '', feld: null, tw: 0, teil: '', marks: [], markRole: 'A', markOpen: false, shot: 0, inOpen: true,
  lesart: null, lesartBusy: false, lesartOpen: false, cards: null, idee: null, ideeBusy: false, ideeErr: '', leitlinienAus: false, verwerfen: null, gruende: [], reiheId: null, onSaved: null, zurueck: null, busy: false, versucht: false, szene: null,
});
let S = fresh();

/* ---------- Wissensbasis für die Prompts ---------- */
function kbText(fall = {}) {
  const k = [];
  k.push('GRUNDSITUATIONEN UND IHRE FESTEN LÖSUNGEN (nicht erweitern): ' + Object.values(LOESUNGEN).map((d) => `${d.titel}: ${d.loesungen.map((l) => l.name).join(', ')}`).join(' | '));
  k.push('2V1-BEZUG: direkt (Kern ist ein 2v1) / indirekt (Überzahl entsteht, nicht Fokus, z. B. Rondo 4v2) / keiner. Ebenen: eine oder zwei (2v1-Ketten).');
  k.push('STUFEN DER PETERS-REIHE: ' + STAGES.map((s) => `${s.n} ${s.name}: ${s.idea}`).join(' | '));
  // Relevanz-Auswahl statt alphabetisch abschneiden (Abschnitt 17.5): Dossier und Methodik-Kern immer, der Rest nach Passung
  const auswahl = kbAuswahl(KNOW, fall);
  if (auswahl.text) k.push(`WISSEN AUS LUCAS VAULT (${auswahl.eintraege.length} von ${KNOW.length} Einträgen, nach Passung gewählt): ` + auswahl.text);
  return k.join('\n');
}
const regelnText = () => [...RULES].filter((r) => !r.archived).sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0)).slice(0, 80).map((r) => `${r.fav ? '★ ' : ''}${r.id} | ${r.title} | ${r.method || ''} | ${(r.effect || '').slice(0, 90)}`).join('\n') || '(leer)';
const favRegeln = () => RULES.filter((r) => r.fav && !r.archived);
const marksText = () => (S.marks.length ? `AUSGESCHNITTENE SZENE: Luca hat im Screenshot die relevanten Spieler markiert (O = Angreifer/OFF, D = Verteidiger/DEF, N = neutral). Positionen in % von Bildbreite/-höhe: ${S.marks.map((m, i) => `${({ A: 'O', V: 'D', N: 'N' })[m.c]}${i + 1} Bild ${m.i + 1} (${m.x}|${m.y})`).join(', ')}. Baue die Form aus genau dieser Gruppe; Unmarkierte gehören nicht dazu (höchstens als Torhüter).` : '');

/* ---------- Eingabe ---------- */
const inputOk = () => (S.shots.length || S.text.trim()) && S.feld >= 1 && !!S.teil;
export async function addShots(files) {
  // Luca 11.12.: Die KI baut nicht mehr selbst aus Screenshots. Screenshots gehen immer in „Szene nachzeichnen“.
  if (window.__ws && window.__ws.nachzeichnen) { const f = [...(files || [])].find((x) => x && x.type && x.type.startsWith('image/')); if (f) window.__ws.nachzeichnen(f); return; }
  const imgs = [...files].filter((f) => f && f.type && f.type.startsWith('image/')).slice(0, 3 - S.shots.length);
  if (!imgs.length) return;
  for (const f of imgs) S.shots.push(await shrink(f));
  if (location.hash.slice(1) !== 'bauen' && location.hash !== '' && location.hash !== '#') location.hash = 'bauen';
  render();
}

/* ---------- Schritt 2: Lesart ---------- */
async function lesen() {
  if (S.busy) return;
  if (!inputOk()) { S.versucht = true; render(); return; }
  S.busy = true; S.lesartBusy = true; S.inOpen = false; S.lesart = null; S.cards = null; render();
  try {
    const imgs = await toBlobs(S.shots, (id) => imgUrl(id));
    const r = await ask(lesartPrompt({ text: S.text.trim(), kb: kbText({ teil: S.teil, text: S.text }), marks: marksText() }), imgs);
    S.lesart = normalizeLesart(r, { hasShots: S.shots.length > 0 });
    S.lesartOpen = true;
  } catch (e) { toast(errMsg(e)); S.inOpen = true; }
  S.busy = false; S.lesartBusy = false; render();
}

/* ---------- Schritt 3: drei Vorschläge als echte Peters-Reihe (W35) ---------- */
// Ablauf: Grundidee der Reihe (1 Anfrage) → je Stufe ausformulieren (3 parallel) → je Stufe zeichnen (3 parallel).
const shotIdsNow = () => (S.shots.length ? S.shots.map((s, i) => (typeof s === 'string' ? s : `neu-${i}`)) : []);
const regelTitel = (id) => { const r = RULES.find((x) => x.id === id); return r ? `${r.title}${r.effect ? ' – ' + String(r.effect).slice(0, 120) : ''}` : ''; };
async function bauen() {
  if (!S.lesart || raumFehlt(S.lesart)) return;
  S.lesartOpen = false;
  const stufen = STUFEN_JE_TEIL[S.teil] || [2, 3, 4];
  S.cards = stufen.map((st, i) => ({ stufe: st, pos: i + 1, status: 'busy', msg: 'Wartet auf die Grundidee …', doc: null, sel: true }));
  const imgs = await toBlobs(S.shots, (id) => imgUrl(id));
  await grundidee(imgs);
}
async function grundidee(imgs) {
  const stufen = S.cards.map((c) => c.stufe);
  S.reiheId = 'reihe-' + Date.now().toString(36);
  S.idee = null; S.ideeBusy = true; S.ideeErr = '';
  S.cards.forEach((c) => { c.status = 'busy'; c.msg = 'Wartet auf die Grundidee …'; c.doc = null; c.saved = null; c.sel = true; });
  render();
  try {
    const ctx = { stufen, teil: S.teil, feld: S.feld, tw: S.tw, lesart: S.lesart, text: S.text.trim(), kb: kbText({ teil: S.teil, text: S.text, lesart: S.lesart }), regeln: regelnText(), marks: marksText(), stil: stilText() + gruendeText(), vorbilder: vorbilderText(vorbilderFuer({ teil: S.teil, lesart: S.lesart })) };
    const raw = await ask(grundideePrompt(ctx), imgs);
    S.idee = normalizeGrundidee(raw, { stufen, lesart: S.lesart, teil: S.teil, regeln: RULES.map((r) => r.id) });
  } catch (e) { S.ideeErr = errMsg(e); S.cards.forEach((c) => { c.status = 'err'; c.msg = 'Ohne Grundidee keine Reihe'; }); }
  S.ideeBusy = false; render();
  if (S.idee) { await Promise.allSettled(S.cards.map((c) => erzeuge(c, imgs, { pruefen: false }))); await pruefen(S.cards.filter((c) => c.status === 'ok'), imgs); }
}
async function erzeuge(c, imgs, { pruefen: mitPruefung = true } = {}) {
  if (!S.idee) return grundidee(imgs);
  c.status = 'busy'; c.msg = 'Formuliere die Stufe …'; render();
  const spec = S.idee.stufen.find((x) => x.stufe === c.stufe) || {};
  const ctx = { stufe: c.stufe, teil: S.teil, feld: S.feld, tw: S.tw, lesart: S.lesart, text: S.text.trim(), idee: S.idee, regelText: spec.regel ? regelTitel(spec.regel) : '', stil: stilText() + gruendeText(), vorbilder: vorbilderText(vorbilderFuer({ teil: S.teil, lesart: S.lesart, stufe: c.stufe }, 1)) };
  try {
    const inhalt = await ask(stufePrompt(ctx), imgs, (t) => { c.msg = `Formuliere die Stufe … ${Math.min(99, Math.round(t.length / 30))} %`; paintCardMsg(c); });
    c.msg = 'Zeichne …'; paintCardMsg(c);
    const zeichnung = await ask(zeichnenPrompt({ stufe: c.stufe, feld: S.feld, tw: S.tw, lesart: S.lesart, inhalt }), null, (t) => { c.msg = `Zeichne … ${Math.min(99, Math.round(t.length / 25))} %`; paintCardMsg(c); });
    c.inhalt = inhalt; c.spec = spec;
    c.doc = baueDoc(c, inhalt, zeichnung); c.status = 'ok';
  } catch (e) { c.status = 'err'; c.msg = errMsg(e); }
  render();
  if (mitPruefung && c.status === 'ok') await pruefen([c], imgs);
}
function baueDoc(c, inhalt, zeichnung) {
  const spec = c.spec || {};
  const ctx = { stufe: c.stufe, teil: S.teil, feld: S.feld, tw: S.tw, lesart: S.lesart, text: S.text.trim(), kb: '', regeln: RULES.map((r) => r.id), shotIds: shotIdsNow(), reiheId: S.reiheId, pos: c.pos };
  const raw = zusammenfuehren(inhalt, zeichnung, spec, S.lesart);
  if (inhalt.regel && RULES.some((r) => r.id === inhalt.regel)) raw.regelvorschlaege = [{ id: inhalt.regel, wo: 'in Ablauf/Regeln eingebaut' }];
  const { doc, errors } = buildVorschlag(raw, ctx);
  if (errors.length) throw new Error(errors.join('; '));
  doc.grundidee = { satz: S.idee.satz, aenderung: spec.aenderung || '' };
  return doc;
}

/* ---------- Grund beim Verwerfen (W42) ---------- */
const GRUENDE = [['komplex', 'zu komplex'], ['stil', 'nicht mein Stil'], ['2v1', '2v1 falsch'], ['zeichnung', 'Zeichnung falsch']];
const GRUND_HINWEIS = { komplex: 'einfacher: weniger Regeln, weniger Spieler, klarerer Ablauf', stil: 'näher an Lucas Stil und Vorbildern', '2v1': 'das 2v1 muss klar erkennbar sein (doppelte Drohung, Grundsituation der Lesart)', zeichnung: 'Aufstellung und Wege so beschreiben, dass sie eindeutig zu zeichnen sind' };
/** Gründe dieser Szene als Prompt-Zusatz, damit der nächste Versuch daraus lernt. */
const gruendeText = () => (S.gruende.length ? `\nLUCA HAT IN DIESER SZENE VERWORFEN (beim nächsten Versuch beachten): ${S.gruende.map((g) => `${g.was} „${g.titel}“ – Grund: ${GRUENDE.find((x) => x[0] === g.grund)?.[1] || g.grund} → ${GRUND_HINWEIS[g.grund] || ''}`).join('; ')}` : '');
async function merkeGrund(grund, ziel) {
  const c = ziel === 'idee' ? null : S.cards.find((y) => y.stufe === +ziel);
  const g = { grund, was: c ? `Stufe ${c.stufe}` : 'Grundidee', titel: c ? (c.doc?.title || '') : (S.idee?.satz || ''), stufe: c ? c.stufe : null, teil: S.teil, idee: S.idee?.satz || '', reiheId: S.reiheId, at: Date.now() };
  S.gruende.push(g);
  try { const { db } = await getCtx(); if (db) await db.collection('verworfen').doc('v-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)).set(g); } catch (e) { /* Grund bleibt für diese Szene trotzdem im Prompt */ }
}
function verwerfenHtml(ziel) {
  if (S.verwerfen !== String(ziel)) return '';
  return `<div class="bw-verw" role="group" aria-label="Warum verwerfen?"><span class="note">Warum?</span>${GRUENDE.map(([id, n]) => `<button type="button" class="chip" data-grund="${id}">${esc(n)}</button>`).join('')}<button type="button" class="ghost sm" data-grund="">ohne Grund</button></div>`;
}

/* ---------- Prüfschritt (W36, W34, W37): App prüft selbst, KI prüft die Reihe, einmal nachbessern ---------- */
async function pruefen(liste, imgs) {
  if (!liste.length) return;
  const leit = !S.leitlinienAus, favs = favRegeln();
  const alleOk = () => S.cards.filter((c) => c.status === 'ok' && c.doc).sort((a, b) => a.stufe - b.stufe);
  const appP = (c) => { const docs = alleOk().map((x) => x.doc); return appPruefung(c.doc, { feld: S.feld, tw: S.tw, lesart: S.lesart, teil: S.teil, alle: docs, favRegeln: favs.map((r) => r.id), leitlinien: leit }); };
  liste.forEach((c) => { c.pruefMsg = 'Prüfe …'; });
  render();
  let ki = new Map();
  try {
    const docs = alleOk().map((c) => c.doc);
    const raw = await ask(pruefPrompt({ docs, idee: S.idee, lesart: S.lesart, teil: S.teil, stil: stilProfil(), favRegelnText: leit ? favs.slice(0, 12).map((r) => `${r.id} | ${r.title}`).join('; ') : '', leitlinien: leit }));
    ki = normalizePruefung(raw, { stufen: docs.map((d) => d.stufe), teil: S.teil, stil: stilProfil(), leitlinien: leit });
  } catch (e) { liste.forEach((c) => { c.pruefFehler = true; }); }
  await Promise.allSettled(liste.map(async (c) => {
    const kiP = ki.get(c.stufe) || [];
    const vorher = [...appP(c), ...kiP];
    const maengel = vorher.filter((p) => !p.ok);
    if (!maengel.length) { abschluss(c.doc, vorher); c.pruefMsg = ''; render(); return; }
    c.pruefMsg = 'Bessere nach …'; render();
    try {
      const regelText = maengel.some((p) => p.id === 'regel') ? favs.slice(0, 8).map((r) => `${r.id} | ${r.title} – ${String(r.effect || '').slice(0, 90)}`).join('; ') : '';
      const neu = await ask(nachbesserPrompt({ inhalt: c.inhalt, maengel, stufe: c.stufe, feld: S.feld, tw: S.tw, idee: S.idee, regelText }));
      const geaendert = Array.isArray(neu.geaendert) ? neu.geaendert : [];
      const zeichnung = await ask(zeichnenPrompt({ stufe: c.stufe, feld: S.feld, tw: S.tw, lesart: S.lesart, inhalt: neu }));
      const alt = c.doc;
      c.inhalt = neu; c.doc = baueDoc(c, neu, zeichnung);
      const nachher = [...appP(c), ...kiP];
      abschluss(c.doc, nachher, geaendert);
      if (!c.doc.pruefung.nachgebessert.length && maengel.length) c.doc.pruefung.nachgebessert = maengel.map((m) => ({ id: m.id, was: 'überarbeitet' }));
      void alt;
    } catch (e) { abschluss(c.doc, vorher); }
    c.pruefMsg = ''; render();
  }));
}
function paintCardMsg(c) { const el = root && root.querySelector(`[data-msg="${c.stufe}"]`); if (el) el.textContent = c.msg; }

/* ---------- Schritt 4: Übernehmen ---------- */
async function uebernehmen() {
  const sel = (S.cards || []).filter((c) => c.sel && c.status === 'ok' && !c.saved);
  if (!sel.length || S.busy) return;
  S.busy = true; render();
  try {
    const ids = await saveForms(sel.map((c) => c.doc), { shots: S.shots.length ? S.shots : (S.szene && S.szene.shots) || [], reiheId: sel.length === 3 && (S.cards || []).length === 3 ? S.reiheId : null, idee: S.idee, durch: S.szene ? 'ki-szene' : 'ki-bauen' });
    sel.forEach((c, i) => { c.saved = ids[i]; });
    toast(sel.length === 3 ? 'Reihe zur Abnahme in der Bibliothek' : 'Zur Abnahme in der Bibliothek');
    if (S.onSaved) S.onSaved(ids);
  } catch (e) { toast('Speichern hat nicht geklappt'); }
  S.busy = false; render();
}

/* ---------- Darstellung ---------- */
const partIco = (id) => { const p = TF_PARTS.find((x) => x.id === id); return p ? icon(p.path, 22) : ''; };
const bars = (id) => `<span class="load">${[1, 2, 3].map((k) => `<i class="${k <= ({ gering: 1, mittel: 2, hoch: 3 }[id] || 0) ? 'on' : ''}"></i>`).join('')}</span>`;
const chip = (on, attrs, label, tipkey = '', aria = '') => `<button type="button" class="chip${aria ? ' pk-chip' : ''}${on ? ' on' : ''}" ${attrs} aria-pressed="${!!on}"${aria ? ` aria-label="${esc(aria)}"` : ''}${tipkey ? ` data-tipkey="${esc(tipkey)}"` : ''}>${label}</button>`;

function inputHtml() {
  // Szene nachzeichnen (11.12.): Eingabe ist Lucas Zeichnung, nicht der Screenshot
  if (S.szene) {
    return `<section class="bw-sum"><div class="bw-sumrow">
      ${S.szene.diagram && (S.szene.diagram.items || []).length ? `<span class="bw-szth">${diagramSVG(S.szene.diagram, 'dg-view')}</span>` : ''}
      <div class="bw-sumtxt"><b>${esc(S.szene.titel || 'Deine Szene')}</b> <span class="note">Ausgangsform aus deiner Zeichnung</span>
      <div class="tags"><span class="tag p2">${teilKachel(S.teil)} ${esc(TEILE.find((t) => t.id === S.teil)?.name || '')}</span><span class="tag p2" data-tipkey="spieler:feld">${spielerIcon('feld', 16)} ${S.feld}</span><span class="tag p2" data-tipkey="spieler:tw">${spielerIcon('tw', 16)} ${S.tw}</span></div></div>
      ${S.szene.zurueck ? `<button type="button" class="ghost sm" data-act="szene-zurueck" ${S.busy ? 'disabled' : ''}>Zeichnung ändern</button>` : ''}</div></section>`;
  }
  if (!S.inOpen) {
    return `<section class="bw-sum"><div class="bw-sumrow">
      ${S.shots.map((x, i) => `<img class="bw-th" src="${imgUrl(x)}" alt="Screenshot ${i + 1}">`).join('')}
      <div class="bw-sumtxt">${S.text.trim() ? esc(S.text.trim().slice(0, 140)) : '<span class="note">Nur Screenshots</span>'}
      <div class="tags"><span class="tag p2">${teilKachel(S.teil)} ${esc(TEILE.find((t) => t.id === S.teil)?.name || '')}</span><span class="tag p2" data-tipkey="spieler:feld">${spielerIcon('feld', 16)} ${S.feld}</span><span class="tag p2" data-tipkey="spieler:tw">${spielerIcon('tw', 16)} ${S.tw}</span></div></div>
      <button type="button" class="ghost sm" data-act="in-open" ${S.busy ? 'disabled' : ''}>Eingabe ändern</button></div></section>`;
  }
  return `<section class="bw-in">
    <div class="grp"><div class="lbl">Beschreibung</div>
      <textarea id="bw-text" class="${S.versucht && !S.text.trim() ? 'need' : ''}" rows="3" placeholder="Kurz beschreiben, z. B. „AV lässt sich außen im 2v1 überspielen“">${esc(S.text)}</textarea>
      <p class="note">Screenshot als Vorlage? <button type="button" class="link" data-act="zur-szene" title="Screenshot öffnen und das Setup selbst darüber zeichnen">Szene nachzeichnen</button></p></div>
    <div class="bw-need">
      <div class="grp"><div class="row bw-cnts${S.versucht && !(S.feld >= 1) ? ' need' : ''}">
        <span class="step bw-cnt"><span class="nm" data-tipkey="spieler:feld">${spielerIcon('feld', 20)}<small>Feldspieler</small></span><button type="button" data-cnt="feld:-1" aria-label="weniger Feldspieler">−</button><span class="n">${S.feld ?? 0}</span><button type="button" data-cnt="feld:1" aria-label="mehr Feldspieler">+</button></span>
        <span class="step bw-cnt"><span class="nm" data-tipkey="spieler:tw">${spielerIcon('tw', 20)}<small>TW</small></span><button type="button" data-cnt="tw:-1" aria-label="weniger Torhüter">−</button><span class="n">${S.tw}</span><button type="button" data-cnt="tw:1" aria-label="mehr Torhüter">+</button></span></div></div>
      <div class="grp"><div class="tiles${S.versucht && !S.teil ? ' need' : ''}">${TEILE.map((t) => `<button type="button" class="tile${S.teil === t.id ? ' on' : ''}" data-teil="${t.id}" data-tipkey="teil:${t.id}"><span class="mi">${partIco(t.id)}</span>${t.name}</button>`).join('')}</div></div>
    </div>
    ${S.versucht && !inputOk() ? `<p class="note bw-fehlt">Noch offen: ${[!(S.shots.length || S.text.trim()) && 'kurze Beschreibung', !(S.feld >= 1) && 'Feldspieler', !S.teil && 'Teil der Einheit'].filter(Boolean).join(' · ')}</p>` : ''}
    <div class="row bw-go-row"><button type="button" class="go${inputOk() ? '' : ' wartet'}" id="bw-go" data-act="lesen" ${S.busy ? 'disabled' : ''}>Beschreibung lesen</button>
    <button type="button" class="chip${S.leitlinienAus ? ' on' : ''}" data-act="leit" aria-pressed="${S.leitlinienAus}" title="Für bewusst andere Formen (z. B. Passform): Stil und Favoriten-Regel werden dann nicht geprüft, nur die Pflichtpunkte">Leitlinien aus</button></div>
  </section>`;
}
function markHtml() {
  const i = Math.min(S.shot, S.shots.length - 1);
  const ms = S.marks.filter((m) => m.i === i);
  const col = { A: 'var(--off)', V: 'var(--def)', N: 'var(--neu)' };
  return `<div class="shotview"><div class="shotbar"><div class="seg">${['A', 'V', 'N'].map((c) => `<button type="button" class="${S.markRole === c ? 'on' : ''}" data-mark-role="${c}"><i class="rdot" style="background:${col[c]}"></i>${({ A: 'OFF', V: 'DEF', N: 'N' })[c]}</button>`).join('')}</div>
    ${S.shots.length > 1 ? `<div class="seg">${S.shots.map((_, k) => `<button type="button" class="${k === i ? 'on' : ''}" data-shot-i="${k}">${k + 1}</button>`).join('')}</div>` : ''}
    </div>
    <div class="shotimg" id="bw-shot"><img src="${imgUrl(S.shots[i])}" alt="">${ms.map((m) => `<button type="button" class="mk" data-mk="${S.marks.indexOf(m)}" style="left:${m.x}%;top:${m.y}%;background:${col[m.c]};color:${m.c === 'V' ? '#F7F3F1' : 'var(--ink)'}">${({ A: 'O', V: 'D', N: 'N' })[m.c]}</button>`).join('')}</div></div>`;
}

function lesartHtml() {
  if (S.lesartBusy) return `<section class="bw-lesart"><div class="busy on" style="position:static;min-height:120px"><div><div class="ballrun"><i></i></div><span>Lese die Szene …</span></div></div></section>`;
  const l = S.lesart; if (!l) return '';
  if (!S.lesartOpen) {
    const sits = l.grundsituationen.map((g) => SIT_NAMEN[g.sit]).join(' + ');
    return `<section class="bw-sum"><div class="bw-sumrow"><div class="bw-sumtxt"><b>Lesart</b> · ${l.bezug2v1 === 'keiner' ? 'kein 2v1-Bezug' : esc(sits || '2v1')}${l.raum.spuren.length ? ' · ' + esc(raumLabel(l.raum)) : ''}</div>
      <button type="button" class="ghost sm" data-act="lesart-open" ${S.busy ? 'disabled' : ''}>Lesart ändern</button></div></section>`;
  }
  const pflicht = raumIstPflicht(l), fehlt = raumFehlt(l);
  return `<section class="bw-lesart"><h2>${S.szene ? 'So lese ich deine Zeichnung' : 'So lese ich die Szene'}</h2>
    <p class="kurz">${esc(l.kurz)}</p>
    <div class="bw-lgrid">
      <div class="grp"><div class="lbl" data-tipkey="spur">Raum</div>
        <div id="bw-fs" class="${fehlt ? 'need' : ''}"></div>
        ${fehlt ? `<p class="note why">${l.raum.sicher === false && l.raum.spuren.length ? 'Aus dem Bild nicht sicher erkennbar. ' : ''}Bitte im Feldschema anklicken, wo die Szene spielt. Ich rate nicht.</p>` : ''}</div>
      <div class="grp"><div class="lbl">2v1-Bezug</div><div class="row">${[['direkt', 'direkt'], ['indirekt', 'indirekt'], ['keiner', 'kein 2v1-Bezug']].map(([id, n]) => chip(l.bezug2v1 === id, `data-bezug="${id}"`, n, 'bezug:' + id)).join('')}</div>
        ${l.bezug2v1 !== 'keiner' ? `<div class="lbl" style="margin-top:8px">Grundsituation</div><div class="row">${Object.keys(SIT_NAMEN).map((s) => chip(l.grundsituationen.some((g) => g.sit === s), `data-sit="${s}"`, sitPikto(s, 30), 'sit:' + s, SIT_NAMEN[s])).join('')}</div>
        <div class="row" style="margin-top:6px">${chip(!l.grundsituationen.some((g) => g.ebenen === 2), 'data-ebenen="1"', ebenenPikto(1, 30), 'ebenen:1', '1 Ebene')}${chip(l.grundsituationen.some((g) => g.ebenen === 2), 'data-ebenen="2"', ebenenPikto(2, 30), 'ebenen:2', '2 Ebenen')}</div>` : ''}
        <div class="row" style="margin-top:8px">${PHASEN.map((p) => chip(l.phase === p, `data-phase="${esc(p)}"`, phaseIcon(p, 22), 'phase:' + p, p)).join('')}</div>
        <div class="row" style="margin-top:6px">${ELEM.map((p) => chip(l.element === p, `data-element="${esc(p)}"`, elementIcon(p, 22), 'element:' + p, p)).join('')}</div></div>
    </div>
    ${l.begruendung ? `<p class="note why">${esc(l.begruendung)}</p>` : ''}
    <div class="acts"><button type="button" class="go narrow" data-act="bauen" ${fehlt || S.busy ? 'disabled' : ''}>${S.szene ? 'Passt, Peters-Reihe bauen' : 'Passt, drei Vorschläge bauen'}</button></div></section>`;
}

function cardHtml(c) {
  const st = STAGES[c.stufe - 1];
  const head = `<div class="bw-ch"><span class="bw-treppe" data-tipkey="stufe:${c.stufe}" tabindex="0" aria-label="Stufe ${c.stufe}: ${esc(st.name)}">${treppe(c.stufe, { breit: 52, hoch: 28 })}</span></div>`;
  if (c.status === 'busy') return `<article class="bw-card">${head}<div class="bw-busy"><div class="ballrun"><i></i></div><span data-msg="${c.stufe}">${esc(c.msg)}</span></div></article>`;
  if (c.status === 'err') return `<article class="bw-card">${head}<div class="bw-busy"><span>${esc(c.msg)}</span><button type="button" class="ghost sm" data-redo="${c.stufe}">Nochmal</button></div></article>`;
  const d = c.doc;
  const cs = coachingSicht(d, loesungById), loes = cs.haupt.map((x) => x.l);
  const geh = (id) => Object.values(LOESUNGEN).flatMap((x) => x.loesungen).find((l) => l.id === id);
  return `<article class="bw-card${c.sel ? ' on' : ''}${c.saved ? ' saved' : ''}">${head}
    <div class="bw-draw">${diagramSVG(d.diagram, 'dg-view')}</div>
    <h3>${esc(d.title)}</h3>
    ${d.grundidee && d.grundidee.aenderung ? `<p class="bw-aend" title="Was sich gegenüber der vorigen Stufe ändert">${icon('<path d="M5 12h12M13 6l6 6-6 6"/>', 14)} ${esc(d.grundidee.aenderung)}</p>` : ''}
    ${pruefHtml(c)}
    ${d.status === 'nacharbeit' ? `<p class="note why">Nacharbeit: ${esc((d.nacharbeit || []).join(', '))}</p>` : ''}
    <details class="bw-edit" data-cedit="${c.stufe}"${c.edit ? ' open' : ''}><summary class="bw-stift" aria-label="Belastung, Methodik und Wozu ändern" title="Belastung, Methodik und Wozu ändern">${extraIcon('stift', 18)}</summary>
    <div class="grp"><div class="lbl">Belastung</div><div class="row">${LOADS.map((l) => `<button type="button" class="chip${d.load === l.id ? ' on' : ''}" data-cload="${c.stufe}:${l.id}" data-tipkey="load:${l.id}">${bars(l.id)} ${l.name}</button>`).join('')}</div></div>
    <div class="grp"><div class="lbl">Methodik</div><div class="row">${METH.map((m) => `<button type="button" class="chip${(d.methods || [])[0] === m.id ? ' on' : ''}" data-cmeth="${c.stufe}:${m.id}" data-tipkey="meth:${m.id}">${esc(m.name)}</button>`).join('')}</div></div>
    <div class="grp"><div class="lbl">Wozu</div><select data-cgoal="${c.stufe}" aria-label="Wozu">${GOALS.map((g) => `<option value="${g[0]}"${(d.goals || [])[0] === g[0] ? ' selected' : ''}>${esc(g[1])}</option>`).join('')}</select></div>
    </details>
    ${loes.length ? `<div class="grp"><div class="lbl">Coachingpunkte</div>${cs.auswahl ? `<ul class="bw-coach bw-wahl">${cs.haupt.map((x) => `<li><b data-tipkey="loesung:${x.l.id}">${esc(x.l.name)}</b>${x.warum ? ` <span class="warum">${esc(x.warum)}</span>` : ''}</li>`).join('')}</ul>` : `<div class="row">${loes.map((l) => `<span class="tag" data-tipkey="loesung:${l.id}">${esc(l.name)}</span>`).join('')}</div>`}
      <details class="bw-more"><summary>Wenn → dann ausgeschrieben${cs.rest.length ? ` · ${cs.rest.length} weitere` : ''}</summary><ul class="bw-coach">${loes.map((l) => `<li><b>${esc(l.name)}</b> ${esc(l.text)}</li>`).join('')}${cs.rest.length ? `</ul><p class="note">Weitere Lösungen der Grundsituation</p><ul class="bw-coach bw-rest">${cs.rest.map((x) => `<li><b>${esc(x.l.name)}</b> ${esc(x.l.text)}</li>`).join('')}` : ''}</ul></details></div>` : d.bezug2v1 === 'keiner' ? '<p class="note">Kein 2v1-Bezug: keine Lösungen aus der Grundsituations-Liste.</p>' : ''}
    <details class="bw-more"><summary>Organisation und Ablauf</summary><div class="md">${mdHtml(d.description)}</div></details>
    <div class="bw-sel"><label class="chk"><input type="checkbox" data-sel="${c.stufe}" ${c.sel ? 'checked' : ''} ${c.saved ? 'disabled' : ''}> ${c.saved ? 'Gespeichert' : 'Übernehmen'}</label><button type="button" class="ghost sm" data-verw="${c.stufe}" ${S.busy || c.saved ? 'disabled' : ''}>Neu vorschlagen</button></div>${verwerfenHtml(c.stufe)}</article>`;
}
function pruefHtml(c) {
  if (c.pruefMsg) return `<p class="bw-pruef busy">${esc(c.pruefMsg)}</p>`;
  const pr = c.doc && c.doc.pruefung;
  if (!pr) return c.pruefFehler ? '<p class="bw-pruef"><span class="pz">Prüfung nicht gelaufen</span></p>' : '';
  const by = new Map(pr.punkte.map((p) => [p.id, p]));
  const gruppe = (label, ids, tip) => {
    const ps = ids.map((i) => by.get(i)).filter(Boolean);
    if (!ps.length) return '';
    const ok = ps.every((p) => p.ok), nb = ps.some((p) => p.nachgebessert);
    const t = ps.map((p) => `${p.ok ? '✓' : '✗'} ${(PUNKTE[p.id] || {}).name || p.id}${p.text ? ': ' + p.text : ''}`).join('\n');
    return `<span class="pz ${ok ? 'ok' : 'no'}${nb ? ' nb' : ''}" title="${esc(tip + '\n' + t)}">${ok ? '✓' : '✗'} ${label}</span>`;
  };
  const stil = pr.punkte.filter((p) => p.id.startsWith('stil:'));
  const prof = stilProfil(), satz = (id) => ((prof && prof.leitsaetze) || []).find((l) => 'stil:' + l.id === id)?.satz || id.slice(5);
  const stilZ = stil.length ? `<span class="pz ${stil.every((p) => p.ok) ? 'ok' : 'hint'}" title="${esc('Stil (Richtung, keine Pflicht)\n' + stil.map((p) => `${p.ok ? '✓' : '✗'} ${satz(p.id)}${p.text ? ': ' + p.text : ''}`).join('\n'))}">Stil ${stil.filter((p) => p.ok).length}/${stil.length}</span>` : '';
  const nb = pr.nachgebessert.length ? `<span class="pz nbx" title="${esc('Von der Prüfung nachgebessert:\n' + pr.nachgebessert.map((g) => `• ${(PUNKTE[g.id] || {}).name || (g.id.startsWith('stil:') ? satz(g.id) : g.id)}: ${g.was}`).join('\n'))}">${icon('<path d="M4 20l4-1 11-11-3-3L5 16z"/>', 13)} nachgebessert</span>` : '';
  return `<p class="bw-pruef">${gruppe('2v1', ['2v1'], 'Erkennbares 2v1')}${gruppe('Raum', ['raum'], 'Raum der Szene')}${gruppe('Spieler', ['spieler'], 'Spielerzahl')}${gruppe('Stufe', ['stufe', 'stufeki', 'reihe'], 'Stufe und Reihe')}${gruppe('Methodik', ['coaching', 'qualitaet', 'zehn', 'belastung'], 'Coachingpunkte, Qualitätsmerkmale, Belastung')}${gruppe('Regel', ['regel'], 'Favoriten-Regel eingebaut')}${stilZ}${nb}</p>`;
}
export function mdHtml(t) {
  const out = []; let list = false;
  for (const raw of String(t || '').split('\n')) {
    const line = raw.trimEnd();
    if (/^##\s+/.test(line)) { if (list) { out.push('</ul>'); list = false; } out.push(`<h4>${esc(line.replace(/^##\s+/, ''))}</h4>`); }
    else if (/^-\s+/.test(line)) { if (!list) { out.push('<ul>'); list = true; } out.push(`<li>${inline(line.replace(/^-\s+/, ''))}</li>`); }
    else if (line.trim()) { if (list) { out.push('</ul>'); list = false; } out.push(`<p>${inline(line)}</p>`); }
  }
  if (list) out.push('</ul>');
  return out.join('');
}
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

function cardsHtml() {
  if (!S.cards) return '';
  const nOk = S.cards.filter((c) => c.sel && c.status === 'ok' && !c.saved).length;
  const alle = S.cards.length === 3 && nOk === 3;
  const vb = vorbilderFuer({ teil: S.teil, lesart: S.lesart });
  const idee = S.ideeBusy ? `<div class="bw-idee busy"><div class="ballrun"><i></i></div><span>Lege die Grundidee der Reihe fest …</span></div>`
    : S.idee ? `<div class="bw-idee"><span class="bw-idee-lbl" title="Gilt für alle drei Formen: Raum, Grundsituation, Auftakt, Spielrichtung, Coachingpunkte">Grundidee</span><span class="bw-idee-satz">${esc(S.idee.satz)}</span><button type="button" class="ghost sm" data-verw="idee" ${S.busy || S.cards.some((c) => c.status === 'busy' || c.pruefMsg || c.saved) ? 'disabled' : ''}>Andere Grundidee</button>${verwerfenHtml('idee')}</div>`
    : S.ideeErr ? `<div class="bw-idee"><span>${esc(S.ideeErr)}</span><button type="button" class="ghost sm" data-act="idee-neu">Nochmal</button></div>` : '';
  return `<section class="bw-cards">${idee}${vb.length ? `<p class="note bw-vorbild">Im Stil von: ${vb.map((d) => esc(d.title)).join(' · ')}</p>` : ''}<div class="bw-grid">${S.cards.map(cardHtml).join('')}</div>
    <div class="acts"><button type="button" class="go narrow" data-act="save" ${nOk && !S.busy && !S.cards.some((c) => c.pruefMsg) ? '' : 'disabled'}>${alle ? 'Alle drei als Reihe übernehmen' : `Übernehmen${nOk ? ' (' + nOk + ')' : ''}`}</button>
    <span class="note">Als Entwurf in der Bibliothek. Die Szene hängt an der Form.</span></div></section>`;
}

function render() {
  if (!root) return;
  const kopf = `${S.zurueck ? `<button type="button" class="go narrow" data-act="zurueck">${esc(S.zurueck.label)}</button>` : ''}${S.lesart || S.cards ? '<button type="button" class="ghost" data-act="neu">Neue Szene</button>' : ''}`;
  root.innerHTML = `<div class="bw"><h1 class="sr-only">Bauen</h1>${kopf ? `<div class="head bw-kopf"><div class="acts" style="margin:0">${kopf}</div></div>` : ''}
    ${inputHtml()}${lesartHtml()}${cardsHtml()}</div>`;
  bind();
}
function bind() {
  const t = root.querySelector('#bw-text'); if (t) t.oninput = (e) => { S.text = e.target.value; refreshGo(); };
  const f = root.querySelector('#bw-file'); if (f) f.onchange = (e) => addShots(e.target.files);
  const d = root.querySelector('#bw-drop');
  if (d) { d.ondragover = (e) => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over'); d.ondrop = (e) => { e.preventDefault(); addShots(e.dataTransfer.files); }; }
  const b = root.querySelector('#bw-shot');
  if (b) b.onclick = (e) => {
    if (e.target.closest('.mk')) return;
    const r = b.getBoundingClientRect(), img = b.querySelector('img').getBoundingClientRect();
    const x = ((e.clientX - img.left) / img.width) * 100, y = ((e.clientY - img.top) / img.height) * 100;
    if (x < 0 || x > 100 || y < 0 || y > 100) return;
    S.marks.push({ c: S.markRole, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, i: Math.min(S.shot, S.shots.length - 1) }); render();
  };
  const fsHost = root.querySelector('#bw-fs');
  if (fsHost && S.lesart) mountFeldschema(fsHost, S.lesart.raum, (v) => { S.lesart.raum = { spuren: v.spuren, drittel: v.drittel, sicher: v.spuren.length > 0 && v.drittel.length > 0 }; const go = root.querySelector('[data-act="bauen"]'); if (go) go.disabled = raumFehlt(S.lesart) || S.busy; });
  const ph = root.querySelector('#bw-phase'); if (ph) ph.onchange = (e) => { S.lesart.phase = e.target.value; };
  const el = root.querySelector('#bw-elem'); if (el) el.onchange = (e) => { S.lesart.element = e.target.value; };
  root.querySelectorAll('[data-cgoal]').forEach((s) => { s.onchange = (e) => { const c = S.cards.find((x) => x.stufe === +s.dataset.cgoal); c.doc.goals = [e.target.value, ...c.doc.goals.filter((g) => g !== e.target.value)].slice(0, 3); }; });
}
function refreshGo() { const g = root && root.querySelector('#bw-go'); if (!g) return; g.disabled = S.busy; g.classList.toggle('wartet', !inputOk()); if (S.versucht) { const t = root.querySelector('#bw-text'); if (t) t.classList.toggle('need', !(S.shots.length || S.text.trim())); const h = root.querySelector('.bw-fehlt'); if (h && (S.shots.length || S.text.trim())) h.textContent = h.textContent.replace(/Screenshot oder kurze Beschreibung( · )?/, ''); if (h && inputOk()) h.remove(); } }

function onClick(e) {
  const q = (sel) => e.target.closest(sel);
  let x;
  if ((x = q('[data-act]'))) {
    const a = x.dataset.act;
    if (a === 'lesen') lesen();
    else if (a === 'in-open') { S.inOpen = true; render(); }
    else if (a === 'lesart-open') { S.lesartOpen = true; S.cards = null; S.idee = null; render(); }
    else if (a === 'bauen') bauen();
    else if (a === 'save') uebernehmen();
    else if (a === 'idee-neu') toBlobs(S.shots, (id) => imgUrl(id)).then((imgs) => grundidee(imgs));
    else if (a === 'neu' && window.__ws && window.__ws.szene) window.__ws.szene();
    else if (a === 'neu') { S.gruende = []; const keep = { onSaved: S.onSaved, zurueck: S.zurueck, teil: S.teil, feld: S.feld, tw: S.tw, leitlinienAus: S.leitlinienAus }; S = { ...fresh(), ...keep }; render(); }
    else if (a === 'zurueck') { if (S.zurueck) S.zurueck.fn(); }
    else if (a === 'szene-zurueck') { if (window.__ws && window.__ws.szene) window.__ws.szene(); }
    else if (a === 'zur-szene') { if (window.__ws && window.__ws.szene) window.__ws.szene(); }
    else if (a === 'nachzeichnen') { if (window.__ws && window.__ws.nachzeichnen) window.__ws.nachzeichnen(S.shots[Math.min(S.shot, S.shots.length - 1)]); }
    else if (a === 'mark-toggle') { S.markOpen = !S.markOpen; render(); }
    else if (a === 'leit') { S.leitlinienAus = !S.leitlinienAus; render(); }
    return;
  }
  if ((x = q('[data-del-shot]'))) { S.shots.splice(+x.dataset.delShot, 1); S.marks = S.marks.filter((m) => m.i < S.shots.length); render(); return; }
  if ((x = q('[data-cnt]'))) { const [k, d] = x.dataset.cnt.split(':'); const v = (S[k] ?? (k === 'feld' ? 0 : 0)) + +d; S[k] = Math.max(k === 'feld' ? 1 : 0, Math.min(30, v)); render(); return; }
  if ((x = q('[data-teil]'))) { S.teil = x.dataset.teil; render(); return; }
  if ((x = q('[data-mark-role]'))) { S.markRole = x.dataset.markRole; render(); return; }
  if ((x = q('[data-shot-i]'))) { S.shot = +x.dataset.shotI; render(); return; }
  if ((x = q('[data-mk]'))) { S.marks.splice(+x.dataset.mk, 1); render(); return; }
  if ((x = q('[data-phase]'))) { const v = x.dataset.phase; S.lesart.phase = S.lesart.phase === v ? '' : v; render(); return; }
  if ((x = q('[data-element]'))) { const v = x.dataset.element; S.lesart.element = S.lesart.element === v ? '' : v; render(); return; }
  if ((x = q('[data-bezug]'))) { S.lesart.bezug2v1 = x.dataset.bezug; if (x.dataset.bezug === 'keiner') S.lesart.grundsituationen = []; render(); return; }
  if ((x = q('[data-sit]'))) {
    const s = x.dataset.sit, g = S.lesart.grundsituationen, i = g.findIndex((y) => y.sit === s);
    if (i >= 0) g.splice(i, 1); else g.push({ sit: s, ebenen: g.some((y) => y.ebenen === 2) ? 2 : 1 });
    if (S.lesart.bezug2v1 === 'keiner' && g.length) S.lesart.bezug2v1 = 'direkt';
    render(); return;
  }
  if ((x = q('[data-ebenen]'))) { S.lesart.grundsituationen.forEach((g) => { g.ebenen = +x.dataset.ebenen; }); render(); return; }
  if ((x = q('[data-cload]'))) { const [s, l] = x.dataset.cload.split(':'); const c = S.cards.find((y) => y.stufe === +s); c.doc.load = l; delete c.doc.loadAbgeleitet; render(); return; }
  if ((x = q('[data-cmeth]'))) { const [s, m] = x.dataset.cmeth.split(':'); const c = S.cards.find((y) => y.stufe === +s); c.doc.methods = [m]; render(); return; }
  if ((x = q('[data-verw]'))) { const z = x.dataset.verw; S.verwerfen = S.verwerfen === z ? null : z; render(); return; }
  if ((x = q('[data-grund]'))) {
    const z = S.verwerfen, grund = x.dataset.grund; S.verwerfen = null;
    const los = () => toBlobs(S.shots, (id) => imgUrl(id)).then((imgs) => (z === 'idee' ? grundidee(imgs) : erzeuge(S.cards.find((y) => y.stufe === +z), imgs)));
    if (grund) merkeGrund(grund, z).then(los); else los();
    return;
  }
  if ((x = q('[data-redo]'))) { const c = S.cards.find((y) => y.stufe === +x.dataset.redo); toBlobs(S.shots, (id) => imgUrl(id)).then((imgs) => erzeuge(c, imgs)); return; }
}
function onChange(e) {
  const x = e.target.closest('[data-sel]'); if (!x) return;
  const c = S.cards.find((y) => y.stufe === +x.dataset.sel); c.sel = x.checked; render();
}

/* ---------- Einstieg ---------- */
export function mountBauen(host) {
  root = host;
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('toggle', (e) => { const dt = e.target.closest && e.target.closest('details[data-cedit]'); if (dt && S.cards) { const c = S.cards.find((y) => y.stufe === +dt.dataset.cedit); if (c) c.edit = dt.open; } }, true);
  subscribe('knowledge', (l) => { KNOW = l.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'de')); });
  subscribe('rules', (l) => { RULES = l; });
  initStil();
  render();
}
/** Von außen (Einheiten, Kopfleiste) öffnen. rahmen = { teil, feld, tw, onSaved }. */
export function openBauen(rahmen = {}) {
  S = fresh();
  if (rahmen.teil) S.teil = rahmen.teil;
  if (rahmen.feld) S.feld = rahmen.feld;
  if (rahmen.tw != null) S.tw = rahmen.tw;
  if (rahmen.onSaved) S.onSaved = rahmen.onSaved;
  if (rahmen.zurueck) S.zurueck = rahmen.zurueck;
  render();
}
export const bauenState = () => S;
/** Szene nachzeichnen (11.12.): Peters-Reihe aus Lucas Zeichnung. Die Lesart kommt aus der Zeichnung (ohne KI), Luca bestätigt sie. */
export function openBauenAusSzene(p = {}) {
  S = fresh();
  S.teil = p.teil || ''; S.feld = p.feld || null; S.tw = p.tw || 0; S.text = p.text || ''; S.szene = p.szene || null;
  if (p.onSaved) S.onSaved = p.onSaved;
  if (p.zurueck) S.zurueck = p.zurueck;
  S.inOpen = false; S.lesart = p.lesart || null; S.lesartOpen = !!p.lesart;
  render(); window.scrollTo(0, 0);
}
