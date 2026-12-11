import { icon } from './icons.js';

// Übungsgrafik zeichnen. Gespeichert wird drills/<id>.diagram:
// { v: 1, field: 'free'|'third'|'twothirds'|'full', numbers: bool, seq: n,
//   items: [ {t:'p', x, y, c, s, n} | {t:'cone', x, y, c} | {t:'dummy', x, y}
//          | {t:'goal'|'mini', x, y, r} | {t:'line', x1, y1, x2, y2, c, d} ] }
// Koordinaten im festen Rahmen 125 × 100 (gleiches Seitenverhältnis 5:4 wie die Kacheln).
// Farben: c = 'pink' | 'white' | 'amber'. Spielergröße s = 1 | 2 | 3 (3 = Torhüter, eigene Farbe). Linie d = true → gestrichelt.
// Sprint 2 (W26): {t:'ball', x, y} = Ball, zeigt den Start der Aktion; Linie k = Ablaufnummer (1, 2, 3 …).

export const DG_W = 125, DG_H = 100;
const PAD = 6;

// ---------- Raster (Schema v2, Anforderungen v2 Abschnitt 11) ----------
// Hochformat, Tor oben, echtes Großfeld (68 × 105 m). Gespeichert wird in Rahmeneinheiten (1 m = U), der Ausschnitt
// ergibt sich aus den gezeigten Dritteln: { v: 2, field: 'raster', drittel: ['tor'|'uebergang'|'aufbau', …], … }.
// field: 'neutral' = Spielfeld ohne Raumbezug (Rondo, Regeneration), ohne Spuren.
export const W2 = 100;
export const U = (W2 - 2 * PAD) / 68;
const DR_RANGE = { tor: [0, 35], uebergang: [35, 70], aufbau: [70, 105] };
export const DRITTEL_IDS = ['tor', 'uebergang', 'aufbau']; // von oben nach unten
/** Zusammenhängend machen: Lücken zwischen dem obersten und untersten gewählten Drittel werden gefüllt. */
export function normDrittel(ds) {
  const idx = (ds || []).map((d) => DRITTEL_IDS.indexOf(d)).filter((i) => i >= 0);
  if (!idx.length) return ['uebergang'];
  const lo = Math.min(...idx), hi = Math.max(...idx);
  return DRITTEL_IDS.slice(lo, hi + 1);
}
/** Sichtfenster (viewBox) einer Zeichnung. */
export function frameOf(dg) {
  if (dg?.v === 2 && dg.field === 'neutral') return { x: 0, y: 0, w: W2, h: 80 };
  if (dg?.v === 2) {
    const ds = normDrittel(dg.drittel);
    const lo = Math.min(...ds.map((d) => DR_RANGE[d][0])), hi = Math.max(...ds.map((d) => DR_RANGE[d][1]));
    return { x: 0, y: lo * U, w: W2, h: (hi - lo) * U + 2 * PAD };
  }
  return { x: 0, y: 0, w: DG_W, h: DG_H };
}
/** Grenzen eines Elements in Rahmeneinheiten. */
function itemBox(it, dg) {
  if (it.t === 'line') return [Math.min(it.x1, it.x2), Math.min(it.y1, it.y2), Math.max(it.x1, it.x2), Math.max(it.y1, it.y2)];
  if (it.t === 'zone') { const x2 = it.x + (it.w || 0), y2 = it.y + (it.h || 0); return [Math.min(it.x, x2), Math.min(it.y, y2), Math.max(it.x, x2), Math.max(it.y, y2)]; }
  if (it.t === 'goal' || it.t === 'small' || it.t === 'mini') { const { w, d } = goalSize(it.t, dg.field); const e = Math.max(w / 2, d); return [it.x - e, it.y - e, it.x + e, it.y + e]; }
  const r = it.t === 'p' ? P_R[it.s || 2] : it.t === 'ball' ? BALL_R : 3;
  return [it.x - r, it.y - r, it.x + r, it.y + r];
}
const ZOOM_RAND = 3.5 * U, ZOOM_MIN_H = 25 * U, ZOOM_MIN_W = 40 * U;
/** Ansichtsfenster (W27): Ausschnitt = alle Elemente plus Rand. breit=true: immer volle Breite (alle 5 Spuren).
 *  Sonst auch seitlich auf die Aktion (mind. 40 m breit), Seitenverhältnis zwischen 3:4 und 3:2.
 *  Der Editor nutzt weiter frameOf, damit man überall im Drittel zeichnen kann. */
export function viewFrameOf(dg, { breit = VIEW_BREIT } = {}) {
  const fr = frameOf(dg);
  if (dg?.v === 2 && dg.field === 'neutral' && (dg.items || []).length) {
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (const it of dg.items) { const q = itemBox(it, dg); a = Math.min(a, q[0]); c = Math.min(c, q[1]); b = Math.max(b, q[2]); d = Math.max(d, q[3]); }
    if (!Number.isFinite(a)) return fr;
    const g = (lo, hi, min, L, H) => { lo -= 4; hi += 4; if (hi - lo < min) { const m = (lo + hi) / 2; lo = m - min / 2; hi = m + min / 2; } if (lo < L) { hi += L - lo; lo = L; } if (hi > H) { lo -= hi - H; hi = H; } return [Math.max(L, lo), Math.min(H, hi)]; };
    let [x0, x1] = g(a, b, 64, 0, fr.w), [y0, y1] = g(c, d, 52, 0, fr.h);
    [x0, x1] = g(x0 + 4, x1 - 4, (y1 - y0) * 0.75, 0, fr.w); [y0, y1] = g(y0 + 4, y1 - 4, (x1 - x0) / 1.6, 0, fr.h);
    if (x1 - x0 >= fr.w - 0.5 && y1 - y0 >= fr.h - 0.5) return fr;
    return { x: f1(x0), y: f1(y0), w: f1(x1 - x0), h: f1(y1 - y0), zoom: true };
  }
  if (dg?.v !== 2 || dg.field !== 'raster' || !(dg.items || []).length) return fr;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const it of dg.items) { const b = itemBox(it, dg); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
  if (!Number.isFinite(y0)) return fr;
  const LX = 0, HX = W2, LY = 0, HY = 2 * PAD + 105 * U;
  const grow = (lo, hi, min, L, H) => { if (hi - lo < min) { const m = (lo + hi) / 2; lo = m - min / 2; hi = m + min / 2; } if (lo < L) { hi += L - lo; lo = L; } if (hi > H) { lo -= hi - H; hi = H; } return [Math.max(L, lo), Math.min(H, hi)]; };
  x0 -= ZOOM_RAND; x1 += ZOOM_RAND; y0 -= ZOOM_RAND; y1 += ZOOM_RAND;
  if (breit) { x0 = LX; x1 = HX; }
  [y0, y1] = grow(y0, y1, ZOOM_MIN_H, LY, HY);
  if (!breit && x1 - x0 > 0.85 * W2) return viewFrameOf(dg, { breit: true }); // Aktion über fast die ganze Breite: wie A
  if (!breit) {
    [x0, x1] = grow(x0, x1, ZOOM_MIN_W, LX, HX);
    [x0, x1] = grow(x0, x1, (y1 - y0) * 0.75, LX, HX);
    [y0, y1] = grow(y0, y1, (x1 - x0) / 1.5, LY, HY);
  }
  if (x1 - x0 >= fr.w - 0.5 && y1 - y0 >= fr.h - 0.5) return fr;
  return { x: f1(x0), y: f1(y0), w: f1(x1 - x0), h: f1(y1 - y0), zoom: true };
}
export let VIEW_BREIT = true; // Luca 8.12.: immer alle 5 Spuren zeigen (nur oben/unten zoomen)
export const setViewBreit = (v) => { VIEW_BREIT = !!v; };
/** Mini-Feld (W27): ganzes Großfeld klein in der freiesten Ecke, sichtbarer Ausschnitt rosé umrandet. */
function miniField(dg, vf) {
  if (!vf.zoom || dg.field !== 'raster') return '';
  const mh = Math.min(vf.h * 0.26, vf.w * 0.26 * 105 / 68, 18), mw = mh * 68 / 105, k = mw / 68, m = 1.6;
  const corners = [[vf.x + m, vf.y + m], [vf.x + vf.w - mw - m, vf.y + m], [vf.x + m, vf.y + vf.h - mh - m], [vf.x + vf.w - mw - m, vf.y + vf.h - mh - m]];
  const hits = (cx, cy) => (dg.items || []).filter((it) => { const b = itemBox(it, dg); return b[2] > cx - 1 && b[0] < cx + mw + 1 && b[3] > cy - 1 && b[1] < cy + mh + 1; }).length;
  const [cx, cy] = corners.map((c) => [c, hits(...c)]).sort((a, b) => a[1] - b[1])[0][0];
  const X = (mm) => f1(cx + mm * k), Y = (mm) => f1(cy + mm * k);
  const vy0 = Math.max(0, (vf.y - PAD) / U), vy1 = Math.min(105, (vf.y + vf.h - PAD) / U);
  const vx0 = Math.max(0, (vf.x - PAD) / U), vx1 = Math.min(68, (vf.x + vf.w - PAD) / U);
  return `<g class="dg-mini" pointer-events="none"><rect x="${f1(cx - .6)}" y="${f1(cy - .6)}" width="${f1(mw + 1.2)}" height="${f1(mh + 1.2)}" rx="1" fill="${LIGHT}" stroke="${MARK}" stroke-width="${f1(.25 * LW)}"/>`
    + `<rect x="${X(0)}" y="${Y(0)}" width="${f1(mw)}" height="${f1(mh)}" fill="none" stroke="${MARK_STRONG}" stroke-width="${f1(.22 * LW)}"/>`
    + `<path d="M${X(0)} ${Y(52.5)}H${X(68)}M${X(13.84)} ${Y(0)}V${Y(16.5)}H${X(54.16)}V${Y(0)}M${X(13.84)} ${Y(105)}V${Y(88.5)}H${X(54.16)}V${Y(105)}" fill="none" stroke="${MARK_STRONG}" stroke-width="${f1(.18 * LW)}"/>`
    + `<rect x="${X(vx0)}" y="${Y(vy0)}" width="${f1((vx1 - vx0) * k)}" height="${f1((vy1 - vy0) * k)}" fill="${INK}" fill-opacity=".18" stroke="${INK}" stroke-width="${f1(.4 * LW)}"/></g>`;
}
const vb = (f) => `${f.x} ${f1(f.y)} ${f.w} ${f1(f.h)}`;
const clampTo = (f, p) => ({ x: Math.max(f.x, Math.min(f.x + f.w, p.x)), y: Math.max(f.y, Math.min(f.y + f.h, p.y)) });
// Werkstatt-Palette (11/2026): keine vollen Farben, Rose-Akzent aus Tracko.
const BG = '#ECE7E4';
const INK = '#2F2A2D';
const MARK = '#7F7672'; // Sprint 2 (W28): Linien kräftiger, auch im PDF lesbar
const MARK_STRONG = '#5E5652';
const LIGHT = '#F7F3F1';
// pink = OFF (Angriff/Ballbesitz, Tracko-Rose), white = DEF (Schiefer), amber = N (Salbei). Namen bleiben fürs Schema.
export const DG_COLORS = { pink: '#D98FA8', white: '#5F6B7A', amber: '#9DB5A0' };
export const DG_ROLES = { pink: 'OFF – Angriff', white: 'DEF – Verteidigung', amber: 'N – Neutral' };
const DG_LINES = { pink: '#A6496F', white: '#4E5966', amber: '#5F7F66' };
const LABEL = { pink: INK, white: LIGHT, amber: INK };
const POLE = '#B89A62';
export const TW_COLOR = '#D6A848'; // Torhüter (W26): eigene Farbe, unabhängig vom Team
const TW_LABEL = INK;
const P_R = [0, 1.7, 2.4, 3.2];
const BALL_R = 1.35;
/** Radius eines Spielers in Rahmeneinheiten (wie gezeichnet). */
export const playerR = (it, field) => P_R[it.s || 2] * (field === 'lanes' ? 0.72 : 1) * (it.s === 3 ? 0.78 : 1);
export { BALL_R };

