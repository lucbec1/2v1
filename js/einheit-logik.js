// Reine Logik der Einheiten (ohne DOM, mit Node testbar): Modell, Minuten, Sortierung im Wähler.
import { bandOf } from './konst.js';
import { erfahrungsPunkte, validiereRueckblick } from './rueckblick.js';

export const BLOCKS = [
  { id: 'warmup', name: 'Warm-up', part: 'warmup' },
  { id: 'hinfuehrung', name: 'Hinführung', part: 'hinfuehrung' },
  { id: 'main', name: 'Hauptteil', part: 'main' },
  { id: 'abschluss', name: 'Abschluss', part: 'cooldown' },
];
export const LOAD_FUER_BLOCK = ['mittel', 'mittel', 'hoch', 'gering'];

export function newUnit(now = Date.now()) {
  return { schema: 2, id: 'einheit-' + now.toString(36), titel: '', spieler: 14, tw: 2, dauer: 90, wozu: 'entscheidungen', notiz: '', gelaufenAm: null, rueckblick: null, blocks: BLOCKS.map((b) => ({ id: b.id, items: [] })), createdAt: now, updatedAt: now };
}
/** Minuten aller Formen; Formen, die es nicht mehr gibt, zählen nicht (drillOf liefert dann nichts). */
export const unitMin = (u, drillOf) => (u.blocks || []).flatMap((b) => b.items || []).filter((i) => !drillOf || drillOf(i.drillId)).reduce((s, i) => s + (+i.min || 0), 0);
export const blockMin = (b, drillOf) => (b.items || []).filter((i) => !drillOf || drillOf(i.drillId)).reduce((s, i) => s + (+i.min || 0), 0);
export const unitCount = (u) => (u.blocks || []).flatMap((b) => b.items || []).length;

/** Formen in Block bi einfügen: Restzeit gleichmäßig, auf 5 gerundet, mindestens 5, höchstens 25. Schon vorhandene Formen werden nicht doppelt aufgenommen. */
export function addToBlock(u, ids, bi, drillOf) {
  const blk = u.blocks[bi];
  const neu = ids.filter((id) => !(u.blocks || []).some((b) => b.items.some((i) => i.drillId === id)));
  const per = Math.max(5, Math.round(((u.dauer || 90) - unitMin(u, drillOf)) / Math.max(1, neu.length) / 5) * 5);
  for (const id of neu) blk.items.push({ drillId: id, min: Math.min(per, 25) });
  return neu.length;
}
export function moveItem(u, bi, ii, d) {
  const a = u.blocks[bi].items, j = ii + d;
  if (j < 0 || j >= a.length) return false;
  [a[ii], a[j]] = [a[j], a[ii]]; return true;
}

/** Punkte für die Vorsortierung im Wähler: passender Teil, Wozu, Belastung zum Block, Spielerzahl, erprobt. */
export function pickScore(d, u, bi, { loadOf = (x) => ({ id: x.load }), statusOf = (x) => x.status } = {}) {
  let s = 0;
  const b = BLOCKS[bi];
  if (d.part === b.part) s += 3;
  if ((d.goals || []).includes(u.wozu)) s += 3;
  const l = loadOf(d); if (l && l.id === LOAD_FUER_BLOCK[bi]) s += 2;
  if (d.players === bandOf((u.spieler || 0) + (u.tw || 0))) s += 1;
  if (statusOf(d) === 'erprobt') s += 1;
  s += erfahrungsPunkte(d);
  return s;
}

export function validateUnit(u) {
  const errors = [];
  if (!u || typeof u !== 'object') return ['kein Objekt'];
  if (u.schema !== 2) errors.push('schema ≠ 2');
  if (!Array.isArray(u.blocks) || u.blocks.length !== 4) errors.push('genau vier Blöcke nötig');
  else u.blocks.forEach((b, i) => { if (b.id !== BLOCKS[i].id) errors.push(`Block ${i} ist ${b.id}, erwartet ${BLOCKS[i].id}`); (b.items || []).forEach((it) => { if (!it.drillId) errors.push('Eintrag ohne drillId'); if (!(+it.min >= 0 && +it.min <= 120)) errors.push('Minuten außerhalb 0–120'); }); });
  if (!(u.spieler >= 0) || !(u.tw >= 0)) errors.push('Spielerzahl ungültig');
  if (!(u.dauer > 0 && u.dauer <= 300)) errors.push('Dauer ungültig');
  for (const k of ['typ', 'datum', 'md', 'sceneIds', 'pruefung', 'review']) if (k in u) errors.push(`altes Feld ${k}`);
  errors.push(...validiereRueckblick(u));
  return errors;
}
