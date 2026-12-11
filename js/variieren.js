// W38 Variieren: aus einer Form der Bibliothek entsteht EINE neue Form. Genau eine Sache ändert sich
// (Grundsituation, Raum, Stufe oder Teil), der Rest des Gerüsts bleibt, damit die Handschrift erkennbar bleibt.
// Ablauf wie beim Bauen (Konzept Sprint 4, Abschnitt 6): Gerüst ablesen + anpassen (1 Anfrage) → Stufe ausformulieren → zeichnen.
// Danach der Prüfschritt wie beim Bauen (pruefung.js): App-Prüfung + KI-Prüfung, einmal nachbessern.
// Nutzt stufePrompt/zeichnenPrompt/zusammenfuehren/normalizeGrundidee aus reihe.js nur lesend.
// Gespeichert wird als Entwurf mit Verweis auf die Ausgangsform (Feld ausgangsform).
import { esc, toast } from './ctx.js';
import { ask, errMsg } from './ki.js';
import { subscribe } from './db.js';
import { diagramSVG, hasDiagram } from './pitchdraw.js';
import { mountFeldschema, raumText as raumLabel } from './feldschema.js';
import { buildVorschlag, raumText } from './vorschlaege.js';
import { normalizeGrundidee, stufePrompt, zeichnenPrompt, zusammenfuehren } from './reihe.js';
import { STAGES, TEILE, SIT_NAMEN, STUFEN_JE_TEIL } from './konst.js';
import { LOESUNGEN, loesungById, loesungenFor } from '../data/loesungen.js';
import { coachingSicht } from './schema.js';
import { saveForms } from './formspeichern.js';
import { kbAuswahl } from './kb-auswahl.js';
import { mdHtml } from './bauen.js';
import { initStil, stilText, stilProfil, vorbilderFuer, vorbilderText } from './stil.js';
import { appPruefung, pruefPrompt, normalizePruefung, nachbesserPrompt, abschluss, PUNKTE } from './pruefung.js';

/* ---------- Reine Logik (ohne DOM, in Node testbar) ---------- */
export const ARTEN = [
  { id: 'sit', name: 'Grundsituation' },
  { id: 'raum', name: 'Raum' },
  { id: 'stufe', name: 'Stufe' },
  { id: 'teil', name: 'Teil' },
];
const PHASE_NAME = { attack: 'Ballbesitz', defend: 'Gegen den Ball' };
const teilName = (id) => (TEILE.find((t) => t.id === id) || {}).name || id || 'offen';
const stufeName = (n) => (STAGES[n - 1] ? `${n} ${STAGES[n - 1].name}` : 'offen');
const sitName = (sits) => (sits || []).map((g) => SIT_NAMEN[g.sit] || g.sit).join(' + ') || 'keine';
const raumName = (r) => (r && r.spuren && r.spuren.length && r.drittel && r.drittel.length ? raumLabel(r) : 'ohne Raum');

