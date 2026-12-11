// Vorlage einpassen (11.12.2026): Passpunkte wie in Taktikanalyse-Programmen. Luca markiert im Screenshot mindestens vier
// feste Punkte des Spielfelds (Ecken, Strafraum, Torraum, 11-m-Punkt, Anstoß, Mittelkreis …). Daraus wird eine
// Homographie (perspektivische Abbildung Bild → Feld in Metern) berechnet; das Bild liegt danach maßstabsgetreu unter
// dem Feld, auch bei schräger TV-Perspektive. Reine Rechnung im Browser, keine KI.
import { esc } from './ctx.js';

/* ---------- Feste Punkte (Meter, Breite 0–68, Tiefe 0–105, Tor oben) ---------- */
const SR = 13.84, TR = 24.84, B = 68, L = 105;
const halb = (seite) => {
  const y = (v) => (seite === 'o' ? v : L - v), O = seite === 'o' ? 'oben' : 'unten';
  return [
    { id: `eck-${seite}l`, name: `Eckfahne ${O} links`, x: 0, y: y(0) },
    { id: `eck-${seite}r`, name: `Eckfahne ${O} rechts`, x: B, y: y(0) },
    { id: `sr-${seite}l-t`, name: `Strafraum ${O} links, an der Torlinie`, x: SR, y: y(0) },
    { id: `sr-${seite}r-t`, name: `Strafraum ${O} rechts, an der Torlinie`, x: B - SR, y: y(0) },
    { id: `sr-${seite}l-v`, name: `Strafraumecke ${O} links`, x: SR, y: y(16.5) },
    { id: `sr-${seite}r-v`, name: `Strafraumecke ${O} rechts`, x: B - SR, y: y(16.5) },
    { id: `tr-${seite}l-t`, name: `Torraum ${O} links, an der Torlinie`, x: TR, y: y(0) },
    { id: `tr-${seite}r-t`, name: `Torraum ${O} rechts, an der Torlinie`, x: B - TR, y: y(0) },
    { id: `tr-${seite}l-v`, name: `Torraumecke ${O} links`, x: TR, y: y(5.5) },
    { id: `tr-${seite}r-v`, name: `Torraumecke ${O} rechts`, x: B - TR, y: y(5.5) },
    { id: `elf-${seite}`, name: `11-m-Punkt ${O}`, x: 34, y: y(11) },
    { id: `bg-${seite}l`, name: `Strafraumbogen ${O} trifft Strafraumlinie, links`, x: 34 - 7.31, y: y(16.5) },
    { id: `bg-${seite}r`, name: `Strafraumbogen ${O} trifft Strafraumlinie, rechts`, x: 34 + 7.31, y: y(16.5) },
    { id: `bg-${seite}m`, name: `Strafraumbogen ${O}, Scheitel`, x: 34, y: y(20.15) },
  ];
};
export const PUNKTE = [
  ...halb('o'),
  { id: 'ml-l', name: 'Mittellinie trifft Seitenlinie links', x: 0, y: 52.5 },
  { id: 'ml-r', name: 'Mittellinie trifft Seitenlinie rechts', x: B, y: 52.5 },
  { id: 'anstoss', name: 'Anstoßpunkt', x: 34, y: 52.5 },
  { id: 'mk-l', name: 'Mittelkreis trifft Mittellinie links', x: 34 - 9.15, y: 52.5 },
  { id: 'mk-r', name: 'Mittelkreis trifft Mittellinie rechts', x: 34 + 9.15, y: 52.5 },
  { id: 'mk-o', name: 'Mittelkreis oben', x: 34, y: 52.5 - 9.15 },
  { id: 'mk-u', name: 'Mittelkreis unten', x: 34, y: 52.5 + 9.15 },
  ...halb('u'),
];
const P = Object.fromEntries(PUNKTE.map((p) => [p.id, p]));

/* ---------- Rechnung ---------- */
const mul = (A, Bm) => { const C = Array(9).fill(0); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) C[r * 3 + c] += A[r * 3 + k] * Bm[k * 3 + c]; return C; };
export function inv3(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, Bv = -(d * i - f * g), C = d * h - e * g, det = a * A + b * Bv + c * C;
  if (!det || !Number.isFinite(det)) return null;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, Bv / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}