export const DG_FIELDS = [
  { id: 'free', label: 'Freies Feld' },
  { id: 'third', label: '1/3 Feld' },
  { id: 'twothirds', label: '2/3 Feld' },
  { id: 'full', label: 'Ganzes Feld' },
  { id: 'lanes', label: 'Ganzes Feld mit Spuren und Dritteln' },
];

/** Feld in Metern (Breite 68, Tor oben) → Maßstab s (Rahmeneinheiten pro Meter) und Versatz. */
function fieldGeo(field) {
  if (field === 'raster') return { L: 105, s: U, ox: PAD, oy: PAD };
  if (field === 'neutral') return { neutral: true, s: U };
  if (field === 'free') return { free: true, s: 2.6 };
  if (field === 'blank') return { blank: true, s: 2.6 };
  const L = field === 'full' || field === 'lanes' ? 105 : field === 'twothirds' ? 70 : 35;
  const s = Math.min((DG_W - 2 * PAD) / 68, (DG_H - 2 * PAD) / L);
  return { L, s, ox: (DG_W - 68 * s) / 2, oy: (DG_H - L * s) / 2 };
}

const f1 = (v) => Math.round(v * 100) / 100;

let LW = 1; // Linienstärke-Faktor: beim Zoom bleiben Feldlinien optisch gleich dick
function markings(field) {
  const g = fieldGeo(field);
  const sw = 0.55 * LW;
  if (g.blank) return '';
  if (g.neutral) return `<rect x="${PAD}" y="${PAD}" width="${W2 - 2 * PAD}" height="68" rx="3" fill="none" stroke="${MARK}" stroke-width="${sw}"/>`;
  if (g.free) return `<rect x="${PAD}" y="${PAD}" width="${DG_W - 2 * PAD}" height="${DG_H - 2 * PAD}" fill="none" stroke="${MARK}" stroke-width="${sw}"/>`;
  const { L, s, ox, oy } = g;
  const X = (m) => f1(ox + m * s), Y = (m) => f1(oy + m * s), S = (m) => f1(m * s);
  const parts = [];
  // Außenlinien: Seitenlinien bis zum Schnitt, Torlinie oben, beim ganzen Feld auch unten
  parts.push(`M${X(0)} ${Y(L)}V${Y(0)}H${X(68)}V${Y(L)}`);
  if (L >= 105) parts.push(`M${X(0)} ${Y(105)}H${X(68)}`);
  const box = (flip) => {
    const y = (m) => (flip ? Y(105 - m) : Y(m));
    const pa = `M${X(13.84)} ${y(0)}V${y(16.5)}H${X(54.16)}V${y(0)}`;
    const ga = `M${X(24.84)} ${y(0)}V${y(5.5)}H${X(43.16)}V${y(0)}`;
    const arc = `M${X(34 - 7.312)} ${y(16.5)}A${S(9.15)} ${S(9.15)} 0 0 ${flip ? 1 : 0} ${X(34 + 7.312)} ${y(16.5)}`;
    const corners = flip
      ? `M${X(0)} ${y(1)}A${S(1)} ${S(1)} 0 0 1 ${X(1)} ${y(0)}M${X(67)} ${y(0)}A${S(1)} ${S(1)} 0 0 1 ${X(68)} ${y(1)}`
      : `M${X(1)} ${y(0)}A${S(1)} ${S(1)} 0 0 1 ${X(0)} ${y(1)}M${X(68)} ${y(1)}A${S(1)} ${S(1)} 0 0 1 ${X(67)} ${y(0)}`;
    return [pa, ga, arc, corners].join('');
  };
  parts.push(box(false));
  let dots = `<circle cx="${X(34)}" cy="${Y(11)}" r="${f1(sw * 1.3)}" fill="${MARK}"/>`;
  if (L > 52.5) {
    parts.push(`M${X(0)} ${Y(52.5)}H${X(68)}`);
    parts.push(`M${X(34 - 9.15)} ${Y(52.5)}A${S(9.15)} ${S(9.15)} 0 1 0 ${X(34 + 9.15)} ${Y(52.5)}A${S(9.15)} ${S(9.15)} 0 1 0 ${X(34 - 9.15)} ${Y(52.5)}`);
    dots += `<circle cx="${X(34)}" cy="${Y(52.5)}" r="${f1(sw * 1.3)}" fill="${MARK}"/>`;
  }
  if (L >= 105) {
    parts.push(box(true));
    dots += `<circle cx="${X(34)}" cy="${Y(94)}" r="${f1(sw * 1.3)}" fill="${MARK}"/>`;
  }
  let extra = '';
  if (field === 'lanes' || field === 'raster') {
    // Fünf Spuren (Flügel, Halbspur, Zentrum) gestrichelt, Drittel als durchgehende Linien
    const lanes = [13.84, 24.84, 43.16, 54.16].map((x) => `M${X(x)} ${Y(0)}V${Y(105)}`).join('');
    extra = `<path d="${lanes}" fill="none" stroke="${MARK}" stroke-width="${f1(sw * 0.85)}" stroke-dasharray="1.4 1"/>`
      + `<path d="M${X(0)} ${Y(35)}H${X(68)}M${X(0)} ${Y(70)}H${X(68)}" fill="none" stroke="${MARK_STRONG}" stroke-width="${f1(sw * 1.2)}"/>`;
  }
  return `<path d="${parts.join('')}" fill="none" stroke="${MARK}" stroke-width="${sw}" stroke-linecap="round"/>${dots}${extra}`;
}

function goalSize(t, field) {
  const { s } = fieldGeo(field);
  if (t === 'goal') return { w: Math.max(6, 7.32 * s), d: Math.max(1.8, 2 * s) };
  if (t === 'small') return { w: Math.max(4.5, 5 * s), d: Math.max(1.4, 1.5 * s) };
  return { w: Math.max(3, 1.8 * s), d: Math.max(1, 0.9 * s) };
}

const col = (c) => DG_COLORS[c] || DG_COLORS.white;

function arrowHead(x1, y1, x2, y2, color) {
  const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
  const h = 2.1, w = 1.05, bx = x2 - ux * h, by = y2 - uy * h;
  return `<path d="M${f1(x2)} ${f1(y2)}L${f1(bx - uy * w)} ${f1(by + ux * w)}L${f1(bx + uy * w)} ${f1(by - ux * w)}Z" fill="${color}" stroke="${color}" stroke-width=".2" stroke-linejoin="round"/>`;
}

