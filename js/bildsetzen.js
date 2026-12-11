// „Im Bild setzen“ (11.12.2026): Nach dem Einpassen zeichnet Luca direkt im Original-Screenshot (TV-Perspektive).
// Feldlinien liegen perspektivisch darüber, jeder Klick wird über die Homographie in Feldmeter umgerechnet und landet als
// Element in der normalen Zeichnung (Raster, Tor oben). So bleibt das Bild scharf, und die Maße stimmen trotzdem.
import { esc } from './ctx.js';
import { U, DG_COLORS, TW_COLOR, normDrittel, diagramSVG } from './pitchdraw.js';
import { proj, inv3, feldlinienImBild } from './passpunkte.js';

const PAD = 6;
const zuR = (m) => Math.round((PAD + m * U) * 100) / 100; // Meter → Rahmeneinheiten
const zuM = (r) => (r - PAD) / U;
const drittelVon = (ym) => (ym < 35 ? 'tor' : ym < 70 ? 'uebergang' : 'aufbau');
const WERKZEUGE = [
  { id: 'select', name: 'Auswählen und verschieben', key: 'V' },
  { id: 'p-pink', name: 'Spieler OFF', key: '1', c: 'pink' },
  { id: 'p-white', name: 'Spieler DEF', key: '2', c: 'white' },
  { id: 'p-amber', name: 'Spieler N', key: '3', c: 'amber' },
  { id: 'tw', name: 'Torhüter', key: 'W' },
  { id: 'ball', name: 'Ball', key: 'B' },
  { id: 'cone', name: 'Hütchen', key: 'H' },
  { id: 'goal', name: 'Tor groß (auf die Torlinie)', key: 'T' },
  { id: 'mini', name: 'Minitor', key: 'M' },
];
const SETZBAR = ['p', 'ball', 'cone', 'goal', 'small', 'mini'];

/**
 * host: Element. opts: { bild, bw, bh, H (Bild → Meter), paare, dg (Zeichnung, wird verändert), onChange(dg) }.
 * Gibt { destroy } zurück.
 */
