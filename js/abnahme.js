// Abnahme durch Luca (11.12.): Was die KI erstellt hat, gilt erst nach Lucas Freigabe als fertig.
// Reines JS ohne DOM: wird von der App und vom Tag-Skill benutzt.
//
// Feld an drills: abnahme = { stand: 'offen' | 'ok', durch, zeichnung, at, freigegebenAm? }
//   durch:     wer die Form erstellt hat (DURCH unten)
//   zeichnung: 'ki'    = von der KI gezeichnet, ungeprüft
//              'offen' = aus der Quelle nicht sicher ableitbar oder von Luca als falsch markiert → Luca zeichnet
//              'luca'  = von Luca gezeichnet bzw. korrigiert
//              null    = keine Zeichnung nötig/vorhanden
// Formen ohne Feld abnahme: von Luca selbst gebaut (herkunft 'selbst') = abgenommen, alle anderen (Altbestand,
// großteils aus Quellen von der KI erstellt und gezeichnet) = offen.

export const DURCH = {
  'ki-bauen': 'App: Bauen mit KI',
  'ki-szene': 'App: Szene nachzeichnen (Text von der KI)',
  'ki-variieren': 'App: Variieren mit KI',
  tag: 'Tag-Skill: aus einer Quelle',
  alt: 'Altbestand, vor der Abnahme angelegt',
};

export const abnahmeOf = (d) => {
  if (d?.abnahme?.stand === 'ok' || d?.abnahme?.stand === 'offen') return d.abnahme.stand;
  return d?.herkunft === 'selbst' ? 'ok' : 'offen';
};
export const durchOf = (d) => d?.abnahme?.durch || (d?.herkunft === 'selbst' ? 'selbst' : 'alt');
export const zeichnungOffen = (d) => d?.abnahme?.zeichnung === 'offen';

/** Neue Abnahme für eine automatisch erstellte Form. Zeichnung gilt als offen, wenn die Prüfung „Zeichnung passt“ nicht bestanden hat. */
export function neueAbnahme(doc, durch) {
  const items = doc?.diagram?.items || [];
  const zp = (doc?.pruefung?.punkte || []).find((p) => p.id === 'zeichnung');
  const zeichnung = !items.length ? (doc?.imageId ? null : 'offen') : zp && !zp.ok ? 'offen' : 'ki';
  return { stand: 'offen', durch: DURCH[durch] ? durch : 'alt', zeichnung, at: Date.now() };
}

/** Patch: Luca gibt frei. Eine offene Zeichnung verhindert die Freigabe (vorher zeichnen oder als passend markieren). */
export function freigabePatch(d) {
  const a = d?.abnahme || { durch: durchOf(d), zeichnung: (d?.diagram?.items || []).length ? 'ki' : null };
  return { abnahme: { ...a, stand: 'ok', freigegebenAm: Date.now() } };
}
export const zuruecknehmenPatch = (d) => ({ abnahme: { durch: durchOf(d), zeichnung: (d?.diagram?.items || []).length ? 'ki' : null, ...(d?.abnahme || {}), stand: 'offen', freigegebenAm: null } });
export const zeichnungPatch = (d, zeichnung) => ({ abnahme: { stand: abnahmeOf(d), durch: durchOf(d), ...(d?.abnahme || {}), zeichnung } });

/** Strukturprüfung für validateForm. */
export function abnahmeFehler(a) {
  if (a == null) return [];
  const e = [];
  if (!['offen', 'ok'].includes(a.stand)) e.push('abnahme.stand ungültig');
  if (a.zeichnung != null && !['ki', 'offen', 'luca'].includes(a.zeichnung)) e.push('abnahme.zeichnung ungültig');
  return e;
}