/** Ablaufnummer (W26) an der Linie, oberste Ebene. Sitzt an der Stelle entlang der Linie, die am weitesten von Spielern weg ist. */
function seqBadge(it, items, dg) {
  const c = DG_LINES[it.c] || DG_LINES.white;
  const L = Math.hypot(it.x2 - it.x1, it.y2 - it.y1) || 1, nx = -(it.y2 - it.y1) / L, ny = (it.x2 - it.x1) / L;
  const r = 1.45, off = r + 0.45;
  const blockers = items.filter((o) => o !== it && (o.t === 'p' || o.t === 'ball' || o.t === 'goal'));
  let best = null;
  for (const t of [0.5, 0.38, 0.62, 0.28, 0.72]) for (const sd of [1, -1]) {
    const cx = it.x1 + (it.x2 - it.x1) * t + nx * off * sd, cy = it.y1 + (it.y2 - it.y1) * t + ny * off * sd;
    const free = Math.min(99, ...blockers.map((o) => { const b = itemBox(o, dg); const rr = (b[2] - b[0]) / 2; return Math.hypot(o.x - cx, o.y - cy) - rr; }));
    const lineFree = Math.min(99, ...items.filter((o) => o !== it && o.t === 'line').flatMap((o) => [0.2, 0.35, 0.5, 0.65, 0.8].map((u) => Math.hypot(o.x1 + (o.x2 - o.x1) * u - cx, o.y1 + (o.y2 - o.y1) * u - cy) - 0.4)));
    const score = Math.min(free, 3) + Math.min(lineFree, 2) * 0.6 - Math.abs(t - 0.5) * 0.5;
    if (!best || score > best.score) best = { cx, cy, score };
  }
  const { cx, cy } = best;
  return `<g pointer-events="none"><circle cx="${f1(cx)}" cy="${f1(cy)}" r="${r}" fill="${LIGHT}" stroke="${c}" stroke-width=".32"/>`
    + `<text x="${f1(cx)}" y="${f1(cy + r * 0.42)}" text-anchor="middle" font-size="${f1(r * 1.25)}" font-weight="800" font-family="Manrope, -apple-system, sans-serif" fill="${c}">${it.k}</text></g>`;
}
// 11.12.: methodische Elemente (Spielfeld, Verteidigerlinie/-zone, Durchbruchlinie) mit kleiner Beschriftung
export const METHOD_ART = { feld: 'Spielfeld', vzone: 'Verteidigerzone', anspiel: 'Anspielzone', tabu: 'Tabuzone', vlinie: 'Verteidigerlinie', dlinie: 'Durchbruch-/Startlinie' };
const ART_LABEL = { vzone: 'V-Zone', vlinie: 'V-Linie', anspiel: 'N-Zone' };
// Eigene Farben für Methodik (Luca 11.12.): klar anders als Pass-/Laufweglinien (Rose, Schiefer, Salbei)
export const METHOD_COLORS = { vlinie: '#2F5FC4', vzone: '#2F5FC4', dlinie: '#C0601F' };
const lab = (x, y, t, c, anchor = 'start') => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" font-size="${f1(2.1 * Math.max(0.7, Math.sqrt(LW)))}" font-weight="700" letter-spacing=".05" font-family="Inter, Manrope, -apple-system, sans-serif" fill="${c}" pointer-events="none">${t}</text>`;
function methodZone(it, at) {
  const x = Math.min(it.x, it.x + (it.w || 0)), y = Math.min(it.y, it.y + (it.h || 0)), w = Math.abs(it.w || 0), h = Math.abs(it.h || 0);
  const geo = `x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"`;
  if (it.art === 'feld') return `<g ${at} class="dg-it"><rect ${geo} fill="${LIGHT}" fill-opacity=".62" stroke="${INK}" stroke-width="${f1(.5 * Math.sqrt(LW))}" stroke-linejoin="round"/></g>`;
  const c = it.art === 'anspiel' ? DG_COLORS.amber : METHOD_COLORS.vzone, lc = it.art === 'anspiel' ? DG_LINES.amber : METHOD_COLORS.vzone;
  return `<g ${at} class="dg-it"><rect ${geo} rx=".6" fill="${c}" fill-opacity="${it.art === 'vzone' ? '.13' : '.2'}" stroke="${lc}" stroke-width=".55" stroke-dasharray="1.6 .9"/>`
    + (it.hatch ? `<rect ${geo} fill="url(#dg-hatch)" pointer-events="none"/>` : '')
    + (w > 8 && h > 3.2 ? lab(x + 0.9, y + 2.4, it.txt || ART_LABEL[it.art] || '', lc) : '') + '</g>';
}
function methodLine(it, at, items = []) {
  const v = it.art === 'vlinie', c = v ? METHOD_COLORS.vlinie : METHOD_COLORS.dlinie;
  const L = Math.hypot(it.x2 - it.x1, it.y2 - it.y1) || 1, nx = -(it.y2 - it.y1) / L, ny = (it.x2 - it.x1) / L, tk = 1.1;
  const tick = (x, y) => `M${f1(x - nx * tk)} ${f1(y - ny * tk)}L${f1(x + nx * tk)} ${f1(y + ny * tk)}`;
  // Beschriftung an dem Ende, an dem keine Spieler stehen (über, sonst unter der Linie)
  const t = it.txt || ART_LABEL[it.art] || '';
  const ps = items.filter((o) => o.t === 'p' || o.t === 'ball' || o.t === 'goal' || o.t === 'mini' || o.t === 'small');
  const lw = t.length * 1.25;
  const kand = [];
  for (const [ax, ay, sgn] of [[Math.min(it.x1, it.x2), it.x1 <= it.x2 ? it.y1 : it.y2, 1], [Math.max(it.x1, it.x2), it.x1 <= it.x2 ? it.y2 : it.y1, -1]]) for (const dy of [-1.3, 3]) {
    const x0 = sgn > 0 ? ax + 0.4 : ax - 0.4 - lw, cx = x0 + lw / 2, cy = ay + dy - 0.7;
    const frei = Math.min(3, ...ps.map((o) => Math.max(Math.abs(o.x - cx) - lw / 2, Math.abs(o.y - cy) - 1) - 2.6));
    kand.push({ x: sgn > 0 ? ax + 0.4 : ax - 0.4, y: ay + dy, anchor: sgn > 0 ? 'start' : 'end', frei: frei - (dy > 0 ? 0.3 : 0) });
  }
  // außerhalb des Feldes neben dem Linienende (bevorzugt, wenn dort Platz bis zum Rand ist)
  if (Math.abs(it.y2 - it.y1) < 0.5) for (const sgn of [1, -1]) {
    const ax = sgn > 0 ? Math.max(it.x1, it.x2) + 1 : Math.min(it.x1, it.x2) - 1, x0 = sgn > 0 ? ax : ax - lw;
    if (x0 < 1 || x0 + lw > 99) continue;
    const cx = x0 + lw / 2, cy = it.y1;
    const frei = Math.min(99, ...ps.map((o) => Math.max(Math.abs(o.x - cx) - lw / 2, Math.abs(o.y - cy) - 1) - 2.6));
    kand.push({ x: ax, y: it.y1 + 0.75, anchor: sgn > 0 ? 'start' : 'end', frei: Math.min(frei, 3) + 0.5 });
  }
  const best = kand.sort((a, b) => b.frei - a.frei)[0];
  return `<g ${at} class="dg-it"><line x1="${f1(it.x1)}" y1="${f1(it.y1)}" x2="${f1(it.x2)}" y2="${f1(it.y2)}" stroke="transparent" stroke-width="3.2"/>`
    + `<line x1="${f1(it.x1)}" y1="${f1(it.y1)}" x2="${f1(it.x2)}" y2="${f1(it.y2)}" stroke="${c}" stroke-width="${f1(1.05 * Math.sqrt(LW))}" stroke-linecap="round"${v ? '' : ' stroke-dasharray="2.4 1.2"'}/>`
    + (v ? `<path d="${tick(it.x1, it.y1)}${tick(it.x2, it.y2)}" stroke="${c}" stroke-width="${f1(.6 * Math.sqrt(LW))}" stroke-linecap="round"/>` : '')
    + (t && L > 8 ? lab(best.x, best.y, t, c, best.anchor) : '') + '</g>';
}
function itemSvg(it, i, dg, num) {
  const at = `data-i="${i}"`;
  switch (it.t) {
    case 'line': {
      if (it.art) return methodLine(it, at, dg.items || []);
      const c = DG_LINES[it.c] || DG_LINES.white;
      const dash = it.d ? ' stroke-dasharray="1.9 1.5"' : '';
      // Linie endet vor der Pfeilspitze, damit die Spitze sauber sitzt
      let x2 = it.x2, y2 = it.y2;
      if (it.a) { const L = Math.hypot(it.x2 - it.x1, it.y2 - it.y1) || 1; x2 = it.x2 - ((it.x2 - it.x1) / L) * 1.6; y2 = it.y2 - ((it.y2 - it.y1) / L) * 1.6; }
      return `<g ${at} class="dg-it"><line x1="${f1(it.x1)}" y1="${f1(it.y1)}" x2="${f1(it.x2)}" y2="${f1(it.y2)}" stroke="transparent" stroke-width="3.2"/>`
        + `<line x1="${f1(it.x1)}" y1="${f1(it.y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${f1(.62 * Math.sqrt(LW))}" stroke-linecap="round"${dash}/>`
        + (it.a ? arrowHead(it.x1, it.y1, it.x2, it.y2, c) : '') + '</g>';
    }
    case 'zone': {
      if (it.art === 'feld' || it.art === 'vzone' || it.art === 'anspiel') return methodZone(it, at);
      const c = DG_COLORS[it.c] || DG_COLORS.white;
      const x = Math.min(it.x, it.x + (it.w || 0)), y = Math.min(it.y, it.y + (it.h || 0));
      const w = Math.abs(it.w || 0), h = Math.abs(it.h || 0);
      const geo = `x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="1.2"`;
      // hatch = Tabuzone schraffiert (Peters-Organisation)
      return `<g ${at} class="dg-it"><rect ${geo} fill="${c}" fill-opacity="${it.hatch ? '.1' : '.2'}" stroke="${DG_LINES[it.c] || DG_LINES.white}" stroke-width=".4" stroke-dasharray="1.4 1"/>`
        + (it.hatch ? `<rect ${geo} fill="url(#dg-hatch)" pointer-events="none"/>` : '') + '</g>';
    }
    case 'goal': case 'small': case 'mini': {
      const { w, d } = goalSize(it.t, dg.field);
      const net = [];
      const n = it.t === 'goal' ? 6 : it.t === 'small' ? 4 : 3;
      for (let k = 1; k < n; k++) net.push(`M${f1(-w / 2 + (k * w) / n)} ${f1(-d)}V0`);
      return `<g ${at} class="dg-it" transform="translate(${f1(it.x)} ${f1(it.y)}) rotate(${it.r || 0})">`
        + `<rect x="${f1(-w / 2)}" y="${f1(-d)}" width="${f1(w)}" height="${f1(d)}" rx=".5" fill="${LIGHT}" stroke="${INK}" stroke-width=".35"/>`
        + `<path d="${net.join('')}" stroke="rgba(47,42,45,.28)" stroke-width=".18"/>`
        + `<line x1="${f1(-w / 2)}" y1="0" x2="${f1(w / 2)}" y2="0" stroke="${INK}" stroke-width=".75" stroke-linecap="round"/></g>`;
    }
    case 'cone':
      return `<path ${at} class="dg-it" d="M${f1(it.x)} ${f1(it.y - 1.45)}L${f1(it.x + 1.3)} ${f1(it.y + 1)}H${f1(it.x - 1.3)}Z" fill="${col(it.c)}" stroke="${INK}" stroke-width=".25" stroke-linejoin="round"/>`;
    case 'pole':
      return `<g ${at} class="dg-it"><ellipse cx="${f1(it.x)}" cy="${f1(it.y + 1.6)}" rx="1.1" ry=".45" fill="rgba(47,42,45,.25)"/>`
        + `<rect x="${f1(it.x - 0.35)}" y="${f1(it.y - 3)}" width=".7" height="4.6" rx=".35" fill="${POLE}" stroke="${INK}" stroke-width=".18"/></g>`;
    case 'dummy': {
      const x = it.x, y = it.y;
      return `<g ${at} class="dg-it" fill="#7C777B" transform="translate(${f1(x)} ${f1(y)}) rotate(${it.r || 0})">`
        + `<circle cx="0" cy="-2.55" r=".9"/>`
        + `<path d="M-1.55 -1.35Q0 -1.9 1.55 -1.35L1.15 .6L.75 3H-.75L-1.15 .6Z"/></g>`;
    }
    case 'p': {
      const tw = it.s === 3;
      const r = P_R[it.s || 2] * (dg.field === 'lanes' ? 0.72 : 1) * (tw ? 0.78 : 1);
      if (it.lab && !num) num = it.lab; // 11.12.: Kennung wie im Text (DEF1 → „1“ im DEF-Kreis)
      const label = num ? `<text x="${f1(it.x)}" y="${f1(it.y + r * 0.4)}" text-anchor="middle" font-size="${f1(r * 1.15)}" font-weight="700" font-family="Manrope, -apple-system, sans-serif" fill="${tw ? TW_LABEL : LABEL[it.c] || INK}">${num}</text>` : '';
      return `<g ${at} class="dg-it"><circle cx="${f1(it.x)}" cy="${f1(it.y)}" r="${f1(r)}" fill="${tw ? TW_COLOR : col(it.c)}" stroke="${INK}" stroke-width=".35"/>${label}</g>`;
    }
    case 'ball': {
      const R = BALL_R, x = it.x, y = it.y;
      // Ball: hell mit dunklem Fünfeck in der Mitte
      const pent = [0, 1, 2, 3, 4].map((k) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5; return `${f1(x + Math.cos(a) * R * 0.42)} ${f1(y + Math.sin(a) * R * 0.42)}`; }).join('L');
      return `<g ${at} class="dg-it"><circle cx="${f1(x)}" cy="${f1(y)}" r="${R}" fill="#FFFDFB" stroke="${INK}" stroke-width=".3"/><path d="M${pent}Z" fill="${INK}"/></g>`;
    }
    default: return '';
  }
}

