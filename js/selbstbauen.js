// „Selbst bauen“ (10.12.2026): eine Form komplett von Hand anlegen, ohne KI und ohne Kosten.
// Formular mit allen Feldern der Form (Schema 2), Zeichnung im vorhandenen Editor, optional Start aus einer Form der
// Bibliothek oder aus einem Peters-Grundaufbau. Gespeichert wird in drills wie bei gebauten Formen (saveForms).
import { esc, toast, $ } from './ctx.js';
import { subscribe } from './db.js';
import { mountDrawEditor, emptyDiagram, diagramSVG, hasDiagram, toRaster } from './pitchdraw.js';
import { mountFeldschema } from './feldschema.js';
import { SCHEMA_VERSION, SPUREN, validateForm } from './schema.js';
import { loesungenFor, loesungById } from '../data/loesungen.js';
import { STAGES, DEF, TEILE, LOADS, METH, GOALS, ELEM, SIT_NAMEN, FOCUS_OF_STUFE, LOAD_OF_GOAL, bandOf, heightOf } from './konst.js';
import { rasterDiagram } from './vorschlaege.js';
import { bausteineZuItems } from './bausteine.js';
import { saveForms } from './formspeichern.js';
import { dataBlob } from './szene.js';
import { teilKachel, spielerIcon, sitPikto } from './piktos.js';

const ENTWURF_KEY = 'ws-selbst-entwurf';
const leer = () => ({
  vorlage: null, title: '', part: '', feld: null, tw: 0, load: '', methods: [], goals: [],
  raum: null, bezug2v1: null, sits: [], ebenen: 1, stufe: null, def: null, phase: '', element: '',
  ziel: '', org: '', ablauf: '', regeln: '', kriterien: '', weiteres: '', coach: {}, diagram: null, szene: null,
});
let S = leer(), root = null, ED = null, DR = [], rahmen = null, versucht = false, busy = false, gespeichert = null, suchQ = '', suchOffen = false, aufbauScharf = false;
let modus = 'ki';

