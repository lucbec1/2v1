// Piktogramm-Katalog (Anforderungen v2, Abschnitt 17): alle kleinen Grafiken an einer Stelle.
// Der Name steht nur im Tooltip. Stil wie der Rest der App: 24er-Raster, Strich 2, currentColor; Angreifer Rosé, Verteidiger Schiefer.
import { diagramSVG } from './pitchdraw.js';

const svg = (inner, size = 20, extra = '') => `<svg class="pk" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${inner}</svg>`;

/* ---------- Grundsituationen: 2 Angreifer (o), 1 Verteidiger (d), Pfeil ---------- */
// Koordinaten im 24er-Raster, Angriffsrichtung nach oben.
export const SIT_SKIZZE = {
  seitlich: { o: [[6, 19], [19, 11]], d: [[13, 11]], pfeil: [6, 17, 11, 12.5] },
  davor: { o: [[12, 20], [12, 12]], d: [[12, 6]], pfeil: [12, 17.5, 12, 14.5] },
  dahinter: { o: [[8, 20], [17, 5]], d: [[12, 12]], pfeil: [8, 17.5, 15.5, 7] },
  frontal: { o: [[7, 19], [17, 19]], d: [[12, 9]], pfeil: [7, 16.5, 10.2, 11.5] },
};
const f = (n) => Math.round(n * 100) / 100;
/** Kleines Piktogramm (ohne Feldlinien). */
export function sitPikto(sit, size = 28) {
  const s = SIT_SKIZZE[sit]; if (!s) return '';
  const [x1, y1, x2, y2] = s.pfeil, L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, bx = x2 - ux * 2.4, by = y2 - uy * 2.4;
  return `<svg class="pk pk-sit" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">`
    + `<line x1="${x1}" y1="${y1}" x2="${f(bx)}" y2="${f(by)}" stroke="var(--acc-ink)" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2.6 2"/>`
    + `<path d="M${x2} ${y2}L${f(bx - uy * 1.6)} ${f(by + ux * 1.6)}L${f(bx + uy * 1.6)} ${f(by - ux * 1.6)}Z" fill="var(--acc-ink)"/>`
    + s.d.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="var(--def)" stroke="var(--ink)" stroke-width="1"/>`).join('')
    + s.o.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="var(--off)" stroke="var(--ink)" stroke-width="1"/>`).join('')
    + '</svg>';
}
/** Große Skizze auf dem neutralen Feld (diagramSVG), dieselbe Vorlage wie das Piktogramm. */
export function sitSkizze(sit) {
  const s = SIT_SKIZZE[sit]; if (!s) return '';
  const X = (x) => f(6 + (x / 24) * 88), Y = (y) => f(6 + (y / 24) * 68);
  const items = [
    { t: 'line', x1: X(s.pfeil[0]), y1: Y(s.pfeil[1]), x2: X(s.pfeil[2]), y2: Y(s.pfeil[3]), c: 'pink', d: true, a: true },
    ...s.d.map(([x, y], i) => ({ t: 'p', x: X(x), y: Y(y), c: 'white', s: 3, n: 1 + i })),
    ...s.o.map(([x, y], i) => ({ t: 'p', x: X(x), y: Y(y), c: 'pink', s: 3, n: 1 + i })),
  ];
  return diagramSVG({ v: 2, field: 'neutral', numbers: false, seq: 3, items }, 'dg-view');
}
/** 1 Ebene = eine Verteidigerlinie, 2 Ebenen = zwei. */
export function ebenenPikto(n, size = 28) {
  const linien = n === 2 ? [8, 16] : [12];
  return `<svg class="pk pk-sit" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">`
    + linien.map((y) => `<line x1="3" y1="${y}" x2="21" y2="${y}" stroke="var(--def)" stroke-width="3" stroke-linecap="round"/>`).join('')
    + `<line x1="12" y1="22" x2="12" y2="4" stroke="var(--acc-ink)" stroke-width="1.6" stroke-dasharray="2.6 2"/><path d="M12 2L9.4 6.4h5.2z" fill="var(--acc-ink)"/></svg>`;
}