export function mountBildSetzen(host, { bild, bw, bh, H, paare = [], dg, onChange = () => {} }) {
  const Hm = inv3(H);
  const p0 = paare[0];
  const sgBild = p0 ? Math.sign(proj(H, p0.ix, p0.iy).w) || 1 : 1; // Vorzeichen für Punkte vor der Kamera
  const sgFeld = Hm && p0 ? Math.sign(proj(Hm, proj(H, p0.ix, p0.iy).x, proj(H, p0.ix, p0.iy).y).w) || 1 : 1;
  let tool = 'p-pink', sel = null, drag = null, vb = { x: 0, y: 0, w: bw, h: bh }, pan = null;
  const hist = [];
  const K = Math.max(bw, bh);
  const snap = () => { hist.push(JSON.stringify(dg.items)); if (hist.length > 60) hist.shift(); };

  host.innerHTML = `<div class="bs">
    <div class="bs-bar" role="toolbar" aria-label="Im Bild setzen">
      ${WERKZEUGE.map((w) => `<button type="button" class="bs-b bs-t" data-bt="${w.id}" title="${esc(w.name)} · Taste ${w.key}" aria-label="${esc(w.name)}">${knopf(w)}</button>`).join('')}
      <span class="bs-sp"></span>
      <button type="button" class="bs-b" data-ba="undo" title="Rückgängig · Strg/⌘+Z" aria-label="Rückgängig"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button>
      <button type="button" class="bs-b" data-ba="del" title="Ausgewähltes löschen · Entf" aria-label="Löschen"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>
      <button type="button" class="ghost sm" data-ba="zoom0" title="Ganzes Bild zeigen">Ganzes Bild</button>
    </div>
    <div class="bs-bild"><svg class="bs-svg" preserveAspectRatio="xMidYMid meet"></svg></div>
    <p class="dg-hint bs-hint" aria-live="polite"></p>
  </div>`;
  const svg = host.querySelector('.bs-svg'), hint = host.querySelector('.bs-hint');
  const linien = feldlinienImBild(Hm, sgFeld);

  function knopf(w) {
    if (w.c) return `<span class="dg-pl" style="background:${DG_COLORS[w.c]}"></span><small>${{ pink: 'OFF', white: 'DEF', amber: 'N' }[w.c]}</small>`;
    if (w.id === 'tw') return `<span class="dg-pl" style="background:${TW_COLOR}"></span><small>TW</small>`;
    const I = {
      select: '<path d="M6 3l12 9-5.5 1.2L16 20l-2.6 1.2-3-6.6L6 18z"/>',
      ball: '<circle cx="12" cy="12" r="7.5"/><path d="M12 9l2.9 2.1-1.1 3.4h-3.6l-1.1-3.4z" fill="currentColor"/>',
      cone: '<path d="M12 5l7 13H5z" fill="currentColor"/>',
      goal: '<path d="M2 17V7h20v10"/><path d="M2 17h20" stroke-width="3"/><path d="M7 7v10M12 7v10M17 7v10" stroke-width="1"/>',
      mini: '<path d="M8.5 17v-4h7v4"/><path d="M8 17h8" stroke-width="3"/>',
    };
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[w.id]}</svg>`;
  }
  /** Element (Rahmeneinheiten) → Bildpunkt; null, wenn hinter der Kamera. */
  const imBild = (it) => { const q = proj(Hm, zuM(it.x), zuM(it.y)); return q.w * sgFeld > 0 ? q : null; };
  /** Bildpunkt → Meter; null außerhalb des Felds oder hinter dem Horizont. */
  const aufsFeld = (x, y) => { const q = proj(H, x, y); if (q.w * sgBild <= 0 || q.x < -6 || q.x > 74 || q.y < -6 || q.y > 111) return null; return q; };
  const pt = (e) => { const m = svg.getScreenCTM(); if (!m) return null; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return { x: p.x, y: p.y }; };

  function itemSvg(it, i) {
    const q = imBild(it); if (!q || q.x < -K || q.x > bw + K || q.y < -K || q.y > bh + K) return '';
    const on = sel === i ? ' on' : '';
    const r = Math.min(vb.w, vb.h * 1.6) / 95;
    if (it.t === 'p') {
      const col = it.s === 3 ? TW_COLOR : DG_COLORS[it.c] || DG_COLORS.pink;
      return `<g class="bs-it${on}" data-bi="${i}"><ellipse cx="${q.x}" cy="${q.y + r * 0.2}" rx="${r * 1.05}" ry="${r * 0.55}" fill="#000" opacity=".25"/><circle cx="${q.x}" cy="${q.y - r * 0.9}" r="${r}" fill="${col}" stroke="#fff" stroke-width="${r * 0.22}"/><line x1="${q.x}" y1="${q.y - r * 0.1}" x2="${q.x}" y2="${q.y}" stroke="#fff" stroke-width="${r * 0.2}"/></g>`;
    }
    if (it.t === 'ball') return `<g class="bs-it${on}" data-bi="${i}"><circle cx="${q.x}" cy="${q.y}" r="${r * 0.55}" fill="#fff" stroke="#2F2A2D" stroke-width="${r * 0.18}"/></g>`;
    if (it.t === 'cone') return `<g class="bs-it${on}" data-bi="${i}"><path d="M${q.x} ${q.y - r * 1.1}L${q.x + r * 0.6} ${q.y}H${q.x - r * 0.6}Z" fill="#E7A33E" stroke="#fff" stroke-width="${r * 0.14}"/></g>`;
    // Tore: Breite perspektivisch aus zwei Feldpunkten
    const breite = it.t === 'goal' ? 7.32 : it.t === 'small' ? 5 : 2;
    const a = proj(Hm, zuM(it.x) - breite / 2, zuM(it.y)), b = proj(Hm, zuM(it.x) + breite / 2, zuM(it.y));
    if (a.w * sgFeld <= 0 || b.w * sgFeld <= 0) return '';
    return `<g class="bs-it${on}" data-bi="${i}"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#fff" stroke-width="${r * 0.45}" stroke-linecap="round"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#2F2A2D" stroke-width="${r * 0.18}" stroke-linecap="round"/></g>`;
  }
  function paint() {
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    svg.innerHTML = `<image href="${bild}" x="0" y="0" width="${bw}" height="${bh}"/><path class="bs-lin" d="${linien}"/>`
      + dg.items.map((it, i) => (SETZBAR.includes(it.t) ? itemSvg(it, i) : '')).join('');
    host.querySelectorAll('[data-bt]').forEach((b) => b.classList.toggle('on', b.dataset.bt === tool));
    host.querySelector('[data-ba="del"]').disabled = sel == null;
    host.querySelector('[data-ba="undo"]').disabled = !hist.length;
    svg.dataset.tool = tool;
    hint.textContent = sel != null ? 'Ziehen verschiebt, Entf löscht. Mausrad zoomt ins Bild.' : tool === 'select' ? 'Klick wählt aus, ziehen verschiebt. Auf freier Fläche ziehen bewegt den Bildausschnitt, Mausrad zoomt.'
      : 'Klick ins Bild setzt an genau dieser Stelle auf dem Feld (bei Spielern: wo die Füße stehen). Mausrad zoomt ins Bild.';
  }
  const geaendert = () => { onChange(dg); paint(); };
  function setze(q) {
    const it = tool.startsWith('p-') ? { t: 'p', c: tool.slice(2), s: 2 } : tool === 'tw' ? { t: 'p', c: 'white', s: 3 } : { t: tool };
    if (it.t === 'p') { dg.seq = (dg.seq || 0) + 1; it.n = dg.seq; }
    if (it.t === 'cone') it.c = 'amber';
    let ym = q.y;
    if (it.t === 'goal' || it.t === 'mini') { if (it.t === 'goal') ym = q.y < 52.5 ? 0 : 105; it.r = q.y < 52.5 ? 0 : 180; }
    it.x = zuR(Math.max(0, Math.min(68, q.x))); it.y = zuR(Math.max(0, Math.min(105, ym)));
    snap(); dg.items.push(it);
    // Raster-Ausschnitt um das Drittel erweitern, in dem gesetzt wurde
    if (dg.v === 2 && dg.field === 'raster') dg.drittel = normDrittel([...(dg.drittel || []), drittelVon(ym)]);
    sel = null; geaendert();
  }
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const p = pt(e); if (!p) return;
    const hit = e.target.closest('[data-bi]');
    if (hit) { sel = +hit.dataset.bi; snap(); drag = { i: sel, moved: false }; svg.setPointerCapture(e.pointerId); paint(); return; }
    if (tool === 'select') { sel = null; pan = { x: e.clientX, y: e.clientY, vb: { ...vb } }; svg.setPointerCapture(e.pointerId); paint(); return; }
    const q = aufsFeld(p.x, p.y); if (!q) { hint.textContent = 'Dort liegt kein Spielfeld (außerhalb oder über dem Horizont).'; return; }
    setze(q);
  });
  svg.addEventListener('pointermove', (e) => {
    if (pan) { const r = svg.getBoundingClientRect(), k = Math.max(vb.w / r.width, vb.h / r.height); vb.x = pan.vb.x - (e.clientX - pan.x) * k; vb.y = pan.vb.y - (e.clientY - pan.y) * k; paint(); return; }
    if (!drag) return;
    const p = pt(e); if (!p) return;
    const q = aufsFeld(p.x, p.y); if (!q) return;
    const it = dg.items[drag.i];
    it.x = zuR(Math.max(0, Math.min(68, q.x))); if (it.t !== 'goal') it.y = zuR(Math.max(0, Math.min(105, q.y)));
    drag.moved = true; paint();
  });
  const ende = () => {
    if (pan) { pan = null; return; }
    if (!drag) return;
    if (!drag.moved) hist.pop();
    else { const it = dg.items[drag.i]; if (dg.v === 2 && dg.field === 'raster') dg.drittel = normDrittel([...(dg.drittel || []), drittelVon(zuM(it.y))]); onChange(dg); }
    drag = null; paint();
  };
  svg.addEventListener('pointerup', ende);
  svg.addEventListener('pointercancel', ende);
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = pt(e); if (!p) return;
    const f = Math.exp(e.deltaY * 0.0015), w = Math.max(bw / 12, Math.min(bw, vb.w * f)), h = w * bh / bw;
    vb = { x: p.x - (p.x - vb.x) * (w / vb.w), y: p.y - (p.y - vb.y) * (h / vb.h), w, h };
    if (w >= bw) vb = { x: 0, y: 0, w: bw, h: bh };
    paint();
  }, { passive: false });
  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bt]'); if (b) { tool = b.dataset.bt; sel = null; paint(); return; }
    const a = e.target.closest('[data-ba]'); if (!a) return;
    if (a.dataset.ba === 'zoom0') { vb = { x: 0, y: 0, w: bw, h: bh }; paint(); }
    if (a.dataset.ba === 'del') loesche();
    if (a.dataset.ba === 'undo') rueck();
  });
  function loesche() { if (sel == null) return; snap(); dg.items.splice(sel, 1); sel = null; geaendert(); }
  function rueck() { if (!hist.length) return; dg.items = JSON.parse(hist.pop()); sel = null; geaendert(); }
  const KEY = Object.fromEntries(WERKZEUGE.map((w) => [w.key.toLowerCase(), w.id]));
  const onKey = (e) => {
    if (!host.isConnected || !host.getClientRects().length) return;
    const t = e.target && e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || document.querySelector('dialog[open]')) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); rueck(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { if (sel != null) { e.preventDefault(); loesche(); } return; }
    if (e.key === 'Escape') { sel = null; tool = 'select'; paint(); return; }
    const id = KEY[e.key.toLowerCase()]; if (id) { e.preventDefault(); tool = id; sel = null; paint(); }
  };
  document.addEventListener('keydown', onKey, true);
  paint();
  return { destroy: () => document.removeEventListener('keydown', onKey, true), vorschau: () => diagramSVG(dg, 'dg-view') };
}