export const proj = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return { x: (H[0] * x + H[1] * y + H[2]) / w, y: (H[3] * x + H[4] * y + H[5]) / w, w }; };
/** Lineares Gleichungssystem (Gauß mit Spaltenpivot). */
function loese(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-10) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
/** Homographie aus Paaren {ix, iy} (Bildpunkt) → Feldpunkt (Meter). Ab 4 Paaren, mehr = kleinste Quadrate. */
export function homographie(paare, bw = 1000, bh = 1000) {
  const ps = paare.filter((p) => P[p.id]);
  if (ps.length < 4) return null;
  // Normieren für stabile Zahlen: Bild auf ±1, Feld auf ±1
  const s = 2 / Math.max(bw, bh), Ti = [s, 0, -bw * s / 2, 0, s, -bh * s / 2, 0, 0, 1];
  const t = 2 / L, Tm = [t, 0, -B * t / 2, 0, t, -L * t / 2, 0, 0, 1];
  const N = Array.from({ length: 8 }, () => Array(8).fill(0)), r = Array(8).fill(0);
  for (const p of ps) {
    const a = proj(Ti, p.ix, p.iy), m = proj(Tm, P[p.id].x, P[p.id].y);
    const rows = [[a.x, a.y, 1, 0, 0, 0, -a.x * m.x, -a.y * m.x, m.x], [0, 0, 0, a.x, a.y, 1, -a.x * m.y, -a.y * m.y, m.y]];
    for (const row of rows) for (let i = 0; i < 8; i++) { r[i] += row[i] * row[8]; for (let j = 0; j < 8; j++) N[i][j] += row[i] * row[j]; }
  }
  const h = loese(N, r); if (!h) return null;
  const Tmi = inv3(Tm); if (!Tmi) return null;
  const H = mul(Tmi, mul([...h, 1], Ti));
  const k = H[8]; return H.map((v) => v / k);
}
/** Abweichung der Passpunkte in Metern (Mittel, Maximum) und Plausibilität. */
export function guete(H, paare) {
  if (!H) return null;
  const d = paare.filter((p) => P[p.id]).map((p) => { const q = proj(H, p.ix, p.iy); return q.w ? Math.hypot(q.x - P[p.id].x, q.y - P[p.id].y) : 99; });
  const mittel = d.reduce((a, b) => a + b, 0) / (d.length || 1), max = Math.max(...d);
  return { mittel, max, n: d.length, ok: Number.isFinite(max) && max < 4 };
}
/** Vier Punkte, von denen drei auf einer Linie liegen, reichen nicht: grob prüfen. */
function genugVerteilt(paare) {
  const ps = paare.map((p) => P[p.id]).filter(Boolean);
  if (ps.length < 4) return false;
  const area = (a, b, c) => Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
  let gute = 0;
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) for (let k = j + 1; k < ps.length; k++) if (area(ps[i], ps[j], ps[k]) > 20) gute++;
  return gute >= 2;
}
/** CSS matrix3d für ein Element in Bildpixeln (transform-origin 0 0), M = 3×3 Bild → Bildschirm. */
export function matrix3d(M, ref = [0, 0]) {
  // so skalieren, dass w am Bezugspunkt (ein Passpunkt) positiv ist: sonst zeichnet der Browser nichts
  const w = M[6] * ref[0] + M[7] * ref[1] + M[8], k = Math.abs(w) > 1e-12 ? w : 1, m = M.map((v) => v / k);
  return `matrix3d(${[m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, m[8]].map((v) => +v.toFixed(10)).join(',')})`;
}