function spielerAus(d) {
  const p = ((d.diagram && d.diagram.items) || []).filter((x) => x && x.t === 'p');
  const istTw = (x) => x.s === 3 || x.tw;
  if (p.length) {
    const tw = p.filter(istTw).length, feld = p.filter((x) => !istTw(x) && x.c !== 'amber').length;
    return { feld: feld >= 2 ? feld : (d.spieler && d.spieler.feld) || 4, tw, neutral: p.filter((x) => !istTw(x) && x.c === 'amber').length };
  }
  return { feld: (d.spieler && d.spieler.feld) || 4, tw: (d.spieler && d.spieler.tw) || 0, neutral: 0 };
}
/** Was in der Zeichnung der Ausgangsform steht (Spieler je Farbe, Material) – Obergrenze für die Variante. */
export function besetzung(d) {
  const it = (d.diagram && d.diagram.items) || [], p = it.filter((x) => x.t === 'p' && !(x.s === 3 || x.tw));
  const n = (f) => it.filter(f).length;
  return { angriff: p.filter((x) => x.c === 'pink').length, abwehr: p.filter((x) => x.c === 'white').length, neutral: p.filter((x) => x.c === 'amber').length,
    tw: n((x) => x.t === 'p' && (x.s === 3 || x.tw)), tore: n((x) => ['goal', 'small', 'mini'].includes(x.t)), huetchen: n((x) => ['cone', 'dummy', 'pole'].includes(x.t)), zonen: n((x) => x.t === 'zone' && x.art !== 'feld') };
}
/** Stichpunkte je Abschnitt der Beschreibung (## Organisation, ## Ablauf, ## Regeln …). */
export function umfang(d) {
  const out = {}; let cur = null;
  for (const z of String(d.description || '').split('\n')) {
    const h = z.match(/^##\s+(.+)/); if (h) { cur = h[1].trim().toLowerCase(); out[cur] = 0; continue; }
    if (cur && /^-\s+/.test(z)) out[cur]++;
  }
  return { organisation: out.organisation || 0, ablauf: out.ablauf || 0, regeln: out.regeln || 0, kriterien: out.kriterien || 0 };
}
/** Höchstzahl Stichpunkte je Liste: wie die Ausgangsform, mindestens 2, höchstens eins mehr wenn die Änderung es braucht. */
export const grenze = (n) => Math.max(2, n) + 1;
/** Kürzt die Listen der KI-Antwort auf den Umfang der Ausgangsform. */
export function kuerzen(inhalt, um) {
  const o = { ...inhalt };
  for (const k of ['organisation', 'ablauf', 'regeln', 'kriterien']) if (Array.isArray(o[k])) o[k] = o[k].slice(0, grenze(um[k]));
  return o;
}
/** Vorgabe für alle Prompts der Variante: keine zusätzlichen Personen, kein zusätzliches Material, kein größerer Umfang. */
export function rahmenText(b, um, a) {
  const darf = a.art === 'stufe' ? ' Ausnahme: Die neue Stufe darf das VERHALTEN der Verteidiger ändern, nicht ihre Zahl.' : a.art === 'raum' ? ' Ausnahme: Tore und Linien dürfen in den neuen Raum wandern, aber nicht mehr werden.' : '';
  return `RAHMEN DER VARIANTE (streng, aus der Ausgangsform abgezählt):
- Personen: ${b.angriff} Angreifer (pink), ${b.abwehr} Verteidiger (weiß), ${b.neutral} Neutrale/Anspieler (amber), ${b.tw} Torhüter. KEINE zusätzlichen Spieler, insbesondere KEINE zusätzlichen Neutralen oder Anspieler. ${b.neutral ? 'Neutrale nur so viele wie hier.' : 'Die Ausgangsform hat KEINE Neutralen: zeichne und beschreibe keine.'} Der Trainer wird nicht gezeichnet.
- Material: höchstens ${b.tore} Tore, ${b.huetchen} Hütchen/Dummies/Stangen, ${b.zonen} Zonen.
- Umfang: höchstens ${grenze(um.organisation)} Punkte Organisation, ${grenze(um.ablauf)} Punkte Ablauf, ${grenze(um.regeln)} Punkte Regeln, ${grenze(um.kriterien)} Punkte Kriterien. Keine zusätzlichen Regeln, Wertungen oder Zusatzaufgaben, außer die eine Änderung verlangt sie.${darf}
So einfach wie die Ausgangsform: Die Variante unterscheidet sich NUR in der einen Änderung.`;
}
/** App-Prüfung zusätzlich zu pruefung.js: nicht mehr Neutrale und Material als die Ausgangsform. */
export function rahmenPruefung(doc, b) {
  const nb = besetzung(doc), out = [];
  const zuviel = [];
  if (nb.neutral > b.neutral) zuviel.push(`${nb.neutral - b.neutral} Neutrale zu viel`);
  if (nb.angriff + nb.abwehr > b.angriff + b.abwehr) zuviel.push('mehr Feldspieler als die Ausgangsform');
  if (nb.huetchen > b.huetchen + 2) zuviel.push('mehr Hütchen/Dummies als die Ausgangsform');
  if (nb.zonen > b.zonen) zuviel.push('zusätzliche Zonen');
  out.push({ id: 'rahmen', art: 'pflicht', ok: !zuviel.length, text: zuviel.length ? zuviel.join(', ') + ' – entfernen, nur die Personen und das Material der Ausgangsform nutzen' : '' });
  return out;
}
/** Neutrale, die trotz allem zu viel gezeichnet sind, entfernen (die zuletzt gezeichneten zuerst, samt ihrer Pfeile). */
export function neutraleKappen(dg, max) {
  if (!dg || !Array.isArray(dg.items)) return dg;
  const am = dg.items.filter((x) => x.t === 'p' && x.c === 'amber' && !(x.s === 3 || x.tw));
  if (am.length <= max) return dg;
  const weg = new Set(am.slice(max));
  const nah = (l, p) => Math.hypot(l.x1 - p.x, l.y1 - p.y) < 4;
  const items = dg.items.filter((x) => !weg.has(x) && !(x.t === 'line' && x.c === 'amber' && [...weg].some((p) => nah(x, p))));
  return { ...dg, items };
}
/** Liest das Gerüst der Ausgangsform ab: Lesart, Stufe, Teil, Spieler, eingebaute Regel. */
export function ausgangsLage(d) {
  const sz = (d.szene && d.szene.lesart) || {};
  const sits = Array.isArray(d.grundsituationen) && d.grundsituationen.length ? d.grundsituationen : sz.grundsituationen || [];
  const r = d.raum && d.raum.bezug === 'feld' ? d.raum : null;
  const teil = d.part || 'main';
  const stufe = d.stufe || (d.profile && d.profile.stufe) || (STUFEN_JE_TEIL[teil] || [2, 3, 4])[1];
  const shots = (d.szene && d.szene.shots) || [];
  return {
    teil, stufe, ...spielerAus(d),
    regel: (d.regelvorschlaege || [])[0] ? d.regelvorschlaege[0].id : null,
    besetzung: besetzung(d), umfang: umfang(d),
    shots,
    lesart: {
      kurz: sz.kurz || (d.grundidee && d.grundidee.satz) || d.title || '',
      begruendung: sz.begruendung || '',
      grundsituationen: sits.map((g) => ({ sit: g.sit, ebenen: g.ebenen === 2 ? 2 : 1 })),
      bezug2v1: d.bezug2v1 || (sits.length ? 'direkt' : 'keiner'),
      phase: sz.phase || PHASE_NAME[d.phase] || '',
      element: d.element || sz.element || '',
      raum: { spuren: (r && r.spuren) || [], drittel: (r && r.drittel) || [], sicher: true },
      hasShots: shots.length > 0,
    },
  };
}

/** Ist die gewählte Änderung vollständig und wirklich anders als die Ausgangsform? */
export function aenderungGueltig(lage, a) {
  if (!a || !a.art || a.wert == null) return false;
  if (a.art === 'sit') return !(lage.lesart.grundsituationen.length === 1 && lage.lesart.grundsituationen[0].sit === a.wert);
  if (a.art === 'raum') {
    const v = a.wert, r = lage.lesart.raum, gleich = (x, y) => x.length === y.length && x.every((k) => y.includes(k));
    return !!(v.spuren && v.spuren.length && v.drittel && v.drittel.length) && !(gleich(v.spuren, r.spuren) && gleich(v.drittel, r.drittel));
  }
  if (a.art === 'stufe') return +a.wert !== lage.stufe && +a.wert >= 1 && +a.wert <= 4;
  if (a.art === 'teil') return a.wert !== lage.teil && TEILE.some((t) => t.id === a.wert);
  return false;
}

/** Wendet GENAU EINE Änderung an. Alles andere bleibt wie in der Ausgangsform. */
export function wendeAn(lage, a) {
  const n = JSON.parse(JSON.stringify(lage));
  if (a.art === 'sit') {
    const eb = lage.lesart.grundsituationen.some((g) => g.ebenen === 2) ? 2 : 1;
    n.lesart.grundsituationen = [{ sit: a.wert, ebenen: eb }];
    n.lesart.bezug2v1 = 'direkt';
  }
  if (a.art === 'raum') n.lesart.raum = { spuren: [...a.wert.spuren], drittel: [...a.wert.drittel], sicher: true };
  if (a.art === 'stufe') n.stufe = +a.wert;
  if (a.art === 'teil') n.teil = a.wert;
  return n;
}

/** Lesbar: was vorher war, was jetzt ist. */
export function aenderungText(lage, a) {
  const neu = wendeAn(lage, a);
  const f = { sit: (l) => sitName(l.lesart.grundsituationen), raum: (l) => raumName(l.lesart.raum), stufe: (l) => stufeName(l.stufe), teil: (l) => teilName(l.teil) }[a.art];
  const art = (ARTEN.find((x) => x.id === a.art) || {}).name || a.art;
  return { art, vorher: f(lage), nachher: f(neu), satz: `${art}: ${f(lage)} → ${f(neu)}` };
}

const AUFTRAG = {
  sit: 'Die GRUNDSITUATION wechselt. Raum, Teil, Stufe und Spielerzahl bleiben. Passe Auftakt und Kern-Gruppe so an, dass genau die neue Grundsituation entsteht; Spielrichtung und Wiedererkennungsmerkmal möglichst behalten. Coachingpunkte neu aus der Liste der neuen Grundsituation.',
  raum: 'Die Form zieht in einen anderen RAUM. Grundsituation, Teil, Stufe und Spielerzahl bleiben. Passe Auftakt, Spielrichtung und Wiedererkennungsmerkmal an den neuen Raum an (andere Linien, anderes Tor oder Minitor, andere Anspieler).',
  stufe: 'Nur die STUFE ändert sich. Das Gerüst (Raum, Grundsituation, Auftakt, Spielrichtung, Kern-Gruppe, Merkmal, Coachingpunkte) bleibt so nah wie möglich an der Ausgangsform; es drehen sich nur die Stellschrauben der neuen Stufe.',
  teil: 'Nur der TEIL DER EINHEIT ändert sich. Gerüst bleibt; Intensität, Belastung und Gegnerdosierung passen zum neuen Teil.',
};

/** Schritt B für Variieren: Gerüst aus der Ausgangsform ablesen und an die eine Änderung anpassen. */
export function variationPrompt({ d, lage, neu, a, kb = '', regeln = '(leer)', stil = '', vorbilder = '' }) {
  const t = aenderungText(lage, a);
  const ls = neu.lesart.bezug2v1 === 'keiner' ? [] : loesungenFor(neu.lesart.grundsituationen);
  const gewaehlt = (d.coaching || []).filter((c) => c.gewaehlt).map((c) => c.id);
  return `Du bist Trainingsdesigner für Fußball. Lucas Methodik: 2v1 (Peters/Schumacher) ist die Linse.

WISSENSBASIS:
${kb}

AUSGANGSFORM (von Luca, bewährt): „${d.title}“
Teil: ${teilName(lage.teil)}. Stufe: ${stufeName(lage.stufe)}. Spieler: ${lage.feld} + ${lage.tw} TW. Grundsituation: ${sitName(lage.lesart.grundsituationen)}. Raum: ${raumName(lage.lesart.raum)}.
${d.grundidee && d.grundidee.satz ? 'Grundidee: ' + d.grundidee.satz + '\n' : ''}${gewaehlt.length ? 'Coachingpunkte: ' + gewaehlt.join(', ') + '\n' : ''}Beschreibung:
${String(d.description || '').slice(0, 2400)}

${stil ? stil + '\n\n' : ''}${vorbilder ? vorbilder + '\n\n' : ''}VARIANTE: Aus der Ausgangsform entsteht GENAU EINE neue Form. GENAU EINE Sache ändert sich:
${t.satz}
${AUFTRAG[a.art]}
Neue Form: Teil ${teilName(neu.teil)}, Stufe ${stufeName(neu.stufe)}, Grundsituation ${sitName(neu.lesart.grundsituationen)}, Raum ${raumText(neu.lesart.raum)}, ${neu.feld} Feldspieler + ${neu.tw} TW.
${rahmenText(lage.besetzung, lage.umfang, a)}
Lies zuerst das Gerüst der Ausgangsform ab (Raum, Grundsituation, Auftakt, Spielrichtung, Kern-Gruppe, Merkmal, Coachingpunkte) und ändere dann nur, was die eine Änderung verlangt. Die Handschrift der Ausgangsform muss erkennbar bleiben.
${ls.length ? `COACHINGPUNKTE: 2–3 aus dieser FESTEN Liste, keine anderen:\n${ls.map((l) => `${l.id} | ${l.name}: ${l.text}`).join('\n')}` : 'Kein 2v1-Bezug: "coaching": [].'}
REGELBAUKASTEN (id | Titel | Methodik | Wirkung; Favoriten oben): ${regeln}
${lage.regel ? `Die Ausgangsform nutzt die Regel ${lage.regel}; behalte sie, wenn sie zur neuen Form passt.` : 'Wähle 0–1 passende Regel (Favoriten bevorzugt).'}
Erfinde nichts: Unsicheres kommt in "offen".

Deutsch, knapp. Antworte NUR mit JSON:
{"satz":"Grundidee der neuen Form in EINEM Satz","auftakt":"wie das 2v1 entsteht, 1 Satz","spielrichtung":"wohin gespielt wird","kern":"Kern-Gruppe und Rollen, 1 Satz","merkmal":"Wiedererkennungsmerkmal, 1 Satz","coaching":["id",".."],"stufen":[{"stufe":${neu.stufe},"aenderung":"was sich gegenüber der Ausgangsform ändert, 1 kurzer Satz","regel":"id oder leer"}],"offen":["..."]}`;
}

/** Verweis auf die Ausgangsform, der an der neuen Form gespeichert wird. */
export function verweis(d, lage, a) {
  const t = aenderungText(lage, a);
  return { id: d.id, title: d.title || '', art: a.art, vorher: t.vorher, nachher: t.nachher };
}

/* ---------- Darstellung ---------- */
let RULES = [], KNOW = [], an = false, dlg = null, V = null;
const neuV = (d, opts) => ({ d, lage: ausgangsLage(d), a: { art: null, wert: null }, status: 'wahl', msg: '', doc: null, idee: null, savedId: null, opts });

export function initVariieren() {
  if (an) return; an = true;
  subscribe('rules', (l) => { RULES = l; });
  subscribe('knowledge', (l) => { KNOW = l; });
  initStil();
}
const regelnText = () => [...RULES].filter((r) => !r.archived).sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0)).slice(0, 80).map((r) => `${r.id} | ${r.title} | ${r.method || ''} | ${(r.effect || '').slice(0, 90)}`).join('\n') || '(leer)';
const regelTitel = (id) => { const r = RULES.find((x) => x.id === id); return r ? `${r.title}${r.effect ? ' – ' + String(r.effect).slice(0, 120) : ''}` : ''; };
function kbText(neu) {
  const k = ['GRUNDSITUATIONEN UND IHRE FESTEN LÖSUNGEN (nicht erweitern): ' + Object.values(LOESUNGEN).map((x) => `${x.titel}: ${x.loesungen.map((l) => l.name).join(', ')}`).join(' | '),
    'STUFEN DER PETERS-REIHE: ' + STAGES.map((s) => `${s.n} ${s.name}: ${s.idea}`).join(' | ')];
  const aw = kbAuswahl(KNOW, { teil: neu.teil, lesart: neu.lesart, stufe: neu.stufe });
  if (aw.text) k.push('WISSEN AUS LUCAS VAULT (nach Passung gewählt): ' + aw.text);
  return k.join('\n');
}

