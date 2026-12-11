// Eine Wissensquelle für den Reiter „Wissen“ und für alle Tooltips (Anforderungen v2, Abschnitt 9).
// Nur vorhandene Texte: aus der App, aus „Lösungen je Grundsituation“ und aus den gespiegelten Wissensnotizen. Nichts erfunden.
import { LOESUNGEN, ALLE_LOESUNGEN } from '../data/loesungen.js';
import { STAGES, DEF, TEILE, LOADS, METH, ELEM, SIT_NAMEN } from './konst.js';
import { norm } from './kb-auswahl.js';
import { TF_GOALS } from './formdaten.js';

export const GRUNDSITUATIONEN = [
  { id: 'seitlich', name: 'Seitlich', idea: 'Mitspieler seitlich neben dem Gegner, Ballführender offen mit Blick zum Tor. Aus Distanz anspielen oder andribbeln, binden, Zwickmühle.' },
  { id: 'davor', name: 'Davor', idea: 'Mitspieler vor dem Gegner, Rücken zu ihm. Zuspiel dosiert; die Zwickmühle entsteht erst über Ablage oder Rückpass und die Nähe des Passgebers.' },
  { id: 'dahinter', name: 'Dahinter', idea: 'Gegner zwischen frontalem Ballführenden und Mitspieler im Passfenster dahinter. Zwei Ebenen, nur ohne Abseits.' },
  { id: 'frontal', name: 'Frontal', idea: 'Ballführender und Mitspieler nebeneinander auf einer Linie, frontal auf den Verteidiger zu. Lösung: dribbeln oder mit Abstand diagonal passen.' },
];
const BEZUG = { direkt: 'Kern der Form ist ein 2v1.', indirekt: 'Überzahl entsteht, ist aber nicht der Fokus.', keiner: 'Kein 2v1-Bezug: die Form wird nicht in die 2v1-Methodik gedeutet.' };
const EBENEN = { 1: 'Eine Ebene: ein einzelnes 2v1.', 2: 'Zwei Ebenen: nach dem Überspielen sofort nachstarten, 2v1-Ketten statt einzelner 2v1.' };
const METHODIK = { '2v1': '2v1 (Peters/Schumacher): Überzahl über Grundsituationen und methodische Reihe.', spielausschnitt: 'Spielausschnitt: Szene aus dem Spiel mit den betroffenen Spielergruppen.', rondo: 'Rondo / Beziehungsspiel: Ballbesitz, Verbindungen, viele Kontakte.', differentiell: 'Differenzielles Lernen: Variation statt Wiederholung.' };
const ELEMENTE = { 'Spiel gegen Pressing': 'Eigenes Drittel, Aufbau gegen hohes Anlaufen.', 'Spiel durch das Zentrum': 'Mittleres Drittel, zentrale Spuren.', 'Spiel in der Halbspur': 'Halbspur zwischen Mittelfeld und letztem Drittel.', 'Spiel über außen': 'Flügelspur, Mittelfeld bis letztes Drittel.', Seitenverlagerung: 'Ganze Breite im mittleren Drittel.', Strafraumverhalten: 'Letztes Drittel, Strafraum.', 'Tore erzielen': 'Letztes Drittel vor dem Tor.', Konter: 'Vom mittleren ins letzte Drittel.' };
const STATUS = { entwurf: 'Entwurf: noch nicht in einer Einheit erprobt.', erprobt: 'Erprobt: in einer Einheit gelaufen und gut befunden.', nacharbeit: 'Nacharbeit: etwas ist offen oder soll nochmal angesehen werden.' };
// Raumsystematik (Anforderungen v2, Abschnitt 5 und 11; Maße wie im Lesart-Prompt der App)
const SPUREN = {
  'fluegel-l': 'Flügel links: außen, 0–13,8 m von der Seitenlinie.', 'halbraum-l': 'Halbraum links: 13,8–24,8 m von der Seitenlinie.', zentrum: 'Zentrum: 24,8–43,2 m von der Seitenlinie.',
  'halbraum-r': 'Halbraum rechts: 13,8–24,8 m von der Seitenlinie.', 'fluegel-r': 'Flügel rechts: außen, 0–13,8 m von der Seitenlinie.',
};
const DRITTEL = { tor: 'Torerzielungsdrittel: das Drittel vor dem angegriffenen Tor (oben, Angriffsrichtung nach oben).', uebergang: 'Übergangsdrittel: das mittlere Drittel.', aufbau: 'Aufbaudrittel: das eigene Drittel (unten).' };
const SPUR_ALLG = 'Fünf vertikale Spuren: Flügel · Halbraum · Zentrum · Halbraum · Flügel. Die Spurgrenzen verlaufen in der Verlängerung der Strafraum- und Torraumlinien (in der Zeichnung gestrichelt).';
const DRITTEL_ALLG = 'Drei horizontale Drittel: Aufbaudrittel · Übergangsdrittel · Torerzielungsdrittel. Die Grenzen liegen bei 35 und 70 m vom angegriffenen Tor.';
const RUECKBLICK = { rueckblick: 'Rückblick: nach einer gelaufenen Einheit jede Form mit 👍 oder 👎 bewerten, dazu ein Satz.', gelaufen: 'Gelaufen: die Einheit wurde trainiert. Erst dann gibt es einen Rückblick.', up: '👍: hat funktioniert. Macht einen Entwurf zu erprobt.', down: '👎: hat nicht funktioniert. Setzt die Form auf Nacharbeit, dein Satz ist der Grund.' };
const PHASEN_NAMEN = ['Ballbesitz', 'Gegen den Ball', 'Umschalten nach Ballgewinn', 'Umschalten nach Ballverlust', 'Standard'];
const REIHE = 'Methodische Reihe: dieselbe Szene auf verschiedenen Stufen der Peters-Reihe, vom Leichten zum Schweren.';