/** Auswahlrahmen mit Griffen. hr = Trefferradius der Griffe in Rahmeneinheiten (Handy: fingergroß, unsichtbar). */
function selSvg(it, dg, hr = 1.4) {
  const st = 'fill="none" stroke="#2F2A2D" stroke-width=".3" stroke-dasharray=".9 .7"';
  const grip = (h, x, y) => `<g data-h="${h}" class="dg-h"><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(Math.max(1.4, hr))}" fill="transparent"/>`
    + `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.4" fill="${LIGHT}" fill-opacity=".85" stroke="#2F2A2D" stroke-width=".3"/></g>`;
  if (it.t === 'zone') return grip(1, it.x, it.y) + grip(2, it.x + (it.w || 0), it.y + (it.h || 0));
  if (it.t === 'line') return grip(1, it.x1, it.y1) + grip(2, it.x2, it.y2);
  let r = 2.6;
  if (it.t === 'p') r = P_R[it.s || 2] + 1.1;
  if (it.t === 'goal' || it.t === 'small' || it.t === 'mini') r = goalSize(it.t, dg.field).w / 2 + 1.2;
  if (it.t === 'dummy' || it.t === 'pole') r = 4;
  if (it.t === 'ball') r = BALL_R + 1;
  let rot = '';
  if (ROTATABLE.includes(it.t)) {
    // Drehgriff: Kreis mit Pfeil vor dem Element, ziehen = frei drehen in 15°-Schritten
    // Griff auf der Vorderseite (Spielfeldseite), damit er bei Toren an der Torlinie nicht außerhalb liegt
    const a = ((it.r || 0) * Math.PI) / 180, R = r + 3.2, hx = it.x - Math.sin(a) * R, hy = it.y + Math.cos(a) * R;
    rot = `<line x1="${f1(it.x - Math.sin(a) * r)}" y1="${f1(it.y + Math.cos(a) * r)}" x2="${f1(hx)}" y2="${f1(hy)}" stroke="#2F2A2D" stroke-width=".25" stroke-dasharray=".6 .5" pointer-events="none"/>`
      + `<g data-h="rot" class="dg-h dg-rot"><circle cx="${f1(hx)}" cy="${f1(hy)}" r="${f1(Math.max(1.6, hr))}" fill="transparent"/>`
      + `<circle cx="${f1(hx)}" cy="${f1(hy)}" r="1.6" fill="${LIGHT}" stroke="#2F2A2D" stroke-width=".3"/>`
      + `<path d="M${f1(hx + 0.8)} ${f1(hy - 0.1)}a.8 .8 0 1 1 -.35 -.68" fill="none" stroke="#2F2A2D" stroke-width=".25" stroke-linecap="round"/></g>`;
  }
  return `<circle cx="${f1(it.x)}" cy="${f1(it.y)}" r="${f1(r)}" ${st} pointer-events="none"/>${rot}`;
}

const Z = { zone: -1, line: 0, goal: 1, small: 1, mini: 1, cone: 2, pole: 2, dummy: 3, p: 4, ball: 5 };

/** Inhalt des SVG (ohne Wurzel). sel = Index des ausgewählten Elements oder null. */
export function diagramInner(dg, sel = null, frame = null, hr = 1.4) {
  const items = dg.items || [];
  const nums = new Map();
  if (dg.numbers) items.map((it, i) => [it, i]).filter(([it]) => it.t === 'p').sort((a, b) => (a[0].n || 0) - (b[0].n || 0)).forEach(([, i], k) => nums.set(i, k + 1));
  const zOf = (it) => (it.art === 'feld' ? -2 : Z[it.t] ?? 5);
  const order = items.map((it, i) => i).sort((a, b) => zOf(items[a]) - zOf(items[b]) || a - b);
  const fr = frame || frameOf(dg);
  LW = frame && frame.zoom ? Math.min(1, frame.w / W2) : 1;
  return `<defs><pattern id="dg-hatch" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="2.4" stroke="${INK}" stroke-opacity=".38" stroke-width=".5"/></pattern></defs>`
    + `<rect x="${fr.x - 1}" y="${f1(fr.y - 1)}" width="${fr.w + 2}" height="${f1(fr.h + 2)}" fill="${BG}"/>${markings(dg.field || 'third')}`
    + order.map((i) => itemSvg(items[i], i, dg, nums.get(i))).join('')
    + items.filter((it) => it.t === 'line' && it.k).map((it) => seqBadge(it, items, dg)).join('')
    + (sel != null && items[sel] ? selSvg(items[sel], dg, hr) : '')
    + (frame ? miniField(dg, frame) : '');
}

export function diagramSVG(dg, cls = 'dg-view') {
  const vf = viewFrameOf(dg);
  return `<svg class="${cls}" viewBox="${vb(vf)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Übungsgrafik">${diagramInner(dg, null, vf)}</svg>`;
}

