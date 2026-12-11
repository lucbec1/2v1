// Schnellsuche (10.12.2026): Freitext wie „gering, mindestens 10 Spieler, differenziell“ wird lokal in Filter übersetzt.
// Keine KI, nur feste Muster. Was kein Kriterium ist, bleibt als Text-Suche übrig.
import { bandOf } from './konst.js';

const TEIL_N = { warmup: 'Warm-up', hinfuehrung: 'Hinführung', main: 'Hauptteil', cooldown: 'Abschluss' };
const METH_N = { '2v1': '2v1', spielausschnitt: 'Spielausschnitt', rondo: 'Rondo', differentiell: 'Differenziell' };
const SIT_N = { seitlich: 'Seitlich', davor: 'Davor', dahinter: 'Dahinter', frontal: 'Frontal' };
const STATUS_N = { entwurf: 'Entwurf', erprobt: 'erprobt', nacharbeit: 'Nacharbeit' };
const BAND_N = { le10: 'bis 10', le15: '11–15', le20: '16–20', gt20: 'über 20' };
const SP = '(?:feld)?(?:spieler(?:n|innen|in)?|sp\\.?|leute|personen|kinder|jungs)';
const E = '(?:e|er|es|en|em)?'; // deutsche Endungen

/* [Muster, Schlüssel, Wert] – Wert darf eine Funktion der Treffergruppen sein. Reihenfolge zählt. */
const MUSTER = [
  // Spielerzahl: Bereich, mindestens, höchstens, genau
  [new RegExp(`(?:zwischen\\s+)?(\\d{1,2})\\s*(?:-|–|bis|und)\\s*(\\d{1,2})\\s*${SP}`), 'range', (m) => [+m[1], +m[2]]],
  [/zwischen\s+(\d{1,2})\s+und\s+(\d{1,2})/, 'range', (m) => [+m[1], +m[2]]],
  [new RegExp(`(?:\\b(?:mindestens|mind\\.?|min\\.?|wenigstens|ab)|≥|>=)\\s*(\\d{1,2})\\s*(?:${SP})?`), 'min', (m) => +m[1]],
  [new RegExp(`(?:mehr\\s+als|über|ueber|>)\\s*(\\d{1,2})\\s*(?:${SP})?`), 'min', (m) => +m[1] + 1],
  [new RegExp(`(\\d{1,2})\\s*(?:\\+|oder\\s+mehr)\\s*(?:${SP})?`), 'min', (m) => +m[1]],
  [new RegExp(`(?:\\b(?:höchstens|hoechstens|max\\.?|maximal|bis\\s+zu|bis)|≤|<=)\\s*(\\d{1,2})\\s*(?:${SP})?`), 'max', (m) => +m[1]],
  [new RegExp(`(?:weniger\\s+als|unter|<)\\s*(\\d{1,2})\\s*(?:${SP})?`), 'max', (m) => +m[1] - 1],
  [new RegExp(`(\\d{1,2})\\s*${SP}`), 'players', (m) => bandOf(+m[1])],
  // Methodik (2v1 vor allem anderen, damit „2 gegen 1“ nicht als Spielerzahl gilt)
  [/\b2\s*(?:v|vs\.?|gegen|:|x)\s*1\b/, 'meth', '2v1'],
  [/\bdifferen[tz]i(?:ell|al)\w*|\bdiff\b/, 'meth', 'differentiell'],
  [/\bspielausschnitt\w*/, 'meth', 'spielausschnitt'],
  [/\brondo\w*|\bbeziehungsspiel\w*/, 'meth', 'rondo'],
  // Belastung / Intensität
  [new RegExp(`\\b(?:gering${E}|niedrig${E}|locker${E}|regenerativ${E})\\b`), 'load', 'gering'],
  [new RegExp(`\\b(?:mittel|mittler${E}|moderat${E})\\b`), 'load', 'mittel'],
  [new RegExp(`\\b(?:hoch|hoh${E}|intensiv${E})\\b`), 'load', 'hoch'],
  // Teil der Einheit
  [/\bwarm[\s-]?up\w*|\baufwärm\w*|\baufwaerm\w*|\bwu\b/, 'teil', 'warmup'],
  [/\bhinführung\w*|\bhinfuehrung\w*|\bhf\b/, 'teil', 'hinfuehrung'],
  [/\bhauptteil\w*|\bht\b/, 'teil', 'main'],
  [/\bcool[\s-]?down\w*|\babschlussteil\w*|\bauslaufen\b|\bteil\s+abschluss\b/, 'teil', 'cooldown'],
  // Grundsituation
  [/\bseitlich\w*/, 'sit', 'seitlich'],
  [/\bdavor\b/, 'sit', 'davor'],
  [/\bdahinter\b/, 'sit', 'dahinter'],
  [/\bfrontal\w*/, 'sit', 'frontal'],
  // Favoriten, Status, Stufe
  [/\bfavorit\w*|\bfavs?\b|★|\bgemerkt\w*|\blieblings\w*/, 'fav', 'ja'],
  [/\bentw[uü]rf\w*|\bentwuerf\w*/, 'status', 'entwurf'],
  [/\berprobt\w*|\bbewährt\w*/, 'status', 'erprobt'],
  [/\bnacharbeit\w*/, 'status', 'nacharbeit'],
  [/\bstufe\s*([1-4])\b/, 'stufe', (m) => +m[1]],
];
const FUELL = new Set(('gib geb gebe mir zeig zeige zeigt such suche finde finden alle allen formen form trainingsformen übungen uebungen übung uebung '
  + 'mit für fuer und oder die der das den dem des ein eine einen einer nur von aus bitte welche haben hat sind ist in im auf an als ich brauche will möchte moechte '
  + 'teil methodik methode methodisch intensität intensitaet belastung spieler spielern grundsituation situation status stufe einheit sowie, , ; . ?').split(/\s+/).filter(Boolean));