/** Notizen, die als 2v1-Begriff im Reiter stehen (Titel wie in `knowledge`). Auswahl lässt sich hier ändern. */
export const BEGRIFF_NOTIZEN = [
  '2v1 lebt von der doppelten Drohung', '2vs1 – Wenn-Dann-Regel', '2vs1 – Taburäume halten die Dynamik', '2vs1 – Gassenregel', '2vs1 – Der Anhänger – 2v1 auflösen',
  '2vs1 – Überzahl in einer Ebene herstellen', '2vs1 – Überzahl in zwei Ebenen herstellen', '2vs1 – Logik des Spiels', '2vs1 – Interessen von Verteidigern und Angreifern', '2vs1 – Die acht Spielelemente',
];

const kurz = (t, n = 240) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const cut = s.slice(0, n); const p = cut.lastIndexOf('. '); return (p > 80 ? cut.slice(0, p + 1) : cut.replace(/\s+\S*$/, '') + ' …'); };
let KNOW = [];
export const setKnowledge = (l) => { KNOW = Array.isArray(l) ? l : []; };
const noteBy = (title) => KNOW.find((k) => k.title === title) || null;

/** Tooltip-Text zu einem Schlüssel wie 'load:hoch'. Leerer Text, wenn es keinen gibt (dann steht der Schlüssel in `luecken()`). */
export function tip(key) {
  const [k, v] = String(key).split(':');
  switch (k) {
    case 'teil': return (TEILE.find((t) => t.id === v) || {}).tip || '';
    case 'load': return (LOADS.find((l) => l.id === v) || {}).tip || '';
    case 'meth': return METHODIK[v] || '';
    case 'status': return STATUS[v] || '';
    case 'bezug': return BEZUG[v] || '';
    case 'ebenen': return EBENEN[v] || '';
    case 'sit': return (GRUNDSITUATIONEN.find((s) => s.id === v) || {}).idea || '';
    case 'stufe': { const s = STAGES[v - 1]; return s ? `${s.name}: ${s.idea}` : ''; }
    case 'def': { const d = DEF[v - 1]; return d ? `Verteidiger ${d.name}: ${d.idea}` : ''; }
    case 'spur': return v ? SPUREN[v] || '' : SPUR_ALLG;
    case 'drittel': return v ? DRITTEL[v] || '' : DRITTEL_ALLG;
    case 'element': return ELEMENTE[v] ? `${v}: ${ELEMENTE[v]}` : '';
    case 'zeile': return { teil: 'Teil der Einheit', load: 'Belastung', meth: 'Methodik', players: 'Spielerzahl', status: 'Status' }[v] || '';
    case 'phase': return PHASEN_NAMEN.includes(v) ? v : '';
    case 'spieler': return v === 'feld' ? 'Feldspieler' : v === 'tw' ? 'Torhüter' : '';
    case 'wozu': return (TF_GOALS.find((g) => g.id === v) || {}).tip || '';
    case 'reihe': return REIHE;
    case 'rueckblick': return RUECKBLICK.rueckblick;
    case 'gelaufen': return RUECKBLICK.gelaufen;
    case 'vote': return RUECKBLICK[v] || '';
    case 'loesung': { const l = ALLE_LOESUNGEN.find((x) => x.id === v); return l ? `${l.text}${l.seite ? ' · ' + l.seite : ''}` : ''; }
    default: return '';
  }
}