const STIL = `.var-dlg{width:min(1080px,96vw)}.var{padding:22px 24px 24px;display:grid;gap:14px;position:relative}
.var h2{margin:0;font-size:22px}.var .var-x{position:absolute;top:12px;right:14px}
.var-vs{display:grid;grid-template-columns:1fr 1fr;gap:16px}.var-vs .lbl{margin-bottom:6px}
.var-vs .bw-draw svg{max-height:380px}.var-diff{font-weight:700}
.var-fs{max-width:340px}.var-res{display:grid;gap:10px}
@media(max-width:760px){.var-vs{grid-template-columns:1fr}}`;

function el() {
  if (dlg) return dlg;
  const st = document.createElement('style'); st.textContent = STIL; document.head.appendChild(st);
  dlg = document.createElement('dialog'); dlg.className = 'bib-dlg var-dlg'; document.body.appendChild(dlg);
  dlg.addEventListener('click', onClick);
  dlg.addEventListener('close', () => { const v = V; V = null; if (v && !v.savedId && v.opts.onAbbruch) v.opts.onAbbruch(); });
  return dlg;
}

/** Öffnet Variieren für Form d. opts: { onSaved(id), onAbbruch() }. */
export function oeffneVariieren(d, opts = {}) {
  initVariieren();
  V = neuV(d, opts);
  paint(); const e = el(); if (!e.open) e.showModal();
}