/** Liest Kriterien aus dem Text. Rückgabe { k: {min,max,players,meth,load,teil,sit,fav,status,stufe}, rest, n }. */
export function parseSuche(q) {
  let s = ' ' + String(q || '').replace(/[,;!?]+/g, ' ') + ' ';
  const k = {}; let n = 0;
  // „AB“ in Großbuchstaben = Teil Abschluss (kleines „ab“ bleibt für „ab 10 Spieler“)
  s = s.replace(/(^|\s)AB(?=\s)/g, (x, a) => { if (!k.teil) { k.teil = 'cooldown'; n++; } return a + ' '; });
  s = s.toLowerCase();
  for (const [re, key, val] of MUSTER) {
    const m = s.match(re); if (!m) continue;
    const v = typeof val === 'function' ? val(m) : val;
    if (key === 'range') { if (k.min == null && k.max == null) { k.min = Math.min(...v); k.max = Math.max(...v); n++; } }
    else if (k[key] == null) { k[key] = v; n++; }
    s = s.replace(m[0], ' ');
  }
  if (k.players && (k.min != null || k.max != null)) { delete k.players; n--; }
  if (!n) return { k, rest: String(q || '').trim().replace(/\s+/g, ' '), n };
  let rest = s.split(/\s+/).filter(Boolean);
  if (n) rest = rest.filter((w) => !FUELL.has(w) && !/^\d{1,2}$/.test(w));
  return { k, rest: rest.join(' '), n };
}

/** Spielerzahl einer Form: genaue Zahl (Feld + TW) oder Spanne aus dem Band. */
const BAND = { le10: [1, 10], le15: [11, 15], le20: [16, 20], gt20: [21, 99] };
export function spielerSpanne(d) {
  const f = d?.spieler?.feld;
  if (typeof f === 'number' && f > 0) { const n = f + (d.spieler.tw || 0); return [n, n]; }
  return BAND[d?.players] || null;
}
/** Prüft min/max gegen eine Form. Formen ohne Spielerangabe fallen bei Spieler-Kriterien heraus. */
export function passtSpieler(d, min, max) {
  if (min == null && max == null) return true;
  const sp = spielerSpanne(d); if (!sp) return false;
  if (min != null && sp[1] < min) return false;
  if (max != null && sp[0] > max) return false;
  return true;
}

/** Lesbare Beschriftung eines Kriteriums (für Chips). */
export function kritLabel(key, v, F = {}) {
  switch (key) {
    case 'q': return `„${v}“`;
    case 'fav': return 'Favoriten';
    case 'abn': return ({ offen: 'Abnahme offen', zeichnung: 'Zeichnung offen', ok: 'abgenommen' })[v] || v;
    case 'teil': return TEIL_N[v] || v;
    case 'load': return `Belastung ${v}`;
    case 'meth': return METH_N[v] || v;
    case 'players': return `${BAND_N[v] || v} Spieler`;
    case 'status': return STATUS_N[v] || v;
    case 'sit': return `Grundsituation ${SIT_N[v] || v}`;
    case 'stufe': return `Stufe ${v}`;
    case 'min': return F.max != null ? `${v}–${F.max} Spieler` : `ab ${v} Spieler`;
    case 'max': return `bis ${v} Spieler`;
    default: return String(v);
  }
}