/** Alle Schlüssel, die die App benutzt. */
export function alleSchluessel() {
  return [
    ...TEILE.map((t) => 'teil:' + t.id), ...LOADS.map((l) => 'load:' + l.id), ...METH.map((m) => 'meth:' + m.id), ...Object.keys(STATUS).map((s) => 'status:' + s),
    ...Object.keys(BEZUG).map((b) => 'bezug:' + b), 'ebenen:1', 'ebenen:2', ...Object.keys(SIT_NAMEN).map((s) => 'sit:' + s), ...STAGES.map((s) => 'stufe:' + s.n), ...DEF.map((d) => 'def:' + d.n),
    'spur', ...Object.keys(SPUREN).map((s) => 'spur:' + s), 'drittel', ...Object.keys(DRITTEL).map((d) => 'drittel:' + d), ...ELEM.map((e) => 'element:' + e),
    ...TF_GOALS.map((g) => 'wozu:' + g.id), 'reihe', 'rueckblick', 'gelaufen', ...['teil', 'load', 'meth', 'players', 'status'].map((z) => 'zeile:' + z), 'spieler:feld', 'spieler:tw', ...PHASEN_NAMEN.map((p) => 'phase:' + p), 'vote:up', 'vote:down', ...ALLE_LOESUNGEN.map((l) => 'loesung:' + l.id),
  ];
}
export const luecken = () => alleSchluessel().filter((k) => !tip(k));

/** Alles für den Reiter. */
export function wissen() {
  const sits = GRUNDSITUATIONEN.map((s) => ({ ...s, seite: LOESUNGEN[s.id]?.seite || null, loesungen: LOESUNGEN[s.id]?.loesungen || [] }));
  const allgemein = LOESUNGEN.allgemein?.loesungen || [];
  const begriffe = [
    ...['direkt', 'indirekt', 'keiner'].map((b) => ({ key: 'bezug:' + b, titel: b === 'keiner' ? 'Kein 2v1-Bezug' : `2v1-Bezug ${b}`, text: BEZUG[b], quelle: 'App' })),
    { key: 'ebenen:1', titel: '1 Ebene', text: EBENEN[1], quelle: 'App' }, { key: 'ebenen:2', titel: '2 Ebenen', text: EBENEN[2], quelle: 'App' },
    { key: 'reihe', titel: 'Methodische Reihe', text: REIHE, quelle: 'Anforderungen v2' },
    ...BEGRIFF_NOTIZEN.map((t) => noteBy(t)).filter(Boolean).map((n) => ({ key: 'note:' + n.title, titel: n.title.replace(/^2vs1 – /, ''), text: kurz(n.idea), note: n.note || n.title, quelle: n.source || 'Vault' })),
  ];
  const reihe = { stufen: STAGES, def: DEF };
  const app = [
    { gruppe: 'Belastung', items: LOADS.map((l) => ({ key: 'load:' + l.id, titel: l.name, text: l.tip })) },
    { gruppe: 'Teil der Einheit', items: TEILE.map((t) => ({ key: 'teil:' + t.id, titel: t.name, text: t.tip })) },
    { gruppe: 'Methodik', items: METH.map((m) => ({ key: 'meth:' + m.id, titel: m.name, text: METHODIK[m.id] })) },
    { gruppe: 'Status', items: Object.keys(STATUS).map((s) => ({ key: 'status:' + s, titel: s === 'erprobt' ? 'erprobt' : s[0].toUpperCase() + s.slice(1), text: STATUS[s] })) },
    { gruppe: 'Raum', items: [{ key: 'spur', titel: 'Spuren', text: SPUR_ALLG }, { key: 'drittel', titel: 'Drittel', text: DRITTEL_ALLG }, ...Object.keys(DRITTEL).map((d) => ({ key: 'drittel:' + d, titel: DRITTEL[d].split(':')[0], text: DRITTEL[d] }))] },
    { gruppe: 'Rückblick', items: [{ key: 'rueckblick', titel: 'Rückblick', text: RUECKBLICK.rueckblick }, { key: 'gelaufen', titel: 'Gelaufen', text: RUECKBLICK.gelaufen }, { key: 'vote:up', titel: '👍', text: RUECKBLICK.up }, { key: 'vote:down', titel: '👎', text: RUECKBLICK.down }] },
    { gruppe: 'Spielelemente', items: ELEM.map((e) => ({ key: 'element:' + e, titel: e, text: ELEMENTE[e] })) },
    { gruppe: 'Wozu (Ziele)', items: TF_GOALS.map((g) => ({ key: 'wozu:' + g.id, titel: g.label, text: g.tip })) },
  ];
  const vault = KNOW.map((k) => ({ titel: k.title, text: k.idea || '', kategorie: k.kategorie || '', quelle: k.source || '', note: k.note || null }));
  return { sits, allgemein, begriffe, reihe, app, vault };
}