/* ---------- Phase, Spielelement, Methodik, Spieler, Kategorien ---------- */
export const PHASE_ICON = {
  Ballbesitz: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5l3.2 2.3-1.2 3.8h-4l-1.2-3.8z"/>',
  'Gegen den Ball': '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/>',
  'Umschalten nach Ballgewinn': '<path d="M6 18L18 6"/><path d="M9 6h9v9"/>',
  'Umschalten nach Ballverlust': '<path d="M18 6L6 18"/><path d="M6 9v9h9"/>',
  Standard: '<path d="M6 21V4"/><path d="M6 4l11 4-11 4"/>',
};
export const ELEMENT_ICON = {
  'Spiel gegen Pressing': '<circle cx="12" cy="12" r="2"/><path d="M12 3v4M12 21v-4M3 12h4M21 12h-4"/>',
  'Spiel durch das Zentrum': '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M12 17V8M9 11l3-3 3 3"/>',
  'Spiel in der Halbspur': '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 3v18M15 3v18" stroke-dasharray="2 2"/><path d="M6.5 17V9M4.7 11l1.8-2 1.8 2"/>',
  'Spiel über außen': '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 3v18" stroke-dasharray="2 2"/><path d="M6.5 17V9M4.7 11l1.8-2 1.8 2"/>',
  Seitenverlagerung: '<path d="M4 12h16M7 9l-3 3 3 3M17 9l3 3-3 3"/>',
  Strafraumverhalten: '<path d="M4 4h16v10H4z"/><path d="M8.5 4v4h7V4"/><circle cx="12" cy="18" r="1.6" fill="currentColor"/>',
  'Tore erzielen': '<path d="M3 20V7h18v13"/><path d="M3 20h18"/><circle cx="12" cy="14" r="2.5" fill="currentColor"/>',
  Konter: '<path d="M13 3L5 13h6l-1 8 8-10h-6z"/>',
};
export const METH_ICON = {
  '2v1': '<circle cx="7" cy="8" r="2.6" fill="currentColor" stroke="none"/><circle cx="7" cy="16" r="2.6" fill="currentColor" stroke="none"/><circle cx="17" cy="12" r="2.6"/><path d="M10 9l4 2M10 15l4-2"/>',
  spielausschnitt: '<path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>',
  rondo: '<circle cx="12" cy="12" r="7.5" stroke-dasharray="1 4.2"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/>',
  differentiell: '<path d="M3 12c2-6 4-6 6 0s4 6 6 0 4-6 6 0"/>',
};
export const KAT_ICON = {
  Methodik: '<path d="M4 20h16M7 20v-9M12 20V4M17 20v-6"/>',
  Prinzip: '<path d="M12 3l8 9-8 9-8-9z"/>',
  Spielidee: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3z"/>',
  Regel: '<path d="M5 7h14M5 12h14M5 17h9"/>',
  Analyse: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.2-4.2"/>',
  Coaching: '<path d="M4 5h16v11H9l-5 4z"/>',
};
export const SPIELER_ICON = {
  feld: '<circle cx="12" cy="8" r="3.2"/><path d="M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/>',
  tw: '<path d="M8 21v-6l-2.4-3.2 1.6-1.2 2 2.2V5.6a1.3 1.3 0 0 1 2.6 0V10h.6V4.6a1.3 1.3 0 0 1 2.6 0V10h.6V5.6a1.3 1.3 0 0 1 2.6 0V13l.9-1.5 1.5 1L19 19v2z"/>',
};
export const EXTRA_ICON = {
  stift: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  kopie: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  loeschen: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  gelaufen: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  zurueck: '<path d="M9 5l-6 6 6 6"/><path d="M3 11h12a5 5 0 0 1 0 10h-3"/>',
  obsidian: '<path d="M12 3l6 4 2 8-5 6-6-1-4-5 2-8z"/><path d="M9 8l3 11M12 3l-3 5 6 7"/>',
  mensch: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.8.3 5 2.6 5 5.8"/>',
};
export const icon = (pfade, size = 20) => svg(pfade, size);
export const phaseIcon = (p, s = 20) => svg(PHASE_ICON[p] || '', s);
export const elementIcon = (e, s = 20) => svg(ELEMENT_ICON[e] || '', s);
export const methIcon = (m, s = 20) => svg(METH_ICON[m] || '', s);
export const katIcon = (k, s = 18) => svg(KAT_ICON[k] || '<circle cx="12" cy="12" r="3"/>', s);
export const spielerIcon = (art, s = 20) => svg(SPIELER_ICON[art] || '', s);
export const extraIcon = (n, s = 20) => svg(EXTRA_ICON[n] || '', s);

/** Treppe mit 4 Stufen; die aktive (und die darunter, wenn `bis`) in Rosé. n = 1..4. */
export function treppe(aktiv, { breit = 40, hoch = 24, bis = false } = {}) {
  const bar = (i) => { const h = 5 + i * 5, on = bis ? i + 1 <= aktiv : i + 1 === aktiv; return `<rect x="${i * 10 + 1}" y="${hoch - 4 - h}" width="8" height="${h}" rx="1.6" style="fill:${on ? 'var(--acc)' : 'var(--line-strong)'}"/>`; };
  return `<svg class="pk pk-treppe" width="${breit}" height="${hoch}" viewBox="0 0 40 ${hoch}" aria-hidden="true">${[0, 1, 2, 3].map(bar).join('')}</svg>`;
}

/* W46 (Sprint 6): ein Zeichen je Teil der Einheit, überall gleich (Bauen, Bibliothek, Einheiten): getönte Kürzel-Kachel aus Design D. */
export const TEIL_KUERZEL = { warmup: ['WU', 'Warm-up'], hinfuehrung: ['HF', 'Hinführung'], main: ['HT', 'Hauptteil'], cooldown: ['AB', 'Abschluss'] };
export const teilKachel = (id, cls = '') => { const t = TEIL_KUERZEL[id]; return t ? `<span class="phk ph-${id}${cls ? ' ' + cls : ''}" title="${t[1]}" aria-label="${t[1]}">${t[0]}</span>` : ''; };