const chip = (on, attrs, label, dis = false) => `<button type="button" class="chip${on ? ' on' : ''}" ${attrs} aria-pressed="${!!on}"${dis ? ' disabled title="So ist es jetzt"' : ''}>${label}</button>`;
function werteHtml() {
  const { lage, a } = V;
  if (a.art === 'sit') { const jetzt = lage.lesart.grundsituationen.length === 1 ? lage.lesart.grundsituationen[0].sit : null; return `<div class="row">${Object.keys(SIT_NAMEN).map((s) => chip(a.wert === s, `data-v="wert:${s}"`, SIT_NAMEN[s] + (s === jetzt ? ' (jetzt)' : ''), s === jetzt)).join('')}</div>`; }
  if (a.art === 'raum') return `<div class="var-fs" id="var-fs"></div>`;
  if (a.art === 'stufe') return `<div class="row">${STAGES.map((s) => chip(+a.wert === s.n, `data-v="wert:${s.n}"`, `${s.n} ${esc(s.name)}${s.n === lage.stufe ? ' (jetzt)' : ''}`, s.n === lage.stufe)).join('')}</div>`;
  if (a.art === 'teil') return `<div class="row">${TEILE.map((t) => chip(a.wert === t.id, `data-v="wert:${t.id}"`, esc(t.name) + (t.id === lage.teil ? ' (jetzt)' : ''), t.id === lage.teil)).join('')}</div>`;
  return '';
}
const bild = (d) => (hasDiagram(d) ? `<div class="bw-draw">${diagramSVG(d.diagram, 'dg-view')}</div>` : '<div class="bw-draw bib-noimg"></div>');
/** Prüfbericht als eine schmale Zeile, Details im Tooltip (wie an den Karten beim Bauen). */
function pruefZeile(n) {
  const pr = n.pruefung;
  if (!pr) return V.pruefFehler ? '<p class="bw-pruef"><span class="pz">Prüfung nicht gelaufen</span></p>' : '';
  const prof = stilProfil(), name = (id) => (id.startsWith('stil:') ? (((prof && prof.leitsaetze) || []).find((l) => 'stil:' + l.id === id) || {}).satz || id.slice(5) : (PUNKTE[id] || {}).name || (id === 'rahmen' ? 'Rahmen der Ausgangsform' : id));
  const pf = pr.punkte.filter((p) => !p.id.startsWith('stil:')), stil = pr.punkte.filter((p) => p.id.startsWith('stil:'));
  const z = (p) => `<span class="pz ${p.ok ? 'ok' : p.art === 'leitlinie' ? 'hint' : 'no'}${p.nachgebessert ? ' nb' : ''}" title="${esc(name(p.id) + (p.text ? ': ' + p.text : ''))}">${p.ok ? '✓' : '✗'} ${esc(name(p.id))}</span>`;
  const st = stil.length ? `<span class="pz ${stil.every((p) => p.ok) ? 'ok' : 'hint'}" title="${esc('Stil (Richtung, keine Pflicht)\n' + stil.map((p) => `${p.ok ? '✓' : '✗'} ${name(p.id)}${p.text ? ': ' + p.text : ''}`).join('\n'))}">Stil ${stil.filter((p) => p.ok).length}/${stil.length}</span>` : '';
  const nb = pr.nachgebessert.length ? `<span class="pz nbx" title="${esc('Nachgebessert:\n' + pr.nachgebessert.map((g) => `• ${name(g.id)}: ${g.was}`).join('\n'))}">nachgebessert</span>` : '';
  return `<p class="bw-pruef">${pf.map(z).join('')}${st}${nb}</p>`;
}
function ergebnisHtml() {
  if (V.status === 'busy') return `<div class="bw-busy" style="min-height:160px"><div class="ballrun"><i></i></div><span id="var-msg">${esc(V.msg)}</span></div>`;
  if (V.status === 'err') return `<div class="row"><span class="note why">${esc(V.msg)}</span><button type="button" class="ghost sm" data-v="bauen">Nochmal</button></div>`;
  if (V.status !== 'ok') return '';
  const n = V.doc, cs = coachingSicht(n, loesungById);
  return `<div class="var-res"><div class="var-vs">
      <div><div class="lbl">Ausgangsform</div>${bild(V.d)}<p class="note">${esc(V.d.title)}</p></div>
      <div><div class="lbl">Variante</div>${bild(n)}<h3 style="margin:6px 0 0">${esc(n.title)}</h3></div></div>
    ${n.grundidee && n.grundidee.aenderung ? `<p class="bw-aend">→ ${esc(n.grundidee.aenderung)}</p>` : ''}
    ${pruefZeile(n)}
    ${n.status === 'nacharbeit' ? `<p class="note why">Nacharbeit: ${esc((n.nacharbeit || []).join(', '))}</p>` : ''}
    ${cs.haupt.length ? `<div class="grp"><div class="lbl">Coachingpunkte</div><ul class="bw-coach bw-wahl">${cs.haupt.map((x) => `<li><b>${esc(x.l.name)}</b>${x.warum ? ` <span class="warum">${esc(x.warum)}</span>` : ''}</li>`).join('')}</ul></div>` : ''}
    <details class="bw-more"><summary>Organisation und Ablauf</summary><div class="md">${mdHtml(n.description)}</div></details>
    <div class="row">${V.savedId ? '<span class="note">Gespeichert als Entwurf.</span>' : '<button type="button" class="go narrow" data-v="speichern">Als Entwurf speichern</button><button type="button" class="ghost" data-v="bauen">Neu vorschlagen</button>'}</div></div>`;
}
function paint() {
  if (!V) return;
  const { d, lage, a } = V, e = el();
  const ok = aenderungGueltig(lage, a), busy = V.status === 'busy';
  e.innerHTML = `<div class="var"><button type="button" class="x var-x" data-v="close" aria-label="Schließen" title="Schließen">×</button>
    <h2>Variieren</h2>
    <p class="note">Aus „${esc(d.title)}“ entsteht eine neue Form. Genau eine Sache ändert sich, der Rest bleibt.</p>
    <p class="note">Jetzt: ${esc(teilName(lage.teil))} · Stufe ${esc(stufeName(lage.stufe))} · Grundsituation ${esc(sitName(lage.lesart.grundsituationen))} · ${esc(raumName(lage.lesart.raum))} · ${lage.feld} + ${lage.tw} TW</p>
    <div class="grp"><div class="lbl">Was ändert sich?</div><div class="row">${ARTEN.map((x) => chip(a.art === x.id, `data-v="art:${x.id}"${busy ? ' disabled' : ''}`, x.name)).join('')}</div></div>
    ${a.art ? `<div class="grp"><div class="lbl">Neu</div>${werteHtml()}</div>` : ''}
    ${ok ? `<p class="var-diff">${esc(aenderungText(lage, a).satz)}</p>` : ''}
    ${V.status === 'wahl' || V.status === 'err' ? `<div class="row"><button type="button" class="go narrow" data-v="bauen" ${ok ? '' : 'disabled'}>Variante bauen</button></div>` : ''}
    ${ergebnisHtml()}</div>`;
  const fs = e.querySelector('#var-fs');
  if (fs) mountFeldschema(fs, a.wert || { spuren: lage.lesart.raum.spuren, drittel: lage.lesart.raum.drittel }, (v) => { V.a.wert = { spuren: v.spuren, drittel: v.drittel }; V.status = 'wahl'; V.doc = null; paintKopf(); });
}
/** Nach Klick im Feldschema nur Hinweis + Knopf neu, damit das Schema nicht neu aufgebaut wird. */
function paintKopf() {
  const e = el(), ok = aenderungGueltig(V.lage, V.a);
  let diff = e.querySelector('.var-diff');
  if (ok) { if (!diff) { diff = document.createElement('p'); diff.className = 'var-diff'; e.querySelector('#var-fs').closest('.grp').after(diff); } diff.textContent = aenderungText(V.lage, V.a).satz; }
  else if (diff) diff.remove();
  const b = e.querySelector('[data-v="bauen"].go'); if (b) b.disabled = !ok;
  const res = e.querySelector('.var-res'); if (res) res.remove();
}
const setMsg = (m) => { V.msg = m; const x = dlg && dlg.querySelector('#var-msg'); if (x) x.textContent = m; };