export const hasDiagram = (d) => !!(d?.diagram?.items?.length);

// ---------- Editor ----------
const I = {
  select: '<path d="M6 3l12 9-5.5 1.2L16 20l-2.6 1.2-3-6.6L6 18z"/>',
  ball: '<circle cx="12" cy="12" r="7.5"/><path d="M12 9l2.9 2.1-1.1 3.4h-3.6l-1.1-3.4z" fill="currentColor"/>',
  seq: '<circle cx="12" cy="12" r="8"/><path d="M10.5 9l2-1.5V16.5"/>',
  p: '<circle cx="12" cy="12" r="6.5" fill="currentColor"/>',
  cone: '<path d="M12 5l7 13H5z" fill="currentColor"/>',
  dummy: '<circle cx="12" cy="5.5" r="2.2" fill="currentColor" stroke="none"/><path d="M7.5 9.5Q12 8 16.5 9.5L15.3 15 14 21h-4l-1.3-6z" fill="currentColor" stroke="none"/>',
  pole: '<path d="M12 3v15"/><ellipse cx="12" cy="19.5" rx="4" ry="1.5"/>',
  goal: '<path d="M2 17V7h20v10"/><path d="M2 17h20" stroke-width="3"/><path d="M7 7v10M12 7v10M17 7v10" stroke-width="1"/>',
  small: '<path d="M5 17V9.5h14V17"/><path d="M5 17h14" stroke-width="3"/><path d="M9.7 9.5V17M14.3 9.5V17" stroke-width="1"/>',
  mini: '<path d="M8.5 17v-4h7v4"/><path d="M8 17h8" stroke-width="3"/>',
  line: '<path d="M4 20L20 4"/>',
  dash: '<path d="M4 20l3-3M10 14l3-3M16 8l4-4"/>',
  zone: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5" stroke-dasharray="3 2"/>',
  arrow: '<path d="M4 20L19 5"/><path d="M11 5h8v8"/>',
  hash: '<path d="M9 4L7 20M17 4l-2 16M4 9h16M3 15h16"/>',
  rot: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>',
  del: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  hatch: '<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M8 19L15 5M13 19l7-14M4 15l5-10"/>',
  raster: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10.5 2v20M13.5 2v20M6 9h12M6 15h12"/>',
  clear: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9l6 6M15 9l-6 6"/>',
  dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  feld: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M4 12h16" stroke-dasharray="2 2"/>',
  vlinie: '<path d="M3 12h18M3 9v6M21 9v6"/><circle cx="12" cy="7" r="2.4" fill="currentColor"/>',
  vzone: '<rect x="3" y="8" width="18" height="8" rx="1" stroke-dasharray="2.4 1.6"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',
  dlinie: '<path d="M3 12h18" stroke-dasharray="3 2"/><path d="M12 20v-6M9 17l3-3 3 3"/>',
  more: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
};
/** Eigene Editor-Styles (Handy-Leisten, Fingergrößen) einmal einhängen. */
function ensureEditorCss() {
  if (typeof document === 'undefined' || document.getElementById('dg-ed-css')) return;
  const l = document.createElement('link');
  l.id = 'dg-ed-css'; l.rel = 'stylesheet'; l.href = 'css/pitchdraw.css';
  // hinter die letzte vorhandene Stildatei, damit diese Regeln gewinnen
  const last = [...document.querySelectorAll('link[rel="stylesheet"]')].pop();
  if (last) last.after(l); else document.head.appendChild(l);
}
const FIELD_ICONS = {
  free: '<rect x="3" y="5" width="18" height="14" rx="1" stroke-dasharray="3 2"/>',
  third: '<path d="M3 17V6h18v11"/><path d="M8 6v5h8V6"/>',
  twothirds: '<path d="M4 21V3h16v18"/><path d="M8.5 3v4h7V3"/><path d="M4 15h16"/>',
  full: '<rect x="6" y="2" width="12" height="20" rx="1"/><path d="M6 12h12M9.5 2v3h5V2M9.5 22v-3h5v3"/>',
  lanes: '<rect x="6" y="2" width="12" height="20" rx="1"/><path d="M6 8.7h12M6 15.3h12"/><path d="M9 2v20M15 2v20" stroke-dasharray="1.5 1.5"/>',
};
// Spieler-Werkzeuge sind direkt OFF / DEF / N.
const PLAYER_TOOLS = [
  { id: 'p-pink', c: 'pink', lab: 'OFF', tip: 'Spieler OFF – Angriff / Ballbesitz' },
  { id: 'p-white', c: 'white', lab: 'DEF', tip: 'Spieler DEF – Verteidigung' },
  { id: 'p-amber', c: 'amber', lab: 'N', tip: 'Spieler N – Neutral / Anspieler / Joker' },
];
const TOOLS = [
  { id: 'ball', tip: 'Ball (Start der Aktion)' },
  { id: 'cone', tip: 'Hütchen' },
  { id: 'dummy', tip: 'Dummy' },
  { id: 'pole', tip: 'Stange' },
  { id: 'goal', tip: 'Tor groß (7,32 m)' },
  { id: 'small', tip: 'Tor klein (5 m)' },
  { id: 'mini', tip: 'Minitor' },
  { id: 'line', tip: 'Linie durchgezogen (Pass)' },
  { id: 'dash', tip: 'Linie gestrichelt (Laufweg, Dribbling)' },
  { id: 'zone', tip: 'Zone (Rechteck aufziehen)' },
  { id: 'feld', tip: 'Spielfeld (Rechteck aufziehen)' },
  { id: 'vlinie', tip: 'Verteidigerlinie (Verteidiger bleibt auf der Linie)' },
  { id: 'vzone', tip: 'Verteidigerzone (Verteidiger bleibt in der Zone)' },
  { id: 'dlinie', tip: 'Durchbruch- oder Startlinie' },
];
const ZONE_TOOLS = { zone: null, feld: 'feld', vzone: 'vzone' };
const ART_LINE_TOOLS = { vlinie: 'vlinie', dlinie: 'dlinie' };
const DRITTEL_LABEL = { tor: 'Torerzielungsdrittel', uebergang: 'Übergangsdrittel', aufbau: 'Aufbaudrittel' };
const DRITTEL_ICON = {
  tor: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 9h12M6 15h12" stroke-dasharray="2 2"/><rect x="7" y="3" width="10" height="5" fill="currentColor" stroke="none"/>',
  uebergang: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 9h12M6 15h12" stroke-dasharray="2 2"/><rect x="7" y="10" width="10" height="4" fill="currentColor" stroke="none"/>',
  aufbau: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 9h12M6 15h12" stroke-dasharray="2 2"/><rect x="7" y="16" width="10" height="5" fill="currentColor" stroke="none"/>',
};
const ROTATABLE = ['goal', 'small', 'mini', 'dummy'];
// Tastaturkürzel am PC (ohne Strg/⌘). Stehen auch in den Erklärblasen der Knöpfe.
const KEYS = { select: 'V', 'p-pink': '1', 'p-white': '2', 'p-amber': '3', ball: 'B', line: 'P', dash: 'L', zone: 'Z', cone: 'H', dummy: 'D', pole: 'S', goal: 'T', small: 'K', mini: 'M', feld: 'F', vlinie: 'G', vzone: 'W', dlinie: 'E' };
const KEY_TOOL = Object.fromEntries(Object.entries(KEYS).map(([t, k]) => [k.toLowerCase(), t]));
const withKey = (id, tip) => (KEYS[id] ? `${tip} · Taste ${KEYS[id]}` : tip);

export function emptyDiagram(drittel = ['uebergang']) { return { v: 2, field: 'raster', drittel: normDrittel(drittel), numbers: false, seq: 0, items: [] }; }

/** Alte Zeichnung (v1) ins Raster übernehmen. Bekannte Felder (1/3, 2/3, ganz) behalten ihren Ausschnitt exakt;
 *  freie Felder werden eingepasst in `drittel` (der Raum der Form), weil sie keinen Platz auf dem Großfeld haben. */
export function toRaster(dg, drittel) {
  if (dg?.v === 2) return dg;
  const g = fieldGeo(dg.field || 'third');
  const KNOWN = { third: ['tor'], twothirds: ['tor', 'uebergang'], full: DRITTEL_IDS, lanes: DRITTEL_IDS };
  const out = { v: 2, field: 'raster', drittel: KNOWN[dg.field] || normDrittel(drittel), numbers: !!dg.numbers, seq: dg.seq || 0, items: [], vonV1: dg.field || 'third' };
  let map, k;
  if (KNOWN[dg.field]) { k = U / g.s; map = (x, y) => ({ x: PAD + ((x - g.ox) / g.s) * U, y: PAD + ((y - g.oy) / g.s) * U }); }
  else {
    const fr = frameOf(out);
    k = Math.min((W2 - 2 * PAD) / (DG_W - 2 * PAD), (fr.h - 2 * PAD) / (DG_H - 2 * PAD));
    map = (x, y) => ({ x: W2 / 2 + (x - DG_W / 2) * k, y: fr.y + fr.h / 2 + (y - DG_H / 2) * k });
  }
  out.items = (dg.items || []).map((it) => {
    const r = { ...it };
    if ('x' in r) Object.assign(r, (({ x, y }) => ({ x: f1(x), y: f1(y) }))(map(it.x, it.y)));
    if ('x1' in r) { const a = map(it.x1, it.y1), b = map(it.x2, it.y2); r.x1 = f1(a.x); r.y1 = f1(a.y); r.x2 = f1(b.x); r.y2 = f1(b.y); }
    if (it.t === 'zone') { r.w = f1((it.w || 0) * k); r.h = f1((it.h || 0) * k); }
    return r;
  });
  return out;
}