/* ---------- Beschreibung: Abschnitte ↔ Markdown ---------- */
const zeilen = (t) => String(t || '').split('\n').map((x) => x.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
function beschreibung() {
  const sec = (t, txt) => { const z = zeilen(txt); return z.length ? `## ${t}\n${z.map((x) => '- ' + x).join('\n')}\n` : ''; };
  const wahl = coachWahl().map((id) => ({ ...loesungById(id), warum: S.coach[id] || '' })).filter((l) => l.id);
  return [S.ziel.trim(), sec('Organisation', S.org), sec('Ablauf', S.ablauf), sec('Regeln', S.regeln),
    wahl.length ? `## Coachingpunkte\n${wahl.map((l) => `- **${l.name}**: ${l.warum ? l.warum + ' – ' : ''}${l.text}${l.seite ? ' · ' + l.seite : ''}`).join('\n')}\n` : '',
    sec('Kriterien', S.kriterien), S.weiteres.trim() ? `## Weiteres\n${S.weiteres.trim()}\n` : ''].filter(Boolean).join('\n');
}
/** Beschreibung einer Vorlage zurück in die Felder (## Organisation, Ablauf, Regeln, Kriterien; Rest → Weiteres). */
function zerlege(md) {
  const out = { ziel: [], org: [], ablauf: [], regeln: [], kriterien: [], weiteres: [] };
  const MAP = { organisation: 'org', aufbau: 'org', ablauf: 'ablauf', regeln: 'regeln', regel: 'regeln', kriterien: 'kriterien', coachingpunkte: null };
  let ziel = 'ziel', kopf = '';
  for (const raw of String(md || '').split('\n')) {
    const h = raw.match(/^#{1,4}\s+(.+)/);
    if (h) { const k = h[1].trim().toLowerCase().replace(/[^a-zäöü]/g, ''); kopf = h[1].trim(); ziel = k in MAP ? MAP[k] : 'weiteres'; if (ziel === 'weiteres') out.weiteres.push(raw); continue; }
    if (ziel === null) continue;
    if (ziel === 'weiteres') { out.weiteres.push(raw); continue; }
    const z = raw.trim(); if (!z) continue;
    out[ziel].push(ziel === 'ziel' ? z : z.replace(/^[-•*]\s*/, ''));
  }
  void kopf;
  return { ziel: out.ziel.join(' '), org: out.org.join('\n'), ablauf: out.ablauf.join('\n'), regeln: out.regeln.join('\n'), kriterien: out.kriterien.join('\n'), weiteres: out.weiteres.join('\n').trim() };
}

/* ---------- Coachingpunkte ---------- */
const kandidaten = () => (S.bezug2v1 === 'keiner' ? [] : loesungenFor(S.sits.map((s) => ({ sit: s, ebenen: S.ebenen }))));
const coachWahl = () => { const ids = kandidaten().map((l) => l.id); return Object.keys(S.coach).filter((id) => ids.includes(id)); };

/* ---------- Zeichnung ---------- */
const drittelNow = () => (S.raum && S.raum.bezug === 'feld' && (S.raum.drittel || []).length ? S.raum.drittel : ['uebergang']);
function zeichnungJetzt() { if (ED) S.diagram = ED.get(); return S.diagram; }
function editorMount(dg) {
  const h = root && root.querySelector('#sb-draw'); if (!h) return;
  ED && ED.destroy && ED.destroy();
  ED = mountDrawEditor(h, dg || S.diagram || emptyDiagram(drittelNow()), { drittel: drittelNow() });
}
function zaehle(dg) {
  const ps = (dg?.items || []).filter((i) => i.t === 'p');
  const tw = ps.filter((p) => p.s === 3 || p.tw).length;
  return { feld: ps.length - tw, tw };
}
/** Peters-Grundaufbau als Startzeichnung (11.12.: Feld zuerst, realistische Abstände): Spielfeld 20 × 25 m (dahinter 20 × 32 m),
 *  A1 mit Ball, A2, V1 (bei „dahinter“ auch V2) nach dem Grundaufbau, Ziel oben (großes Tor im Torerzielungsdrittel, sonst
 *  Durchbruchlinie), Kontertor unten. Stufe 2 (Linie/Zone): V1 auf einer Verteidigerlinie. */
function grundaufbau() {
  const sit = S.sits[0];
  const raum = S.raum && S.raum.bezug === 'feld' && (S.raum.spuren || []).length && (S.raum.drittel || []).length ? S.raum : null;
  if (!sit || !raum) return null;
  const B = 20, L = sit === 'dahinter' ? 32 : 25;
  const sp = SPUREN.filter((s) => raum.spuren.includes(s));
  const rechts = SPUREN.indexOf(sp[0]) + SPUREN.indexOf(sp[sp.length - 1]) > 4; // Raum rechts: Mitspieler zur Mitte hin = links
  const ax = { frontal: 0.22, seitlich: 0.3, dahinter: 0.35, davor: 0.4 }[sit] * B;
  const spieler = [{ id: 'A1', team: 'off', ball: true }, { id: 'A2', team: 'off' }, { id: 'V1', team: 'def', ...(S.stufe === 2 ? { auf: 'verteidigerlinie' } : {}) }];
  if (sit === 'dahinter') spieler.push({ id: 'V2', team: 'def' });
  const tor = raum.drittel.includes('tor');
  const raw = { feld: { breite: B, laenge: L }, aufbau: { sit, x: rechts ? B - ax : ax, y: L - 4 }, spieler,
    tore: [...(tor ? [{ art: 'gross', seite: 'oben' }] : []), { art: 'mini', seite: 'unten', x: B / 2 }],
    linien: tor ? [] : [{ art: 'durchbruchlinie', y: 0 }] };
  const { items } = bausteineZuItems(raw, { raum: { bezug: 'feld', ...raum } });
  if (S.stufe === 2) { const v1 = items.find((i) => i.t === 'p' && i.c === 'white'); const f = items.find((i) => i.art === 'feld'); if (v1 && f) items.push({ t: 'line', art: 'vlinie', c: 'white', d: false, a: false, x1: f.x, y1: v1.y, x2: f.x + f.w, y2: v1.y }); }
  return rasterDiagram(items, { drittel: raum.drittel });
}

/* ---------- Vorlage aus der Bibliothek ---------- */
function ausForm(d) {
  const t = zerlege(d.description);
  const sits = (d.grundsituationen || []).map((g) => g.sit).filter((s) => SIT_NAMEN[s]);
  const coach = {}; (d.coaching || []).filter((c) => c.gewaehlt).forEach((c) => { coach[c.id] = c.warum || ''; });
  S = {
    ...leer(), vorlage: { id: d.id, title: d.title || '' }, title: `${d.title || 'Form'} (Kopie)`.slice(0, 90), part: TEILE.some((x) => x.id === d.part) ? d.part : '',
    feld: d.spieler?.feld || null, tw: d.spieler?.tw ?? 0, load: LOADS.some((l) => l.id === d.load) ? d.load : '',
    methods: (d.methods || []).filter((m) => METH.some((x) => x.id === m)), goals: (d.goals || []).filter((g) => GOALS.some((x) => x[0] === g)).slice(0, 3),
    raum: d.raum ? JSON.parse(JSON.stringify(d.raum)) : null, bezug2v1: d.bezug2v1 || null, sits, ebenen: (d.grundsituationen || []).some((g) => g.ebenen === 2) ? 2 : 1,
    stufe: d.stufe || null, def: d.def || null, phase: d.phase || '', element: d.element || '', coach, ...t,
    diagram: hasDiagram(d) ? toRaster(JSON.parse(JSON.stringify(d.diagram)), d.raum?.drittel) : null,
  };
  if (!S.feld && S.diagram) { const z = zaehle(S.diagram); S.feld = z.feld || null; S.tw = z.tw; }
}

/* ---------- Form bauen und speichern ---------- */
const fehlt = () => [!S.title.trim() && 'Titel', !S.part && 'Teil der Einheit', !(S.feld >= 1) && 'Feldspieler'].filter(Boolean);
function baueDoc() {
  const now = Date.now();
  const sits = S.bezug2v1 === 'keiner' ? [] : S.sits.map((s) => ({ sit: s, ebenen: S.ebenen }));
  const wahl = new Set(coachWahl());
  const coaching = kandidaten().map((l) => (wahl.has(l.id) ? { id: l.id, gewaehlt: true, warum: (S.coach[l.id] || '').trim().slice(0, 240) } : { id: l.id }));
  const raum = S.raum && S.raum.bezug === 'feld' ? { bezug: 'feld', spuren: (S.raum.spuren || []).length ? S.raum.spuren : null, drittel: (S.raum.drittel || []).length ? S.raum.drittel : null } : S.raum && S.raum.bezug === 'keiner' ? { bezug: 'keiner' } : null;
  const goals = S.goals.length ? S.goals : [];
  const dg = zeichnungJetzt();
  const bezug = S.bezug2v1 || (sits.length ? 'direkt' : null);
  const ebenen = sits.length ? (S.ebenen === 2 ? 'zwei' : 'eine') : null;
  return {
    schema: SCHEMA_VERSION, status: 'entwurf', herkunft: 'selbst',
    title: S.title.trim().slice(0, 90), author: 'Luca Becker', source: '2v1 Werkstatt', description: beschreibung(),
    part: S.part, load: S.load || (goals[0] ? LOAD_OF_GOAL[goals[0]] : null) || null, goals, tasks: [],
    focus: FOCUS_OF_STUFE[S.stufe] || 'entscheiden', height: heightOf(raum && raum.drittel), phase: S.phase || null,
    methods: S.methods, element: S.element || null,
    players: bandOf((S.feld || 0) + (S.tw || 0)), spieler: { feld: S.feld, tw: S.tw || 0 },
    diagram: dg && (dg.items || []).length ? dg : null, raum, bezug2v1: bezug, grundsituationen: sits,
    stufe: S.stufe || null, def: bezug === 'direkt' ? S.def || null : null,
    coaching, coachingFrei: [], szene: S.szene ? { shots: [], text: S.szene.text || '', lesart: S.szene.lesart || null } : null, reihe: null,
    profile: { bezug, sits: sits.map((g) => g.sit), ebenen, stufe: bezug === 'direkt' ? S.stufe || null : null, def: bezug === 'direkt' ? S.def || null : null },
    check: false, goalsReview: false, todo: null, imageId: null, regelvorschlaege: [],
    ...(S.vorlage ? { vorlage: S.vorlage } : {}), createdAt: now, updatedAt: now,
  };
}
async function speichern() {
  if (busy) return;
  if (fehlt().length) { versucht = true; paintFelder(); paintFuss(); root.querySelector('.need')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  const doc = baueDoc();
  const { errors } = validateForm(doc);
  const fatal = errors.filter((e) => !/Gründe offen/.test(e));
  if (fatal.length) { toast('Form unvollständig: ' + fatal[0]); return; }
  busy = true; paintFuss();
  try {
    // Szene nachzeichnen (11.12.): der Screenshot hängt als Szene an der Form
    const shots = S.szene && S.szene.bild ? [dataBlob(S.szene.bild)] : [];
    const [id] = await saveForms([doc], { shots });
    gespeichert = { id, title: doc.title, doc: { ...doc, id } };
    entwurfWeg();
    toast('In der Bibliothek');
    if (rahmen && rahmen.onSaved) rahmen.onSaved([id]);
    S = leer(); versucht = false; ED && ED.destroy && ED.destroy(); ED = null;
    render();
  } catch (e) { toast('Speichern hat nicht geklappt'); }
  busy = false; paintFuss();
}

/* ---------- Entwurf im Browser merken (nichts geht verloren) ---------- */
let mt;
function merke() { clearTimeout(mt); mt = setTimeout(() => { try { zeichnungJetzt(); localStorage.setItem(ENTWURF_KEY, JSON.stringify(S)); } catch (e) { /* voll oder gesperrt */ } }, 400); }
function entwurfWeg() { try { localStorage.removeItem(ENTWURF_KEY); } catch (e) { /* egal */ } }
function entwurfLaden() { try { const x = JSON.parse(localStorage.getItem(ENTWURF_KEY) || 'null'); if (x && typeof x === 'object') S = { ...leer(), ...x }; } catch (e) { /* egal */ } }
const hatInhalt = () => !!(S.title.trim() || S.ziel.trim() || S.org.trim() || S.ablauf.trim() || (zeichnungJetzt()?.items || []).length);

/* ---------- Darstellung ---------- */
const chip = (on, attrs, label, tip = '', aria = '') => `<button type="button" class="chip${aria ? ' pk-chip' : ''}${on ? ' on' : ''}" ${attrs} aria-pressed="${!!on}"${aria ? ` aria-label="${esc(aria)}"` : ''}${tip ? ` data-tipkey="${esc(tip)}"` : ''}>${label}</button>`;
const bars = (id) => `<span class="load">${[1, 2, 3].map((k) => `<i class="${k <= ({ gering: 1, mittel: 2, hoch: 3 }[id] || 0) ? 'on' : ''}"></i>`).join('')}</span>`;
const need = (bed) => (versucht && bed ? ' need' : '');
const ta = (k, rows, ph) => `<textarea data-t="${k}" rows="${rows}" placeholder="${esc(ph)}">${esc(S[k])}</textarea>`;

function startHtml() {
  const q = suchQ.trim().toLowerCase();
  const treffer = q ? DR.filter((d) => !d.archived && (d.title || '').toLowerCase().includes(q)).slice(0, 8) : [];
  const kannAufbau = S.sits.length && S.raum && S.raum.bezug === 'feld' && (S.raum.spuren || []).length && (S.raum.drittel || []).length;
  return `<div class="sb-start">
    <span class="lbl">Start</span>
    <button type="button" class="ghost sm" data-s="leer" title="Alles leeren und neu anfangen">Leere Form</button>
    <button type="button" class="ghost sm${suchOffen ? ' on' : ''}" data-s="such" aria-expanded="${suchOffen}" title="Eine Form aus der Bibliothek als Vorlage nehmen: alle Felder und die Zeichnung werden übernommen">Aus Bibliothek …</button>
    <button type="button" class="ghost sm${aufbauScharf ? ' armed' : ''}" data-s="aufbau" ${kannAufbau ? '' : 'disabled'} title="${kannAufbau ? 'Setzt A1 mit Ball, A2 und V1 nach dem Peters-Grundaufbau der Grundsituation in den gewählten Raum' : 'Erst Grundsituation und Raum wählen (unter „2v1 und Raum“)'}">${aufbauScharf ? 'Nochmal klicken: Zeichnung ersetzen' : kannAufbau ? '2v1-Grundaufbau zeichnen' : '2v1-Grundaufbau (erst Grundsituation + Raum)'}</button>
    ${S.vorlage ? `<span class="note">Vorlage: ${esc(S.vorlage.title)}</span>` : ''}
    ${S.szene ? `<span class="note">Aus einer Szene nachgezeichnet${S.szene.bild ? ', Screenshot hängt an der Form' : ''}</span><button type="button" class="ghost sm" data-s="szene" title="Zurück zur Szene mit dem Screenshot">Zur Szene</button>` : ''}
    ${suchOffen ? `<div class="sb-such"><input type="search" id="sb-q" placeholder="Form suchen (Titel)" value="${esc(suchQ)}" autocomplete="off">
      ${q ? (treffer.length ? `<ul class="sb-treffer">${treffer.map((d) => `<li><button type="button" data-s="von:${esc(d.id)}">${hasDiagram(d) ? `<span class="sb-th">${diagramSVG(d.diagram, 'dg-view')}</span>` : '<span class="sb-th"></span>'}<span>${esc(d.title)}<small>${esc(TEILE.find((t) => t.id === d.part)?.name || '')}</small></span></button></li>`).join('')}</ul>` : '<p class="note">Keine Form gefunden.</p>') : '<p class="note">Titel eintippen. Die Vorlage bleibt unverändert, du baust eine neue Form daraus.</p>'}</div>` : ''}
  </div>`;
}

function felderHtml() {
  const ks = kandidaten(), wahl = coachWahl();
  const raumFeld = S.raum && S.raum.bezug === 'feld';
  return `
  <section class="sb-sec"><h2>Grunddaten</h2>
    <div class="grp"><label class="lbl" for="sb-title">Titel</label><input type="text" id="sb-title" data-t="title" class="${need(!S.title.trim()).trim()}" value="${esc(S.title)}" placeholder="z. B. 2v1 auf dem Flügel mit Rückpass-Option" maxlength="90"></div>
    <div class="grp"><div class="lbl">Teil der Einheit</div><div class="tiles${need(!S.part)}">${TEILE.map((t) => `<button type="button" class="tile${S.part === t.id ? ' on' : ''}" data-k="part:${t.id}" data-tipkey="teil:${t.id}">${teilKachel(t.id)}<span>${t.name}</span></button>`).join('')}</div></div>
    <div class="grp"><div class="lbl">Spieler</div><div class="row sb-cnts${need(!(S.feld >= 1))}">
      <span class="step sb-cnt"><span class="nm" data-tipkey="spieler:feld">${spielerIcon('feld', 20)}<small>Feldspieler</small></span><button type="button" data-k="cnt:feld:-1" aria-label="weniger Feldspieler">−</button><input class="n" type="number" min="1" max="30" data-t="feld" value="${S.feld ?? ''}" placeholder="–" aria-label="Feldspieler"><button type="button" data-k="cnt:feld:1" aria-label="mehr Feldspieler">+</button></span>
      <span class="step sb-cnt"><span class="nm" data-tipkey="spieler:tw">${spielerIcon('tw', 20)}<small>TW</small></span><button type="button" data-k="cnt:tw:-1" aria-label="weniger Torhüter">−</button><span class="n">${S.tw}</span><button type="button" data-k="cnt:tw:1" aria-label="mehr Torhüter">+</button></span>
      <button type="button" class="link" data-k="zaehlen" title="Spieler in der Zeichnung zählen (Torhüter = große Spieler)">aus Zeichnung zählen</button></div></div>
    <div class="sb-2">
      <div class="grp"><div class="lbl">Belastung</div><div class="row">${LOADS.map((l) => chip(S.load === l.id, `data-k="load:${l.id}"`, `${bars(l.id)} ${l.name}`, 'load:' + l.id)).join('')}</div></div>
      <div class="grp"><div class="lbl">Methodik</div><div class="row">${METH.map((m) => chip(S.methods.includes(m.id), `data-k="meth:${m.id}"`, esc(m.name), 'meth:' + m.id)).join('')}</div></div>
    </div>
    <div class="grp"><div class="lbl">Wozu <small class="opt">bis zu 3</small></div><div class="row sb-goals">${GOALS.map(([id, n]) => chip(S.goals.includes(id), `data-k="goal:${id}"`, esc(n))).join('')}</div></div>
  </section>

  <section class="sb-sec"><h2>2v1 und Raum</h2>
    <div class="sb-2">
      <div class="grp"><div class="lbl">Raum</div><div id="sb-fs"${raumFeld || !S.raum ? '' : ' hidden'}></div>
        <div class="row">${chip(S.raum && S.raum.bezug === 'keiner', 'data-k="raum-keiner"', 'Ohne Raumbezug')}</div></div>
      <div class="grp"><div class="lbl">2v1-Bezug</div><div class="row">${[['direkt', 'direkt'], ['indirekt', 'indirekt'], ['keiner', 'kein 2v1-Bezug']].map(([id, n]) => chip(S.bezug2v1 === id, `data-k="bezug:${id}"`, n, 'bezug:' + id)).join('')}</div>
        ${S.bezug2v1 !== 'keiner' ? `<div class="lbl">Grundsituation</div><div class="row">${Object.keys(SIT_NAMEN).map((s) => chip(S.sits.includes(s), `data-k="sit:${s}"`, sitPikto(s, 28), 'sit:' + s, SIT_NAMEN[s])).join('')}</div>
        <div class="row">${chip(S.ebenen !== 2, 'data-k="ebenen:1"', '1 Ebene', 'ebenen:1')}${chip(S.ebenen === 2, 'data-k="ebenen:2"', '2 Ebenen', 'ebenen:2')}</div>` : ''}
        <div class="lbl">Phase</div><div class="row">${chip(S.phase === 'attack', 'data-k="phase:attack"', 'Ballbesitz')}${chip(S.phase === 'defend', 'data-k="phase:defend"', 'Gegen den Ball')}</div>
        <div class="lbl">Spielelement</div><select data-t="element" aria-label="Spielelement"><option value="">–</option>${ELEM.map((e) => `<option${S.element === e ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select></div>
    </div>
    <div class="sb-2">
      <div class="grp"><div class="lbl">Stufe der Peters-Reihe</div><div class="row">${STAGES.map((s) => chip(S.stufe === s.n, `data-k="stufe:${s.n}"`, `${s.n} ${esc(s.short)}`, 'stufe:' + s.n)).join('')}</div></div>
      ${S.bezug2v1 !== 'keiner' && S.bezug2v1 !== 'indirekt' ? `<div class="grp"><div class="lbl">Verteidiger</div><div class="row">${DEF.map((x) => chip(S.def === x.n, `data-k="def:${x.n}"`, `${x.n} ${esc(x.name)}`, '', `${x.n} ${x.name}: ${x.idea}`)).join('')}</div></div>` : ''}
    </div>
  </section>

  <section class="sb-sec"><h2>Inhalt</h2>
    <div class="grp"><label class="lbl" for="sb-ziel">Ziel <small class="opt">ein Satz</small></label><input type="text" id="sb-ziel" data-t="ziel" value="${esc(S.ziel)}" placeholder="Was sollen die Spieler hier lösen?"></div>
    <div class="sb-2">
      <div class="grp"><div class="lbl">Organisation <small class="opt">eine Zeile = ein Punkt</small></div>${ta('org', 4, 'Feldgröße, Tore, Material, Aufstellung')}</div>
      <div class="grp"><div class="lbl">Ablauf</div>${ta('ablauf', 4, 'Start, Aktionen, Abschluss, Wechsel')}</div>
      <div class="grp"><div class="lbl">Regeln</div>${ta('regeln', 3, 'Punkte, Kontakte, Zonen, Zeit')}</div>
      <div class="grp"><div class="lbl">Kriterien <small class="opt">woran erkenne ich es?</small></div>${ta('kriterien', 3, 'Erfolgskriterien')}</div>
    </div>
    ${S.weiteres ? `<div class="grp"><div class="lbl">Weiteres <small class="opt">aus der Vorlage, frei</small></div>${ta('weiteres', 4, '')}</div>` : ''}
  </section>

  <section class="sb-sec"><h2>Coachingpunkte <small class="opt">aus der festen Lösungsliste, 2–3 wählen</small></h2>
    ${ks.length ? `<ul class="sb-coach">${ks.map((l) => { const on = wahl.includes(l.id); return `<li class="${on ? 'on' : ''}"><label class="chk"><input type="checkbox" data-c="${l.id}" ${on ? 'checked' : ''} ${!on && wahl.length >= 3 ? 'disabled' : ''}><b>${esc(l.name)}</b><span class="note">${esc(l.text)}</span></label>${on ? `<input type="text" data-w="${l.id}" value="${esc(S.coach[l.id] || '')}" placeholder="Warum in dieser Form? (optional)">` : ''}</li>`; }).join('')}</ul>` : `<p class="note">${S.bezug2v1 === 'keiner' ? 'Kein 2v1-Bezug: keine Lösungen aus der Grundsituations-Liste.' : 'Erst unter „2v1 und Raum“ eine Grundsituation wählen.'}</p>`}
  </section>`;
}

function fussHtml() {
  const f = fehlt();
  return `<div class="sb-fuss">
    <button type="button" class="go narrow${f.length ? ' wartet' : ''}" data-k="speichern" ${busy ? 'disabled' : ''}>${busy ? 'Speichere …' : 'In die Bibliothek speichern'}</button>
    ${versucht && f.length ? `<span class="note sb-fehlt">Noch offen: ${f.join(' · ')}</span>` : '<span class="note">Als Entwurf, ohne KI. Der Entwurf hier bleibt gemerkt, bis du speicherst.</span>'}
  </div>`;
}

function render() {
  if (!root) return;
  if (gespeichert) {
    root.innerHTML = `<div class="sb"><section class="sb-sec sb-ok"><h2>Gespeichert</h2><p>„${esc(gespeichert.title)}“ liegt als Entwurf in der Bibliothek.</p>
      <div class="row"><button type="button" class="go narrow" data-k="oeffnen">In der Bibliothek öffnen</button><button type="button" class="ghost" data-k="reihe" title="Die KI baut aus dieser Form eine methodische Reihe nach Peters: Gerüst bleibt, nur der Druck steigt">Peters-Reihe daraus bauen</button>${rahmen && rahmen.zurueck ? `<button type="button" class="ghost" data-k="zurueck">${esc(rahmen.zurueck.label)}</button>` : ''}<button type="button" class="ghost" data-k="weiter">Nächste Form bauen</button></div></section></div>`;
    return;
  }
  root.innerHTML = `<div class="sb">
    ${rahmen && rahmen.zurueck ? `<div class="row"><button type="button" class="go narrow" data-k="zurueck">${esc(rahmen.zurueck.label)}</button></div>` : ''}
    ${startHtml().replace('<div class="sb-start">', '<div class="sb-start" id="sb-start">')}
    <div class="sb-grid">
      <div class="sb-links"><section class="sb-sec sb-zeichnung"><h2>Zeichnung <small class="opt">Tasten F Feld, 1/2/3 Spieler, T/M Tore, G V-Linie, W V-Zone, E Linie, B Ball</small></h2><div id="sb-draw"></div></section></div>
      <div class="sb-rechts"><div id="sb-felder">${felderHtml()}</div><div id="sb-fuss">${fussHtml()}</div></div>
    </div></div>`;
  editorMount(S.diagram);
  bindFelder();
  bindStart();
}
function paintFelder() { const h = root && root.querySelector('#sb-felder'); if (!h) return; const y = window.scrollY; h.innerHTML = felderHtml(); bindFelder(); window.scrollTo(0, y); }
function paintFuss() { const h = root && root.querySelector('#sb-fuss'); if (h) h.innerHTML = fussHtml(); }
function paintStart() { const h = root && root.querySelector('#sb-start'); if (!h) return; h.outerHTML = startHtml().replace('<div class="sb-start">', '<div class="sb-start" id="sb-start">'); bindStart(); }
function bindStart() {
  const q = root.querySelector('#sb-q');
  if (q) { q.oninput = (e) => { suchQ = e.target.value; const pos = e.target.selectionStart; paintStart(); const n = root.querySelector('#sb-q'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }; }
}
function bindFelder() {
  const fs = root.querySelector('#sb-fs');
  if (fs && !fs.hidden) mountFeldschema(fs, S.raum && S.raum.bezug === 'feld' ? S.raum : {}, (v) => {
    const leerVorher = !(zeichnungJetzt()?.items || []).length;
    S.raum = v.spuren.length || v.drittel.length ? { bezug: 'feld', spuren: v.spuren, drittel: v.drittel } : null;
    // leere Zeichnung folgt dem Raum (gezeigte Drittel), eine gefüllte bleibt, wie sie ist
    if (leerVorher && v.drittel.length) { S.diagram = emptyDiagram(v.drittel); editorMount(S.diagram); }
    paintStart(); merke();
  });
}

/* ---------- Eingaben ---------- */
function onInput(e) {
  const t = e.target;
  if (t.dataset.t) {
    const k = t.dataset.t;
    if (k === 'feld') { const n = parseInt(t.value, 10); S.feld = Number.isFinite(n) ? Math.max(1, Math.min(30, n)) : null; }
    else S[k] = t.value;
    if (versucht && (k === 'title' || k === 'feld')) { t.classList.toggle('need', k === 'title' ? !S.title.trim() : !(S.feld >= 1)); paintFuss(); }
    merke(); return;
  }
  if (t.dataset.w) { S.coach[t.dataset.w] = t.value; merke(); }
}
function onChange(e) {
  const t = e.target;
  if (t.dataset.c) { const id = t.dataset.c; if (t.checked) S.coach[id] = S.coach[id] || ''; else delete S.coach[id]; paintFelder(); merke(); }
  if (t.dataset.t === 'element') { S.element = t.value; merke(); }
}
function onClick(e) {
  const s = e.target.closest('[data-s]');
  if (s && root.contains(s)) {
    const [a, ...rest] = s.dataset.s.split(':'); const v = rest.join(':');
    if (a === 'szene') { zeigeModus('szene'); return; }
    if (a === 'leer') { if (hatInhalt() && !s.dataset.armed) { s.dataset.armed = '1'; s.textContent = 'Nochmal klicken: alles leeren'; setTimeout(() => { if (s.isConnected) { delete s.dataset.armed; s.textContent = 'Leere Form'; } }, 2500); return; } S = leer(); versucht = false; entwurfWeg(); suchOffen = false; render(); return; }
    if (a === 'such') { suchOffen = !suchOffen; paintStart(); if (suchOffen) root.querySelector('#sb-q')?.focus(); return; }
    if (a === 'von') { const d = DR.find((x) => x.id === v); if (!d) return; ausForm(d); suchOffen = false; suchQ = ''; versucht = false; render(); merke(); toast('Vorlage übernommen'); return; }
    if (a === 'aufbau') {
      if ((zeichnungJetzt()?.items || []).length && !aufbauScharf) { aufbauScharf = true; paintStart(); setTimeout(() => { if (aufbauScharf) { aufbauScharf = false; paintStart(); } }, 2500); return; }
      aufbauScharf = false; const dg = grundaufbau(); if (!dg) return;
      S.diagram = dg; editorMount(dg); paintStart(); merke(); return;
    }
    return;
  }
  const x = e.target.closest('[data-k]'); if (!x || !root.contains(x)) return;
  const [k, v, w] = x.dataset.k.split(':');
  if (k === 'speichern') return speichern();
  if (k === 'oeffnen') return oeffneInBibliothek(gespeichert && gespeichert.id);
  if (k === 'weiter') { gespeichert = null; render(); return; }
  if (k === 'reihe') { if (gespeichert && gespeichert.doc && window.__ws.reiheAusForm) window.__ws.reiheAusForm(gespeichert.doc); return; }
  if (k === 'zurueck') { if (rahmen && rahmen.zurueck) rahmen.zurueck.fn(); return; }
  if (k === 'part') { S.part = S.part === v ? '' : v; if (!S.load && v === 'cooldown') S.load = 'gering'; }
  else if (k === 'cnt') { const cur = S[v] ?? (v === 'feld' ? 0 : 0); S[v] = Math.max(v === 'feld' ? 1 : 0, Math.min(30, cur + +w)); }
  else if (k === 'zaehlen') { const z = zaehle(zeichnungJetzt()); if (!z.feld && !z.tw) { toast('Noch keine Spieler in der Zeichnung'); return; } S.feld = z.feld || null; S.tw = z.tw; }
  else if (k === 'load') S.load = S.load === v ? '' : v;
  else if (k === 'meth') S.methods = S.methods.includes(v) ? S.methods.filter((m) => m !== v) : [...S.methods, v];
  else if (k === 'goal') { if (S.goals.includes(v)) S.goals = S.goals.filter((g) => g !== v); else if (S.goals.length < 3) S.goals = [...S.goals, v]; else { toast('Höchstens drei'); return; } }
  else if (k === 'raum-keiner') S.raum = S.raum && S.raum.bezug === 'keiner' ? null : { bezug: 'keiner' };
  else if (k === 'bezug') { S.bezug2v1 = S.bezug2v1 === v ? null : v; if (v === 'keiner' && S.bezug2v1) { S.sits = []; S.coach = {}; S.def = null; } }
  else if (k === 'sit') { S.sits = S.sits.includes(v) ? S.sits.filter((y) => y !== v) : [...S.sits, v]; if (S.sits.length && !S.bezug2v1) S.bezug2v1 = 'direkt'; }
  else if (k === 'ebenen') S.ebenen = +v;
  else if (k === 'phase') S.phase = S.phase === v ? '' : v;
  else if (k === 'stufe') S.stufe = S.stufe === +v ? null : +v;
  else if (k === 'def') S.def = S.def === +v ? null : +v;
  else return;
  paintFelder(); paintFuss(); paintStart(); merke();
}
async function oeffneInBibliothek(id) {
  location.hash = 'bibliothek';
  if (!id) return;
  const { oeffneForm } = await import('./bibliothek.js');
  // Die Liste kommt über den DB-Abo nach; kurz warten, bis die neue Form drin ist
  for (let i = 0; i < 20; i++) { if (DR.some((d) => d.id === id)) break; await new Promise((r) => setTimeout(r, 150)); }
  oeffneForm(id);
}

/* ---------- Umschalter KI / selbst ---------- */
export function zeigeModus(m) {
  modus = m === 'selbst' || m === 'szene' ? m : 'ki';
  const ki = $('bauen-root'), sb = $('selbst-root'), sz = $('szene-root');
  if (ki) ki.hidden = modus !== 'ki';
  if (sb) sb.hidden = modus !== 'selbst';
  if (sz) sz.hidden = modus !== 'szene';
  if (modus === 'szene' && window.__ws && window.__ws.zeigeSzene) window.__ws.zeigeSzene();
  // Luca 11.12.: „Mit KI bauen“ gibt es nicht mehr als eigenen Modus; 'ki' zeigt nur noch die Peters-Reihe aus einer Szene oder Form
  document.querySelectorAll('#sb-modus button').forEach((b) => { const on = b.dataset.m === modus || (modus === 'ki' && b.dataset.m === 'szene'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  if (modus === 'selbst' && root && !root.firstChild) render();
  try { if (modus !== 'ki') localStorage.setItem('ws-bauen-modus', modus); } catch (e) { /* egal */ }
}
/** Rahmen aus Einheiten (Teil, Spieler, onSaved, zurück). Gilt auch, wenn Luca dort auf „Selbst bauen“ wechselt. */
export function selbstRahmen(r = null) {
  rahmen = r && (r.onSaved || r.zurueck) ? r : null;
  if (r) { if (r.teil && !S.part) S.part = r.teil; if (r.feld && !S.feld) S.feld = r.feld; if (r.tw != null && !S.tw) S.tw = r.tw; }
  gespeichert = null;
  if (root && root.firstChild) render();
}

export function mountSelbst(view) {
  if (!view || $('selbst-root')) return;
  const l = document.createElement('link'); l.id = 'css-selbst'; l.rel = 'stylesheet'; l.href = new URL('../css/selbstbauen.css', import.meta.url).href;
  const last = [...document.querySelectorAll('link[rel="stylesheet"]')].pop(); if (last) last.after(l); else document.head.appendChild(l);
  const bar = document.createElement('div'); bar.className = 'sb-modus-bar';
  bar.innerHTML = `<div class="seg" id="sb-modus" role="group" aria-label="Wie bauen?"><button type="button" data-m="szene" title="Screenshot als Vorlage, Setup selbst darüber zeichnen, daraus eine Form oder Peters-Reihe">Szene nachzeichnen</button><button type="button" data-m="selbst" title="Form selbst anlegen: alle Felder und die Zeichnung von Hand, ohne KI">Selbst bauen</button></div>`;
  view.prepend(bar);
  root = document.createElement('div'); root.id = 'selbst-root'; root.hidden = true;
  view.appendChild(root);
  bar.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) zeigeModus(b.dataset.m); });
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  root.addEventListener('pointerup', (e) => { if (e.target.closest('#sb-draw')) merke(); });
  root.addEventListener('keyup', (e) => { if (!e.target.closest('input,textarea,select')) merke(); });
  window.addEventListener('beforeunload', () => { if (modus === 'selbst' && hatInhalt()) { try { zeichnungJetzt(); localStorage.setItem(ENTWURF_KEY, JSON.stringify(S)); } catch (e) { /* egal */ } } });
  subscribe('drills', (l) => { DR = l.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'de')); if (suchOffen && suchQ) paintStart(); });
  entwurfLaden();
  let m = 'szene'; try { m = localStorage.getItem('ws-bauen-modus') || 'szene'; } catch (e) { /* egal */ }
  if (m === 'ki') m = 'szene';
  zeigeModus(m);
}
export const selbstState = () => S;
export const modusJetzt = () => modus;
/** Aus „Szene nachzeichnen“: Felder vorbelegt öffnen (ersetzt den Entwurf). */
export function oeffneSelbstMit(v = {}) {
  S = { ...leer(), ...JSON.parse(JSON.stringify(v)) };
  versucht = false; gespeichert = null; suchOffen = false;
  location.hash = 'bauen'; zeigeModus('selbst'); render(); merke();
  toast('Aus der Szene übernommen'); window.scrollTo(0, 0);
}
/** Aus der Bibliothek: „+ Neue Form“ (leer bzw. angefangener Entwurf) oder „Als Vorlage“ (Form d als Kopie). */
export function oeffneSelbst(d = null) {
  location.hash = 'bauen';
  zeigeModus('selbst');
  if (d) { ausForm(d); versucht = false; gespeichert = null; suchOffen = false; render(); merke(); toast('Vorlage übernommen'); }
  else if (gespeichert) { gespeichert = null; render(); }
  window.scrollTo(0, 0);
}