async function bauen() {
  const v = V; if (!v || !aenderungGueltig(v.lage, v.a)) return;
  v.status = 'busy'; v.doc = null; v.savedId = null; v.pruefFehler = false; v.msg = 'Lese das Gerüst der Ausgangsform …'; paint();
  const neu = wendeAn(v.lage, v.a);
  try {
    const vb = vorbilderFuer({ teil: neu.teil, lesart: neu.lesart, stufe: neu.stufe }, 1).filter((x) => x.id !== v.d.id);
    const raw = await ask(variationPrompt({ d: v.d, lage: v.lage, neu, a: v.a, kb: kbText(neu), regeln: regelnText(), stil: stilText(), vorbilder: vorbilderText(vb) }), null);
    if (V !== v) return;
    const idee = normalizeGrundidee(raw, { stufen: [neu.stufe], lesart: neu.lesart, teil: neu.teil, regeln: RULES.map((r) => r.id) });
    const spec = idee.stufen[0];
    const text = `Variante der Form „${v.d.title}“ (${aenderungText(v.lage, v.a).satz}). Ausgangsform: ${String(v.d.description || '').slice(0, 1500)}`;
    const ctx = { stufe: neu.stufe, teil: neu.teil, feld: neu.feld, tw: neu.tw, lesart: neu.lesart, text, idee, regelText: spec.regel ? regelTitel(spec.regel) : '', stil: stilText(), vorbilder: '' };
    setMsg('Formuliere die Variante …');
    const rahmen = rahmenText(v.lage.besetzung, v.lage.umfang, v.a);
    const mitRahmen = (pr) => pr.replace(/\n(Deutsch, knapp|Antworte NUR)/, '\n' + rahmen + '\n\n$1');
    const inhalt0 = await ask(mitRahmen(stufePrompt(ctx)), null, (t) => setMsg(`Formuliere die Variante … ${Math.min(99, Math.round(t.length / 30))} %`));
    if (V !== v) return;
    const inhalt = kuerzen(inhalt0, v.lage.umfang);
    setMsg('Zeichne …');
    const zeichnung = await ask(mitRahmen(zeichnenPrompt({ stufe: neu.stufe, feld: neu.feld, tw: neu.tw, lesart: neu.lesart, inhalt })), null, (t) => setMsg(`Zeichne … ${Math.min(99, Math.round(t.length / 25))} %`));
    if (V !== v) return;
    const baue = (inh, zg) => {
      const r = zusammenfuehren(inh, zg, spec, neu.lesart);
      if (inh.regel && RULES.some((x) => x.id === inh.regel)) r.regelvorschlaege = [{ id: inh.regel, wo: 'in Ablauf/Regeln eingebaut' }];
      const { doc, errors } = buildVorschlag(r, { ...ctx, text: (v.d.szene && v.d.szene.text) || '', regeln: RULES.map((x) => x.id), shotIds: neu.shots });
      if (errors.length) throw new Error(errors.join('; '));
      doc.diagram = neutraleKappen(doc.diagram, v.lage.besetzung.neutral);
      doc.grundidee = { satz: idee.satz, aenderung: spec.aenderung || '' };
      doc.ausgangsform = verweis(v.d, v.lage, v.a);
      return doc;
    };
    v.doc = baue(inhalt, zeichnung); v.idee = idee;
    // Prüfschritt (W36/W34/W37) wie beim Bauen: App prüft selbst, KI prüft, einmal nachbessern
    setMsg('Prüfe …');
    const favs = RULES.filter((r) => r.fav && !r.archived);
    const appP = (doc) => appPruefung(doc, { feld: neu.feld, tw: neu.tw, lesart: neu.lesart, teil: neu.teil, alle: [doc], favRegeln: favs.map((r) => r.id), leitlinien: true }).concat(rahmenPruefung(doc, v.lage.besetzung));
    let kiP = [];
    try {
      const rp = await ask(pruefPrompt({ docs: [v.doc], idee, lesart: neu.lesart, teil: neu.teil, stil: stilProfil(), favRegelnText: favs.slice(0, 12).map((r) => `${r.id} | ${r.title}`).join('; '), leitlinien: true }));
      kiP = normalizePruefung(rp, { stufen: [neu.stufe], teil: neu.teil, stil: stilProfil(), leitlinien: true }).get(neu.stufe) || [];
    } catch (e) { v.pruefFehler = true; }
    if (V !== v) return;
    const vorher = [...appP(v.doc), ...kiP], maengel = vorher.filter((p) => !p.ok);
    if (!maengel.length) abschluss(v.doc, vorher);
    else {
      setMsg('Bessere nach …');
      try {
        const regelText = maengel.some((p) => p.id === 'regel') ? favs.slice(0, 8).map((r) => `${r.id} | ${r.title} – ${String(r.effect || '').slice(0, 90)}`).join('; ') : '';
        const nb = kuerzen(await ask(mitRahmen(nachbesserPrompt({ inhalt, maengel, stufe: neu.stufe, feld: neu.feld, tw: neu.tw, idee, regelText }))), v.lage.umfang);
        const zg = await ask(mitRahmen(zeichnenPrompt({ stufe: neu.stufe, feld: neu.feld, tw: neu.tw, lesart: neu.lesart, inhalt: nb })));
        if (V !== v) return;
        const geaendert = Array.isArray(nb.geaendert) ? nb.geaendert : [];
        v.doc = baue(nb, zg);
        abschluss(v.doc, [...appP(v.doc), ...kiP], geaendert);
        if (!v.doc.pruefung.nachgebessert.length) v.doc.pruefung.nachgebessert = maengel.map((m) => ({ id: m.id, was: 'überarbeitet' }));
      } catch (e) { abschluss(v.doc, vorher); }
    }
    v.status = 'ok';
  } catch (e) { if (V !== v) return; v.status = 'err'; v.msg = errMsg(e); }
  paint();
}
async function speichern() {
  const v = V; if (!v || !v.doc || v.savedId) return;
  const b = dlg.querySelector('[data-v="speichern"]'); if (b) { b.disabled = true; b.textContent = 'Speichere …'; }
  try {
    const [id] = await saveForms([v.doc], { shots: v.lage.shots, durch: 'ki-variieren' });
    v.savedId = id; toast('Variante zur Abnahme in der Bibliothek');
    dlg.close();
    if (v.opts.onSaved) v.opts.onSaved(id);
  } catch (e) { toast('Speichern hat nicht geklappt'); paint(); }
}
function onClick(e) {
  if (!V) return;
  const x = e.target.closest('[data-v]'); if (!x || x.disabled) return;
  const [k, w] = x.dataset.v.split(':');
  if (k === 'close') { dlg.close(); return; }
  if (k === 'art') { if (V.status === 'busy') return; V.a = { art: w, wert: null }; V.status = 'wahl'; V.doc = null; return paint(); }
  if (k === 'wert') { V.a.wert = V.a.art === 'stufe' ? +w : w; V.status = 'wahl'; V.doc = null; return paint(); }
  if (k === 'bauen') return bauen();
  if (k === 'speichern') return speichern();
}