/**
 * Baut den Zeichen-Editor in host. Gibt { get, destroy } zurück.
 */
export function mountDrawEditor(host, initial, opts = {}) {
  const dg = initial ? JSON.parse(JSON.stringify(initial)) : emptyDiagram(opts.drittel);
  dg.items = dg.items || [];
  dg.seq = dg.seq || dg.items.reduce((m, it) => Math.max(m, it.n || 0), 0);
  let tool = 'p-pink', color = 'pink', size = 2, arrow = true, sel = null;
  const hist = [];
  const b = (attrs, ico, tip, extra = '') => `<button type="button" class="dg-b${extra}" ${attrs} title="${tip}" aria-label="${tip}">${ico}</button>`;

  ensureEditorCss();
  const T = (id) => { const t = TOOLS.find((x) => x.id === id); return b(`data-tool="${id}"${METHOD_COLORS[id] ? ` style="color:${METHOD_COLORS[id]}"` : ''}`, icon(I[id], 18), withKey(id, t.tip)); };
  // Drei Leisten: Werkzeuge (was setze ich?), Eigenschaften (zeigt am Handy nur, was zum Werkzeug / zur Auswahl passt),
  // Feld und mehr (am Handy hinter „Mehr“). Am Laptop stehen alle drei offen untereinander.
  host.innerHTML = `<div class="dg-ed">
    <div class="dg-tb">
    <div class="dg-bar dg-bar-tools">
      <div class="dg-grp">${b('data-tool="select"', icon(I.select, 18), 'Auswählen und verschieben · Taste V oder Esc')}</div>
      <div class="dg-grp">${PLAYER_TOOLS.map((t) => b(`data-tool="${t.id}"`, `<span class="dg-pl" style="background:${DG_COLORS[t.c]}"></span><small>${t.lab}</small>`, withKey(t.id, t.tip), ' dg-pb')).join('')}</div>
      <div class="dg-grp dg-g-methodik">${['feld', 'vlinie', 'vzone', 'dlinie'].map(T).join('')}</div>
      <div class="dg-grp">${['goal', 'small', 'mini'].map(T).join('')}</div>
      <div class="dg-grp">${['ball', 'line', 'dash', 'zone'].map(T).join('')}</div>
      <div class="dg-grp">${['cone', 'dummy', 'pole'].map(T).join('')}</div>
    </div>
    <div class="dg-bar dg-bar-ctx">
      <div class="dg-grp dg-g-farbe">${Object.entries(DG_COLORS).map(([k, v]) => b(`data-color="${k}"`, `<span style="background:${v}"></span>`, `Farbe ${DG_ROLES[k]}`, ' dg-sw')).join('')}</div>
      <div class="dg-grp dg-g-groesse">${[1, 2, 3].map((s) => b(`data-size="${s}"`, `<span style="width:${6 + s * 3}px;height:${6 + s * 3}px"></span>`, ['', 'Spieler klein (wartend)', 'Spieler normal', 'Spieler groß (Torhüter)'][s], ' dg-sz')).join('')}</div>
      <div class="dg-grp dg-g-akt">
        ${b('data-act="arrow"', icon(I.arrow, 18), 'Pfeilspitze an/aus · Taste A', ' dg-k-pfeil')}
        ${b('data-act="seq"', icon(I.seq, 18), 'Ablaufnummer an der gewählten Linie (nächste Nummer / entfernen) · Taste N')}
        ${b('data-act="hatch"', icon(I.hatch, 18), 'Zone schraffieren (Tabuzone)')}
        ${b('data-act="rot"', icon(I.rot, 18), 'Drehen um 45° (R) – oder am runden Griff ziehen')}
        ${b('data-act="dup"', icon(I.dup, 18), 'Duplizieren · Strg/⌘+D')}
        ${b('data-act="del"', icon(I.del, 18), 'Löschen · Entf')}
      </div>
      <div class="dg-grp dg-g-immer">
        ${b('data-act="undo"', icon(I.undo, 18), 'Rückgängig · Strg/⌘+Z')}
        ${b('data-act="redo"', icon(I.redo, 18), 'Wiederholen · Strg/⌘+Umschalt+Z')}
        ${b('data-act="mehr"', icon(I.more, 18), 'Feld, Nummern und Leeren', ' dg-more-b')}
      </div>
    </div>
    <div class="dg-bar dg-bar-feld">
      <div class="dg-grp" data-grp="field"></div>
      <div class="dg-grp">
        ${b('data-act="numbers"', icon(I.hash, 18), 'Spieler nummerieren')}
        ${b('data-act="clear"', icon(I.clear, 18), 'Alles leeren')}
      </div>
    </div>
    </div>
    <svg class="dg-canvas" viewBox="${vb(frameOf(dg))}" preserveAspectRatio="xMidYMid meet"></svg>
    <p class="dg-hint" aria-live="polite"></p>
  </div>`;
  const ed = host.querySelector('.dg-ed');
  const svg = host.querySelector('.dg-canvas');
  const hintEl = host.querySelector('.dg-hint');
  const q = (s) => host.querySelectorAll(s);
  // Tippen am Handy soll keine Erklärblase stehen lassen (die kommt bei Maus-Hover und Tastaturfokus)
  ed.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') e.stopPropagation(); });

  const FIELD_V2 = [...DRITTEL_IDS.map((id) => ({ id, label: DRITTEL_LABEL[id], ico: DRITTEL_ICON[id] })), { id: 'neutral', label: 'Feld ohne Raumbezug (Rondo, Regeneration): keine Spuren', ico: FIELD_ICONS.free }];
  function paintFieldGrp() {
    const grp = host.querySelector('[data-grp="field"]');
    const key = dg.v === 2 ? 'v2' : 'v1';
    if (grp.dataset.mode !== key) {
      grp.dataset.mode = key;
      grp.innerHTML = dg.v === 2
        ? FIELD_V2.map((f) => b(f.id === 'neutral' ? 'data-neutral="1"' : `data-dr="${f.id}"`, icon(f.ico, 18), f.id === 'neutral' ? f.label : `${f.label} zeigen`)).join('')
        : DG_FIELDS.map((f) => b(`data-field="${f.id}"`, icon(FIELD_ICONS[f.id], 18), f.label)).join('') + b('data-act="raster"', icon(I.raster, 18), 'Ins Raster übernehmen: Großfeld im Hochformat mit 5 Spuren und 3 Dritteln');
    }
    q('[data-dr]').forEach((x) => x.classList.toggle('on', dg.field === 'raster' && normDrittel(dg.drittel).includes(x.dataset.dr)));
    q('[data-neutral]').forEach((x) => x.classList.toggle('on', dg.field === 'neutral'));
  }
  function paintBar() {
    paintFieldGrp();
    svg.setAttribute('viewBox', vb(frameOf(dg)));
    q('[data-field]').forEach((x) => x.classList.toggle('on', x.dataset.field === dg.field));
    q('[data-tool]').forEach((x) => x.classList.toggle('on', x.dataset.tool === tool));
    const it = sel != null ? dg.items[sel] : null;
    const c = it && it.c ? it.c : color;
    const s = it && it.t === 'p' ? it.s : size;
    const ar = it && it.t === 'line' ? !!it.a : arrow;
    q('[data-color]').forEach((x) => x.classList.toggle('on', x.dataset.color === c));
    q('[data-size]').forEach((x) => x.classList.toggle('on', +x.dataset.size === s));
    host.querySelector('[data-act="arrow"]').classList.toggle('on', ar);
    host.querySelector('[data-act="numbers"]').classList.toggle('on', !!dg.numbers);
    host.querySelector('[data-act="del"]').disabled = sel == null;
    host.querySelector('[data-act="hatch"]').disabled = !(it && it.t === 'zone');
    host.querySelector('[data-act="seq"]').disabled = !(it && it.t === 'line');
    host.querySelector('[data-act="seq"]').classList.toggle('on', !!(it && it.k));
    host.querySelector('[data-act="hatch"]').classList.toggle('on', !!(it && it.hatch));
    host.querySelector('[data-act="rot"]').disabled = !(it && ROTATABLE.includes(it.t));
    host.querySelector('[data-act="undo"]').disabled = !hist.length;
    host.querySelector('[data-act="redo"]').disabled = !future.length;
    host.querySelector('[data-act="dup"]').disabled = sel == null;
    svg.dataset.tool = tool;
    const fr = frameOf(dg);
    svg.style.setProperty('--dg-ar', f1(fr.w / fr.h));
    // Was die Eigenschaften-Leiste am Handy zeigt: nur das, was zum Werkzeug oder zur Auswahl passt
    const lineCtx = (it && it.t === 'line') || (!it && (tool === 'line' || tool === 'dash'));
    ed.toggleAttribute('data-farbe', it ? 'c' in it : ['line', 'dash', 'zone', 'cone'].includes(tool));
    ed.toggleAttribute('data-groesse', it ? it.t === 'p' : tool.startsWith('p-'));
    ed.toggleAttribute('data-pfeil', !!lineCtx);
    hintEl.textContent = hintFor(it, tool);
  }
  function hintFor(it, t) {
    const tip = coarse ? 'Tippen' : 'Klicken', pc = !coarse;
    if (it && ROTATABLE.includes(it.t)) return pc ? 'Ziehen oder Pfeiltasten verschieben. Am runden Griff ziehen dreht (R = 45°).' : 'Ziehen verschiebt. Am runden Griff ziehen dreht.';
    if (it && it.art) return `${METHOD_ART[it.art] || 'Element'}: an den Punkten ziehen ändert die Größe, in der Mitte ziehen verschiebt.`;
    if (it && (it.t === 'line' || it.t === 'zone')) return 'An den Punkten ziehen ändert die Länge. In der Mitte ziehen verschiebt.' + (pc && it.t === 'line' ? ' A = Pfeil, N = Nummer.' : '');
    if (it) return pc ? 'Ziehen oder Pfeiltasten verschieben (Umschalt = 2,5 m). Strg/⌘+D dupliziert, Entf löscht.' : 'Ziehen verschiebt. Löschen und Farbe stehen oben.';
    if (t === 'select') return `${tip} wählt aus, ziehen verschiebt.` + (pc ? ' Werkzeuge per Taste: F Spielfeld, 1 2 3 Spieler, T M Tore, G Verteidigerlinie, W Verteidigerzone, E Durchbruchlinie, B Ball.' : '');
    if (t === 'line' || t === 'dash') return 'Vom Spieler oder Ball aus ziehen. Am Ziel-Spieler rastet die Linie ein.';
    if (t === 'zone') return 'Rechteck aufziehen.';
    if (t === 'feld') return 'Spielfeld aufziehen. Die Größe in Metern steht danach unter „Erkannt“ bzw. im Feld.';
    if (t === 'vzone') return 'Zone aufziehen, die ein Verteidiger nicht verlassen darf. Schraffieren macht daraus eine Tabuzone.';
    if (t === 'vlinie' || t === 'dlinie') return 'Linie ziehen. Fast waagerecht oder senkrecht rastet sie gerade ein.';
    if (t.startsWith('p-')) return `${tip} setzt einen Spieler. Vorhandene Spieler lassen sich direkt ziehen.`;
    return `${tip} setzt. Vorhandenes lässt sich direkt ziehen.`;
  }
  // Trefferradius für Finger: rund 22 Bildschirmpixel, in Rahmeneinheiten umgerechnet
  const unitsPerPx = () => { const m = svg.getScreenCTM(); return m && m.a ? 1 / m.a : 0.3; };
  let coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  // Während des Ziehens bleiben die Leisten stehen: kein Springen der Zeichenfläche unter dem Finger
  // Am PC steht die Feld-Leiste offen (wie bisher), am Handy liegt sie hinter „Mehr“
  if (!coarse) { ed.classList.add('dg-mehr'); host.querySelector('[data-act="mehr"]').classList.add('on'); }
  function paint() { svg.innerHTML = diagramInner(dg, sel, null, coarse ? 22 * unitsPerPx() : 1.4); if (!drag) paintBar(); }
  const future = [];
  const snap = () => { hist.push(JSON.stringify(dg)); if (hist.length > 80) hist.shift(); future.length = 0; };
  const restore = (json) => { const prev = JSON.parse(json); Object.keys(dg).forEach((k) => delete dg[k]); Object.assign(dg, prev); sel = null; paint(); };
  function undo() { if (!hist.length) return; future.push(JSON.stringify(dg)); restore(hist.pop()); }
  function redo() { if (!future.length) return; hist.push(JSON.stringify(dg)); restore(future.pop()); }
  function duplicateSel() {
    const it = sel != null ? dg.items[sel] : null;
    if (!it) return;
    snap();
    const o = 2 * U, c = { ...it };
    if (c.t === 'line') { c.x1 += o; c.y1 += o; c.x2 += o; c.y2 += o; delete c.k; }
    else { const q = clampTo(frameOf(dg), { x: c.x + o, y: c.y + o }); c.x = q.x; c.y = q.y; }
    if (c.t === 'p') c.n = ++dg.seq;
    dg.items.push(c); sel = dg.items.length - 1; paint();
  }
  // Pfeiltasten: 0,5 m je Druck, mit Umschalt 2,5 m. Eine Tastenfolge ist ein Rückgängig-Schritt.
  let nudgeT = null;
  function nudge(dx, dy) {
    const it = sel != null ? dg.items[sel] : null;
    if (!it) return;
    if (!nudgeT) snap();
    clearTimeout(nudgeT); nudgeT = setTimeout(() => { nudgeT = null; }, 700);
    if (it.t === 'line') { it.x1 += dx; it.y1 += dy; it.x2 += dx; it.y2 += dy; }
    else { const q = clampTo(frameOf(dg), { x: it.x + dx, y: it.y + dy }); it.x = q.x; it.y = q.y; }
    paint();
  }

  function pt(e) {
    const m = svg.getScreenCTM().inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return clampTo(frameOf(dg), p);
  }

  // Nächstes Element zum Punkt (Abstand zum Rand), ohne Zonen. Für Finger: Treffer auch knapp daneben.
  function nearest(p, maxD, filter = () => true) {
    let best = null, bd = maxD;
    dg.items.forEach((it, i) => {
      if (it.t === 'zone' || !filter(it)) return;
      let d;
      if (it.t === 'line') {
        const vx = it.x2 - it.x1, vy = it.y2 - it.y1, L2 = vx * vx + vy * vy || 1;
        const u = Math.max(0, Math.min(1, ((p.x - it.x1) * vx + (p.y - it.y1) * vy) / L2));
        d = Math.hypot(it.x1 + vx * u - p.x, it.y1 + vy * u - p.y) - 0.4;
      } else {
        const bx = itemBox(it, dg), r = Math.min(bx[2] - bx[0], bx[3] - bx[1]) / 2;
        d = Math.hypot(it.x - p.x, it.y - p.y) - r;
      }
      // Spieler und Ball liegen oben und gewinnen bei Gleichstand
      d -= (it.t === 'p' || it.t === 'ball') ? 0.3 : 0;
      if (d <= bd) { bd = d; best = i; }
    });
    return best;
  }
  const ANKER = (it) => it.t === 'p' || it.t === 'ball';
  function startLine(p, from) {
    snap();
    const o = from != null ? dg.items[from] : null;
    const x = o ? o.x : p.x, y = o ? o.y : p.y;
    dg.items.push({ t: 'line', x1: x, y1: y, x2: x, y2: y, c: color, d: tool === 'dash', a: arrow });
    sel = dg.items.length - 1;
    drag = { kind: 'end', end: '2', creating: true, created: true, from };
  }

  let drag = null;
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (drag && drag.pid !== e.pointerId) return; // zweiter Finger: ignorieren
    if (e.pointerType === 'touch' || e.pointerType === 'pen') coarse = true;
    const p = pt(e);
    const slop = (e.pointerType === 'mouse' ? 4 : 22) * unitsPerPx();
    const h = e.target.closest('[data-h]');
    const hitEl = e.target.closest('[data-i]');
    let hitI = hitEl ? +hitEl.dataset.i : null;
    // Zonen nur direkt (sie liegen unten und sind groß); sonst nächstes Element in Fingerreichweite
    if (hitI == null || dg.items[hitI]?.t === 'zone') {
      const n = nearest(p, tool === 'select' ? slop : slop * 0.5);
      if (n != null) hitI = n;
    }
    const lineTool = tool === 'line' || tool === 'dash';
    if (h && sel != null) {
      snap();
      if (h.dataset.h === 'rot') drag = { kind: 'rot', orig: { ...dg.items[sel] } };
      else drag = { kind: dg.items[sel].t === 'zone' ? 'corner' : 'end', end: h.dataset.h, orig: { ...dg.items[sel] } };
    } else if (lineTool && hitI != null && ANKER(dg.items[hitI])) {
      startLine(p, hitI); // Linie beginnt am Spieler oder Ball, statt ihn zu verschieben
    } else if (hitI != null && !(tool !== 'select' && dg.items[hitI]?.t === 'zone' && sel !== hitI)) {
      sel = hitI;
      const it = dg.items[sel];
      snap();
      drag = { kind: 'move', p0: p, orig: { ...it }, moved: false };
    } else if (tool === 'select') {
      sel = null;
    } else if (lineTool) {
      startLine(p, null);
    } else if (tool in ART_LINE_TOOLS) {
      snap();
      const art = ART_LINE_TOOLS[tool];
      dg.items.push({ t: 'line', art, x1: p.x, y1: p.y, x2: p.x, y2: p.y, c: art === 'vlinie' ? 'white' : 'amber', d: art !== 'vlinie', a: false });
      sel = dg.items.length - 1;
      drag = { kind: 'end', end: '2', creating: true, created: true, from: null };
    } else if (tool in ZONE_TOOLS) {
      snap();
      const art = ZONE_TOOLS[tool];
      dg.items.push({ t: 'zone', x: p.x, y: p.y, w: 0, h: 0, c: art ? 'white' : color, ...(art ? { art } : {}) });
      sel = dg.items.length - 1;
      drag = { kind: 'corner', end: '2', creating: true, created: true, orig: { ...dg.items[sel] } };
    } else {
      snap();
      let it;
      if (tool.startsWith('p-')) { const c = tool.slice(2); color = c; it = { t: 'p', x: p.x, y: p.y, c, s: size, n: ++dg.seq }; }
      else {
        it = { t: tool, x: p.x, y: p.y };
        if (tool === 'cone') it.c = color;
        if (ROTATABLE.includes(tool)) it.r = 0;
      }
      dg.items.push(it);
      sel = dg.items.length - 1;
      drag = { kind: 'move', p0: p, orig: { ...it }, moved: false, created: true };
    }
    if (drag) { drag.pid = drag.pid ?? e.pointerId; drag.slop = slop; svg.setPointerCapture(e.pointerId); }
    paint();
  });
  svg.addEventListener('pointermove', (e) => {
    if (!drag || sel == null || e.pointerId !== drag.pid) return;
    const p = pt(e), it = dg.items[sel];
    if (drag.kind === 'rot') {
      const deg = (Math.atan2(-(p.x - it.x), p.y - it.y) * 180) / Math.PI;
      it.r = ((Math.round(deg / 15) * 15) % 360 + 360) % 360;
    } else if (drag.kind === 'end') {
      it[`x${drag.end}`] = p.x; it[`y${drag.end}`] = p.y;
    } else if (drag.kind === 'corner') {
      const o = drag.orig;
      if (drag.end === '2') { it.w = p.x - o.x; it.h = p.y - o.y; }
      else { const x2 = o.x + o.w, y2 = o.y + o.h; it.x = p.x; it.y = p.y; it.w = x2 - p.x; it.h = y2 - p.y; }
    } else {
      const dx = p.x - drag.p0.x, dy = p.y - drag.p0.y;
      // Finger zittert: erst ab spürbarer Bewegung verschieben
      if (!drag.moved && Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 0.3 : drag.slop * 0.35)) return;
      drag.moved = true;
      if (it.t === 'line') { it.x1 = drag.orig.x1 + dx; it.y1 = drag.orig.y1 + dy; it.x2 = drag.orig.x2 + dx; it.y2 = drag.orig.y2 + dy; }
      else { const c = clampTo(frameOf(dg), { x: drag.orig.x + dx, y: drag.orig.y + dy }); it.x = c.x; it.y = c.y; }
    }
    paint();
  });
  const normZone = (it) => { if (it.w < 0) { it.x += it.w; it.w = -it.w; } if (it.h < 0) { it.y += it.h; it.h = -it.h; } };
  const endDrag = () => {
    if (!drag) return;
    const it = dg.items[sel];
    if (it && it.t === 'zone') normZone(it);
    // Linienende rastet an einem Spieler oder Ball in Fingerreichweite ein (nicht am Startpunkt)
    if (it && it.t === 'line' && it.art && drag.kind === 'end') {
      const dx = Math.abs(it.x2 - it.x1), dy = Math.abs(it.y2 - it.y1);
      if (dy < dx * 0.2) { if (drag.end === '2') it.y2 = it.y1; else it.y1 = it.y2; } else if (dx < dy * 0.2) { if (drag.end === '2') it.x2 = it.x1; else it.x1 = it.x2; }
    } else if (it && it.t === 'line' && drag.kind === 'end') {
      const k = drag.end, n = nearest({ x: it[`x${k}`], y: it[`y${k}`] }, (drag.slop || 1) * 0.6, (o) => ANKER(o) && o !== dg.items[drag.from]);
      if (n != null && Math.hypot(dg.items[n].x - it[`x${k === '2' ? 1 : 2}`], dg.items[n].y - it[`y${k === '2' ? 1 : 2}`]) > 1.5) { it[`x${k}`] = dg.items[n].x; it[`y${k}`] = dg.items[n].y; }
    }
    if (drag.creating && it && it.t === 'line' && Math.hypot(it.x2 - it.x1, it.y2 - it.y1) < 1.5) { dg.items.splice(sel, 1); sel = null; hist.pop(); }
    else if (drag.creating && it && it.t === 'zone' && (it.w < 2 || it.h < 2)) { dg.items.splice(sel, 1); sel = null; hist.pop(); }
    else if (drag.created) { sel = null; } // neu gesetzt: nicht ausgewählt lassen, damit Farbe/Größe nur für die nächsten gilt
    else if (drag.kind === 'move' && !drag.moved && drag.orig && dg.items.length && hist.length) {
      const last = JSON.parse(hist[hist.length - 1]);
      if (last.items.length === dg.items.length) hist.pop();
    }
    drag = null; paint();
  };
  svg.addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.pid) endDrag(); });
  svg.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.pid) endDrag(); });

  function rotateSel() {
    const it = sel != null ? dg.items[sel] : null;
    if (!it || !ROTATABLE.includes(it.t)) return;
    snap(); it.r = ((it.r || 0) + 45) % 360; paint();
  }
  function deleteSel() {
    if (sel == null) return;
    snap(); dg.items.splice(sel, 1); sel = null; paint();
  }

  host.querySelector('.dg-ed').addEventListener('click', (e) => {
    const x = e.target.closest('button');
    if (!x || !host.contains(x)) return;
    const it = sel != null ? dg.items[sel] : null;
    if (x.dataset.field) { if (dg.field !== x.dataset.field) { snap(); dg.field = x.dataset.field; } }
    if (x.dataset.dr) {
      snap();
      const cur = dg.field === 'raster' ? normDrittel(dg.drittel) : [];
      const next = cur.includes(x.dataset.dr) ? cur.filter((d) => d !== x.dataset.dr) : [...cur, x.dataset.dr];
      dg.field = 'raster'; dg.drittel = normDrittel(next.length ? next : [x.dataset.dr]);
    }
    if (x.dataset.neutral) { snap(); dg.field = 'neutral'; }
    if (x.dataset.act === 'raster') { snap(); const r = toRaster(dg, opts.drittel); Object.keys(dg).forEach((k) => delete dg[k]); Object.assign(dg, r); sel = null; }
    if (x.dataset.act === 'seq' && it && it.t === 'line') {
      snap();
      if (it.k) { const k0 = it.k; delete it.k; dg.items.forEach((o) => { if (o.t === 'line' && o.k > k0) o.k -= 1; }); }
      else it.k = dg.items.reduce((m, o) => (o.t === 'line' && o.k ? Math.max(m, o.k) : m), 0) + 1;
    }
    if (x.dataset.act === 'hatch') { if (it && it.t === 'zone') { snap(); it.hatch = !it.hatch; } }
    if (x.dataset.tool) { tool = x.dataset.tool; if (tool !== 'select') sel = null; if (tool.startsWith('p-')) color = tool.slice(2); }
    if (x.dataset.color) {
      color = x.dataset.color;
      if (it && 'c' in it) { snap(); it.c = color; }
    }
    if (x.dataset.size) {
      size = +x.dataset.size;
      if (it && it.t === 'p') { snap(); it.s = size; }
    }
    const a = x.dataset.act;
    if (a === 'mehr') { const on = ed.classList.toggle('dg-mehr'); x.classList.toggle('on', on); x.setAttribute('aria-expanded', on); return; }
    if (a === 'arrow') {
      if (it && it.t === 'line') { snap(); it.a = !it.a; } else arrow = !arrow;
    }
    if (a === 'numbers') { snap(); dg.numbers = !dg.numbers; }
    if (a === 'rot') return rotateSel();
    if (a === 'del') return deleteSel();
    if (a === 'undo') return undo();
    if (a === 'redo') return redo();
    if (a === 'dup') return duplicateSel();
    if (a === 'clear') {
      if (!x.dataset.armed) { x.dataset.armed = '1'; x.classList.add('armed'); x.title = 'Nochmal klicken zum Leeren'; setTimeout(() => { if (x.isConnected) { delete x.dataset.armed; x.classList.remove('armed'); x.title = 'Alles leeren'; } }, 2500); return; }
      delete x.dataset.armed; x.classList.remove('armed');
      snap(); dg.items = []; dg.seq = 0; sel = null;
    }
    paint();
  });

  const onKey = (e) => {
    if (!host.isConnected) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const dlgT = e.target?.closest?.('dialog'); if (dlgT && !dlgT.contains(host)) return; // anderer Dialog offen
    if (!host.getClientRects().length) return; // Editor gerade nicht sichtbar
    const mod = e.metaKey || e.ctrlKey, k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const it = sel != null ? dg.items[sel] : null;
    const step = (e.shiftKey ? 2.5 : 0.5) * U;
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel != null) { e.preventDefault(); deleteSel(); }
    else if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (mod && k === 'y') { e.preventDefault(); redo(); }
    else if (mod && k === 'd') { if (it) { e.preventDefault(); duplicateSel(); } }
    else if (e.key.startsWith('Arrow') && it && !mod) {
      e.preventDefault();
      nudge(e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0);
    }
    else if (mod || e.altKey) return;
    else if (k === 'r') rotateSel();
    else if (k === 'a') { if (it && it.t === 'line') { snap(); it.a = !it.a; } else arrow = !arrow; paint(); }
    else if (k === 'n' && it && it.t === 'line') host.querySelector('[data-act="seq"]').click();
    else if (KEY_TOOL[k]) { e.preventDefault(); host.querySelector(`[data-tool="${KEY_TOOL[k]}"]`).click(); }
    else if (e.key === 'Escape' && (sel != null || tool !== 'select')) { e.preventDefault(); e.stopPropagation(); sel = null; tool = 'select'; paint(); }
  };
  document.addEventListener('keydown', onKey, true);

  paint();
  return {
    get: () => {
      const out = JSON.parse(JSON.stringify(dg));
      out.items = out.items.map((it) => {
        const r = { ...it };
        for (const k of ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'w', 'h']) if (k in r) r[k] = f1(r[k]);
        return r;
      });
      return out;
    },
    destroy: () => document.removeEventListener('keydown', onKey, true),
  };
}
