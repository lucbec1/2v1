// Rückblick je Einheit (Anforderungen v2, Abschnitt 15, Punkt 5). Reine Logik, mit Node testbar.
// Nach einer gelaufenen Einheit bewertest du jede Form mit 👍/👎. 👍 macht einen Entwurf zu „erprobt“, 👎 setzt „Nacharbeit“.

export const grundVon = (unitId) => `rueckblick:${unitId}`;
const TAGES = /^\d{4}-\d{2}-\d{2}$/;
export const heute = (d = new Date()) => { const m = String(d.getMonth() + 1).padStart(2, '0'), t = String(d.getDate()).padStart(2, '0'); return `${d.getFullYear()}-${m}-${t}`; };
export const istGelaufen = (u) => !!(u && u.gelaufenAm);
export const rueckblickOffen = (u) => istGelaufen(u) && !(u.rueckblick && u.rueckblick.done);
export const rueckblickFertig = (u) => istGelaufen(u) && !!(u.rueckblick && u.rueckblick.done);

/** Erfahrung einer Form aus ihrem `feedback`: Zahl 👍/👎 und die jüngsten Einträge (neueste zuerst). */
export function erfahrung(d) {
  const fb = Array.isArray(d && d.feedback) ? d.feedback : [];
  const sortiert = fb.map((f, i) => ({ ...f, i })).sort((a, b) => String(b.datum || '').localeCompare(String(a.datum || '')) || b.i - a.i);
  return { up: fb.filter((f) => f.vote === 'up').length, down: fb.filter((f) => f.vote === 'down').length, letzte: sortiert.slice(0, 5), letzteVote: sortiert[0] ? sortiert[0].vote : null };
}
/** Beitrag der Erfahrung zur Vorsortierung im Wähler: +0,5 je 👍 (höchstens +1,5), −1 wenn die letzte Bewertung 👎 ist. */
export function erfahrungsPunkte(d) { const e = erfahrung(d); return Math.min(1.5, e.up * 0.5) - (e.letzteVote === 'down' ? 1 : 0); }

/** Ändert den Rückblick-Entwurf einer Einheit (ohne Seiteneffekte auf Formen). */
export function setzeBewertung(u, drillId, vote, text) {
  u.rueckblick = u.rueckblick || { done: false, text: '', items: {} };
  u.rueckblick.items = u.rueckblick.items || {};
  if (!vote) delete u.rueckblick.items[drillId];
  else u.rueckblick.items[drillId] = { vote, text: text || '' };
}

/** Berechnet, was beim Abschließen an den Formen geändert wird. Liefert [{ id, patch }], nur für wirklich veränderte Formen. */
export function wendeRueckblickAn(u, drillOf, now = Date.now()) {
  const items = (u.rueckblick && u.rueckblick.items) || {};
  const mein = grundVon(u.id);
  const ids = new Set(Object.keys(items));
  // Formen, die früher aus dieser Einheit bewertet wurden und jetzt keine Bewertung mehr haben, müssen ebenfalls bereinigt werden
  for (const b of u.blocks || []) for (const it of b.items || []) { const d = drillOf(it.drillId); if (d && (d.feedback || []).some((f) => f.unitId === u.id)) ids.add(it.drillId); }
  const out = [];
  for (const id of ids) {
    const d = drillOf(id); if (!d) continue;
    const fb = items[id] && items[id].vote ? items[id] : null;
    const feedback = (d.feedback || []).filter((f) => f.unitId !== u.id);
    if (fb) feedback.push({ unitId: u.id, datum: u.gelaufenAm || '', vote: fb.vote, text: fb.text || '' });
    const hatteGrund = (d.nacharbeit || []).includes(mein);
    let reasons = (d.nacharbeit || []).filter((r) => r !== mein);
    let status = d.status || (d.tried || d.releasedAt ? 'erprobt' : 'entwurf');
    let tried = d.tried, releasedAt = d.releasedAt, nacharbeitText = d.nacharbeitText ?? null;
    if (hatteGrund) { // eigener Grund aus früherem Abschluss: zurücknehmen
      nacharbeitText = null;
      if (status === 'nacharbeit' && reasons.length === 0) status = d.tried || d.releasedAt ? 'erprobt' : 'entwurf';
    }
    if (fb && fb.vote === 'up' && status === 'entwurf') { status = 'erprobt'; tried = true; releasedAt = releasedAt || now; }
    if (fb && fb.vote === 'down') { reasons = [...reasons, mein]; status = 'nacharbeit'; nacharbeitText = fb.text || null; }
    const patch = { feedback, status, nacharbeit: reasons.length ? reasons : null };
    if (tried !== d.tried) patch.tried = tried;
    if (releasedAt !== d.releasedAt) patch.releasedAt = releasedAt;
    if (nacharbeitText !== (d.nacharbeitText ?? null)) patch.nacharbeitText = nacharbeitText;
    const gleich = JSON.stringify(patch.feedback) === JSON.stringify(d.feedback || []) && patch.status === (d.status || (d.tried || d.releasedAt ? 'erprobt' : 'entwurf')) && JSON.stringify(patch.nacharbeit) === JSON.stringify(d.nacharbeit && d.nacharbeit.length ? d.nacharbeit : null) && !('tried' in patch) && !('releasedAt' in patch) && !('nacharbeitText' in patch) && d.status != null;
    if (gleich) continue;
    patch.updatedAt = now; out.push({ id, patch });
  }
  return out;
}

export function validiereRueckblick(u) {
  const errors = [];
  if (u.gelaufenAm != null && !TAGES.test(u.gelaufenAm)) errors.push('gelaufenAm ungültig');
  const rb = u.rueckblick;
  if (rb != null) {
    if (typeof rb !== 'object') errors.push('rueckblick kein Objekt');
    else for (const [id, v] of Object.entries(rb.items || {})) if (!['up', 'down'].includes(v && v.vote)) errors.push(`Bewertung für ${id} ungültig`);
    if (rb && rb.done && !u.gelaufenAm) errors.push('Rückblick abgeschlossen, aber nicht gelaufen');
  }
  return errors;
}