/** Suche über alle Bereiche. Gibt flache Treffer zurück. */
export function suche(q) {
  const ts = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!ts.length) return null;
  const w = wissen(), out = [];
  const add = (bereich, titel, text, extra = {}) => { const h = `${titel} ${text}`.toLowerCase(); if (ts.every((t) => h.includes(t))) out.push({ bereich, titel, text, ...extra }); };
  for (const s of w.sits) { add('Grundsituationen', s.name, s.idea, { key: 'sit:' + s.id }); for (const l of s.loesungen) add('Grundsituationen', `${s.name}: ${l.name}`, l.text, { seite: l.seite, key: 'loesung:' + l.id }); }
  for (const l of w.allgemein) add('Grundsituationen', `Für alle: ${l.name}`, l.text, { seite: l.seite, key: 'loesung:' + l.id });
  for (const b of w.begriffe) add('2v1-Begriffe', b.titel, b.text, { note: b.note, key: b.key });
  for (const s of w.reihe.stufen) add('Peters-Reihe', `Stufe ${s.n}: ${s.name}`, s.idea, { key: 'reihe' });
  for (const d of w.reihe.def) add('Peters-Reihe', `Verteidiger ${d.name}`, d.idea, { key: 'reihe' });
  for (const v of w.vault) add('Aus deinem Vault', v.titel, `${v.text} ${v.kategorie} ${v.quelle}`, { note: v.note, key: 'note:' + v.titel });
  return out;
}
/** Obsidian-Link zu einer Notiz. `note` darf einen Unterordner enthalten („Ordner/Titel“); ohne Schrägstrich gilt 20_Notizen/. */
export const obsidianLink = (note) => 'obsidian://open?vault=' + encodeURIComponent('Lucas Notizen') + '&file=' + encodeURIComponent(String(note).includes('/') ? note : '20_Notizen/' + note);
/** Quelle einer Form → Obsidian-Suche nach dem Quellentext. Web-Adressen haben ihren eigenen Link, dort null. */
export const quellenLink = (source) => (!source || /^https?:\/\//.test(source) ? null : 'obsidian://search?vault=' + encodeURIComponent('Lucas Notizen') + '&query=' + encodeURIComponent(source));

const kern = (t) => norm(String(t).replace(/^2vs1\s*[–-]\s*/, '').replace(/\s*\((seitlich|davor|dahinter|frontal)\)\s*$/, ''));
const sitVon = (t) => (/\((seitlich|davor|dahinter|frontal)\)\s*$/.exec(t) || [])[1] || null;
const noteDoc = (title) => KNOW.find((k) => k.title === title) || null;
/** Notiz zu einem Schlüssel: Lösung → eigene Notiz, sonst die der Grundsituation; Grundsituation → ihre Notiz; Anhänger → seine Notiz.
 *  Gibt den Wert von `note` zurück oder null (z. B. für „frontal“ gibt es keine Notiz, dann kein Link, kein Raten). */
export function notizFuer(key) {
  const [k, v] = String(key).split(':');
  if (k === 'sit') { const n = noteDoc(`2vs1 – Grundsituation ${v}`); return n ? n.note || n.title : null; }
  if (k !== 'loesung') return null;
  const l = ALLE_LOESUNGEN.find((x) => x.id === v); if (!l) return null;
  if (l.sit === 'allgemein') { const n = noteDoc('2vs1 – Der Anhänger – 2v1 auflösen'); return n ? n.note || n.title : null; }
  const eigene = KNOW.find((n) => sitVon(n.title) === l.sit && kern(n.title) === norm(l.name));
  if (eigene) return eigene.note || eigene.title;
  return notizFuer('sit:' + l.sit);
}
