// Datenmodell der Form (drills, schema 2). Reines JS ohne DOM: wird von der App, der Migration und den Skills benutzt.
import { LOESUNGEN, loesungById } from '../data/loesungen.js';
import { abnahmeFehler } from './abnahme.js';

export const SCHEMA_VERSION = 2;
export const STATUS = ['entwurf', 'erprobt', 'nacharbeit'];
export const SPUREN = ['fluegel-l', 'halbraum-l', 'zentrum', 'halbraum-r', 'fluegel-r'];
export const DRITTEL = ['aufbau', 'uebergang', 'tor'];
export const SITUATIONEN = ['seitlich', 'davor', 'dahinter', 'frontal'];
export const BEZUG = ['direkt', 'indirekt', 'keiner'];
export const LOADS = ['gering', 'mittel', 'hoch'];
export const PARTS = ['warmup', 'hinfuehrung', 'main', 'cooldown']; // Warm-up, Hinführung, Hauptteil, Abschluss
export const METHODS = ['2v1', 'spielausschnitt', 'rondo', 'differentiell'];
export const NACHARBEIT_GRUENDE = {
  'raum-fehlt': 'Raum (Spuren + Drittel) fehlt',
  'spuren-fehlen': 'Spuren fehlen, Drittel sind übernommen',
  'grundsituation-unklar': 'Grundsituation nicht eindeutig erkannt',
  'bezug2v1-unklar': 'Bezug zur 2v1-Methodik nicht eindeutig',
};

const isSubset = (arr, all) => Array.isArray(arr) && arr.every((x) => all.includes(x));

/** Prüft eine Form. Gibt { errors, gruende } zurück: errors = Struktur kaputt, gruende = fachlich offen (→ Nacharbeit). */
export function validateForm(d) {
  const errors = [];
  const gruende = [];
  if (!d || typeof d !== 'object') return { errors: ['kein Objekt'], gruende };
  if (!d.title) errors.push('title fehlt');
  if (d.schema !== SCHEMA_VERSION) errors.push('schema ≠ 2');
  if (!STATUS.includes(d.status)) errors.push('status ungültig');
  if (d.part && !PARTS.includes(d.part)) errors.push('part ungültig');
  if (d.load && !LOADS.includes(d.load)) errors.push('load ungültig');
  if (d.bezug2v1 != null && !BEZUG.includes(d.bezug2v1)) errors.push('bezug2v1 ungültig');
  // Pflicht (Anforderungen v2, Abschnitt 5/16, präzisiert 29.11.): Raum und Grundsituation nur für Formen,
  // die aus einem Screenshot entstanden sind (szene) und ausdrücklich 2v1 sind. Altformen und alle anderen: freiwillig.
  const pflicht = (d.szene?.shots || []).length > 0 && d.bezug2v1 === 'direkt';

  const r = d.raum;
  if (r == null) { if (pflicht) gruende.push('raum-fehlt'); }
  else {
    if (!['feld', 'keiner'].includes(r.bezug)) errors.push('raum.bezug ungültig');
    if (r.bezug === 'feld') {
      if (r.drittel != null && !(isSubset(r.drittel, DRITTEL) && r.drittel.length)) errors.push('raum.drittel ungültig');
      if (r.spuren != null && !(isSubset(r.spuren, SPUREN) && r.spuren.length)) errors.push('raum.spuren ungültig');
      if (pflicht && r.drittel == null) gruende.push('raum-fehlt');
      if (pflicht && r.spuren == null) gruende.push('spuren-fehlen');
    }
  }

  if (!Array.isArray(d.grundsituationen)) errors.push('grundsituationen kein Array');
  else {
    for (const g of d.grundsituationen) {
      if (!SITUATIONEN.includes(g.sit)) errors.push(`grundsituation ${g.sit}?`);
      if (![1, 2].includes(g.ebenen)) errors.push('ebenen ∉ {1,2}');
    }
    if (pflicht && !d.grundsituationen.length) gruende.push('grundsituation-unklar');
  }
  for (const c of d.coaching || []) if (!loesungById(c.id)) errors.push(`Lösung ${c.id} unbekannt`);
  if (d.stufe != null && !(d.stufe >= 1 && d.stufe <= 4)) errors.push('stufe ∉ 1..4');
  if (d.def != null && !(d.def >= 1 && d.def <= 4)) errors.push('def ∉ 1..4');
  errors.push(...abnahmeFehler(d.abnahme));

  const unique = [...new Set(gruende)];
  if (d.status !== 'nacharbeit' && unique.length) errors.push(`Gründe offen (${unique.join(', ')}), aber status ≠ nacharbeit`);
  return { errors, gruende: unique };
}

/** Coachingpunkte für die Anzeige (W29). Neue Formen markieren 2–3 Lösungen mit gewaehlt + warum:
 *  haupt = gewählte (mit warum), rest = übrige Lösungen (aufklappbar). Ohne Auswahl (alte Formen): haupt = alle, rest = []. */
export function coachingSicht(d, lookup = loesungById) {
  const alle = (d?.coaching || []).map((c) => ({ l: lookup(c.id), warum: c.warum || '', gewaehlt: !!c.gewaehlt })).filter((x) => x.l);
  if (!alle.some((x) => x.gewaehlt)) return { haupt: alle, rest: [], auswahl: false };
  return { haupt: alle.filter((x) => x.gewaehlt), rest: alle.filter((x) => !x.gewaehlt), auswahl: true };
}

export { LOESUNGEN };