/* ---------- Feldlinien in Metern (für Vorschau und Schema) ---------- */
function linien() {
  const L2 = [];
  const rect = (x0, y0, x1, y1) => { L2.push([[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]); };
  rect(0, 0, B, L); L2.push([[0, 52.5], [B, 52.5]]);
  rect(SR, 0, B - SR, 16.5); rect(TR, 0, B - TR, 5.5); rect(SR, L - 16.5, B - SR, L); rect(TR, L - 5.5, B - TR, L);
  const kreis = (cx, cy, r, a0 = 0, a1 = 2 * Math.PI) => { const pts = []; for (let i = 0; i <= 48; i++) { const a = a0 + (a1 - a0) * i / 48; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } for (let i = 0; i < pts.length - 1; i++) L2.push([pts[i], pts[i + 1]]); };
  kreis(34, 52.5, 9.15);
  const w = Math.acos(5.5 / 9.15);
  kreis(34, 11, 9.15, Math.PI / 2 - w, Math.PI / 2 + w);
  kreis(34, L - 11, 9.15, -Math.PI / 2 - w, -Math.PI / 2 + w);
  return L2;
}
const LINIEN = linien();
/** Feldlinien ins Bild projizieren (Hm = Feld → Bild). Segmente hinter dem Horizont fallen weg. */
function linienImBild(Hm, s = 1) {
  const out = [];
  for (const [[x0, y0], [x1, y1]] of LINIEN) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3));
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, q = proj(Hm, x, y);
      const ok = q.w * s > 1e-9 && Math.abs(q.x) < 1e6 && Math.abs(q.y) < 1e6;
      if (ok && prev) out.push(`M${prev.x.toFixed(1)} ${prev.y.toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
      prev = ok ? q : null;
    }
  }
  return out.join('');
}

/* ---------- Dialog ---------- */
const S_ = 4; // Pixel je Meter im Feldschema
function schemaSvg(paare, aktiv) {
  const pfad = LINIEN.map(([[a, b], [c, d]]) => `M${(a * S_).toFixed(1)} ${(b * S_).toFixed(1)}L${(c * S_).toFixed(1)} ${(d * S_).toFixed(1)}`).join('');
  const nr = new Map(paare.map((p, i) => [p.id, i + 1]));
  return `<svg class="pp-schema" viewBox="-14 -14 ${B * S_ + 28} ${L * S_ + 28}" role="group" aria-label="Spielfeld mit festen Punkten, Tor oben">
    <rect x="-14" y="-14" width="${B * S_ + 28}" height="${L * S_ + 28}" rx="10" fill="#ECE7E4"/>
    <path d="${pfad}" fill="none" stroke="#7F7672" stroke-width="1.6"/>
    <rect x="${(34 - 3.66) * S_}" y="-6" width="${7.32 * S_}" height="6" fill="none" stroke="#5E5652" stroke-width="1.6"/><rect x="${(34 - 3.66) * S_}" y="${L * S_}" width="${7.32 * S_}" height="6" fill="none" stroke="#5E5652" stroke-width="1.6"/>
    ${PUNKTE.map((p) => { const n = nr.get(p.id), on = aktiv === p.id; return `<g class="pp-pt${n ? ' gesetzt' : ''}${on ? ' aktiv' : ''}" data-pp="${p.id}" tabindex="0" role="button" aria-label="${esc(p.name)}${n ? `, Punkt ${n} gesetzt` : ''}"><title>${esc(p.name)}</title><circle cx="${p.x * S_}" cy="${p.y * S_}" r="${on ? 11 : 8}"/>${n ? `<text x="${p.x * S_}" y="${p.y * S_ + 4}">${n}</text>` : ''}</g>`; }).join('')}
  </svg>`;
}

/**
 * Öffnet den Dialog. bild = Daten-URL, bw/bh = Bildgröße in Pixeln, paare = bisherige Punkte.
 * Gibt eine Promise mit { paare, H } (übernommen), { weg: true } (Einpassung entfernt) oder null (abgebrochen) zurück.
 */
export function einpassen({ bild, bw, bh, paare = [] }) {
  return new Promise((fertig) => {
    let PA = paare.filter((p) => P[p.id]).map((p) => ({ ...p })), aktiv = null, drag = null, zuerst = true;
    const dlg = document.createElement('dialog');
    dlg.className = 'pp-dlg';
    document.body.appendChild(dlg);
    const ende = (wert) => { dlg.close(); dlg.remove(); fertig(wert); };
    const naechster = () => { const frei = PUNKTE.find((p) => !PA.some((q) => q.id === p.id) && p.id !== aktiv); return frei ? frei.id : null; };
    void naechster;

    function html() {
      const H = homographie(PA, bw, bh), g = guete(H, PA), verteilt = genugVerteilt(PA);
      const Hm = H && inv3(H);
      const sg = Hm && PA.length ? Math.sign(proj(Hm, P[PA[0].id].x, P[PA[0].id].y).w) || 1 : 1;
      const nr = new Map(PA.map((p, i) => [p.id, i + 1]));
      const status = PA.length < 4 ? `${PA.length} von mindestens 4 Punkten` : !H || !verteilt ? 'Die Punkte liegen fast auf einer Linie: nimm Punkte, die weiter auseinander liegen' : PA.length === 4 ? 'Passt rechnerisch genau. Ein 5. und 6. Punkt machen die Einpassung prüfbar.' : `Abweichung im Mittel ${g.mittel.toFixed(1).replace('.', ',')} m, höchstens ${g.max.toFixed(1).replace('.', ',')} m${g.ok ? '' : ': ein Punkt sitzt wohl falsch'}`;
      const ok = PA.length >= 4 && H && verteilt;
      return `<form method="dialog" class="pp">
        <header class="pp-kopf"><div><h2>Vorlage einpassen</h2><p class="note">${aktiv ? `Jetzt im Bild klicken: <b>${esc(P[aktiv].name)}</b>` : 'Erst einen Punkt im Feld rechts wählen, dann im Bild an genau diese Stelle klicken. Mindestens 4, besser 6 Punkte, möglichst weit auseinander. Gesetzte Punkte lassen sich im Bild verschieben.'}</p></div>
          <button type="button" class="ghost sm" data-pp-act="zu" aria-label="Schließen" title="Schließen (Esc)">✕</button></header>
        <div class="pp-grid">
          <div class="pp-bild${aktiv ? ' wartet' : ''}">
            <svg class="pp-img" viewBox="0 0 ${bw} ${bh}" preserveAspectRatio="xMidYMid meet">
              <image href="${bild}" x="0" y="0" width="${bw}" height="${bh}"/>
              ${ok && Hm ? `<path class="pp-lin" d="${linienImBild(Hm, sg)}"/>` : ''}
              ${PA.map((p) => `<g class="pp-mk${p.id === aktiv ? ' aktiv' : ''}" data-mk="${p.id}"><circle cx="${p.ix}" cy="${p.iy}" r="${Math.max(bw, bh) / 110}"/><line x1="${p.ix - Math.max(bw, bh) / 60}" y1="${p.iy}" x2="${p.ix + Math.max(bw, bh) / 60}" y2="${p.iy}"/><line x1="${p.ix}" y1="${p.iy - Math.max(bw, bh) / 60}" x2="${p.ix}" y2="${p.iy + Math.max(bw, bh) / 60}"/><text x="${p.ix + Math.max(bw, bh) / 70}" y="${p.iy - Math.max(bw, bh) / 70}">${nr.get(p.id)}</text></g>`).join('')}
            </svg>
            <div class="pp-lupe" hidden><svg viewBox="0 0 10 10"><image href="${bild}" x="0" y="0" width="${bw}" height="${bh}"/>${ok && Hm ? `<path class="pp-lin" d="${linienImBild(Hm, sg)}"/>` : ''}</svg><i></i></div>
          </div>
          <aside class="pp-seite">
            ${schemaSvg(PA, aktiv)}
            <ol class="pp-liste">${PA.map((p) => `<li><span>${esc(P[p.id].name)}</span><button type="button" class="link" data-pp-weg="${p.id}" aria-label="Punkt entfernen" title="Punkt entfernen">✕</button></li>`).join('')}</ol>
            <p class="note pp-status${PA.length >= 4 && !ok ? ' warn' : ''}">${status}</p>
            <div class="pp-acts">
              <button type="button" class="go narrow" data-pp-act="ok" ${ok ? '' : 'disabled'}>Übernehmen</button>
              ${PA.length ? '<button type="button" class="ghost sm" data-pp-act="leeren">Alle Punkte löschen</button>' : ''}
              ${paare.length ? '<button type="button" class="ghost sm" data-pp-act="weg" title="Einpassung entfernen, Bild wieder frei verschieben">Einpassung entfernen</button>' : ''}
            </div>
          </aside>
        </div></form>`;
    }
    function paint() { dlg.innerHTML = html(); bind(); }
    const imgPt = (e) => { const svg = dlg.querySelector('.pp-img'); const m = svg.getScreenCTM(); if (!m) return null; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }; };
    function lupe(e, p) {
      const l = dlg.querySelector('.pp-lupe'); if (!l) return;
      if (!p || p.x < 0 || p.y < 0 || p.x > bw || p.y > bh) { l.hidden = true; return; }
      const r = Math.max(bw, bh) / 28;
      l.hidden = false; l.querySelector('svg').setAttribute('viewBox', `${p.x - r} ${p.y - r} ${2 * r} ${2 * r}`);
      const box = dlg.querySelector('.pp-bild').getBoundingClientRect();
      const links = e.clientX - box.left > box.width / 2;
      l.style.left = links ? '12px' : ''; l.style.right = links ? '' : '12px';
    }
    function bind() {
      const svg = dlg.querySelector('.pp-img');
      svg.addEventListener('pointerdown', (e) => {
        const mk = e.target.closest('[data-mk]'), p = imgPt(e); if (!p) return;
        if (mk) { drag = mk.dataset.mk; aktiv = null; svg.setPointerCapture(e.pointerId); return; }
        if (!aktiv) return;
        if (p.x < 0 || p.y < 0 || p.x > bw || p.y > bh) return;
        PA = PA.filter((q) => q.id !== aktiv); PA.push({ id: aktiv, ix: p.x, iy: p.y }); aktiv = null; paint();
      });
      svg.addEventListener('pointermove', (e) => {
        const p = imgPt(e); lupe(e, p);
        if (!drag || !p) return;
        const q = PA.find((x) => x.id === drag); if (!q) return;
        q.ix = Math.max(0, Math.min(bw, p.x)); q.iy = Math.max(0, Math.min(bh, p.y));
        const g = svg.querySelector(`[data-mk="${drag}"]`);
        if (g) { const k = Math.max(bw, bh); g.querySelector('circle').setAttribute('cx', q.ix); g.querySelector('circle').setAttribute('cy', q.iy); const [l1, l2] = g.querySelectorAll('line'); l1.setAttribute('x1', q.ix - k / 60); l1.setAttribute('x2', q.ix + k / 60); l1.setAttribute('y1', q.iy); l1.setAttribute('y2', q.iy); l2.setAttribute('x1', q.ix); l2.setAttribute('x2', q.ix); l2.setAttribute('y1', q.iy - k / 60); l2.setAttribute('y2', q.iy + k / 60); const t = g.querySelector('text'); t.setAttribute('x', q.ix + k / 70); t.setAttribute('y', q.iy - k / 70); }
      });
      svg.addEventListener('pointerup', () => { if (drag) { drag = null; paint(); } });
      svg.addEventListener('pointerleave', () => { const l = dlg.querySelector('.pp-lupe'); if (l) l.hidden = true; });
    }
    dlg.addEventListener('click', (e) => {
      const pt = e.target.closest('[data-pp]');
      if (pt) { aktiv = aktiv === pt.dataset.pp ? null : pt.dataset.pp; paint(); return; }
      const w = e.target.closest('[data-pp-weg]');
      if (w) { PA = PA.filter((q) => q.id !== w.dataset.ppWeg); paint(); return; }
      const a = e.target.closest('[data-pp-act]'); if (!a) return;
      const act = a.dataset.ppAct;
      if (act === 'zu') ende(null);
      else if (act === 'leeren') { PA = []; aktiv = null; paint(); }
      else if (act === 'weg') ende({ weg: true });
      else if (act === 'ok') { const H = homographie(PA, bw, bh); if (H) ende({ paare: PA, H }); }
    });
    dlg.addEventListener('keydown', (e) => {
      const pt = e.target.closest && e.target.closest('[data-pp]');
      if (pt && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); aktiv = pt.dataset.pp; paint(); }
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); if (aktiv) { aktiv = null; paint(); } else ende(null); });
    paint();
    dlg.showModal();
    void zuerst;
  });
}

/** Welche Drittel zeigt das Bild? (für den Startausschnitt) Gibt Tiefenbereich in Metern zurück oder null. */
export function sichtbereich(H, bw, bh, paare = []) {
  if (!H) return null;
  const ref = paare[0] ? proj(H, paare[0].ix, paare[0].iy).w : 1, sg = Math.sign(ref) || 1;
  const ys = [];
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const q = proj(H, bw * i / 10, bh * j / 10); if (q.w * sg > 0 && q.x > -10 && q.x < B + 10 && q.y > -10 && q.y < L + 10) ys.push(q.y); }
  if (!ys.length) return null;
  return [Math.max(0, Math.min(...ys)), Math.min(L, Math.max(...ys))];
}

/** CSS-Transform fürs Bild unter der Zeichenfläche: Bild → Feld (H, Meter) → Rahmeneinheiten (pad + m·me) → Bildschirm (Box w × h zeigt Ausschnitt fr). */
export function bildTransform(H, { fr, w, h, me, pad, ref }) {
  const sx = w / fr.w, sy = h / fr.h;
  const S = [me * sx, 0, (pad - fr.x) * sx, 0, me * sy, (pad - fr.y) * sy, 0, 0, 1];
  return matrix3d(mul(S, H), ref);
}
export const feldlinienImBild = (Hm, s = 1) => linienImBild(Hm, s);
