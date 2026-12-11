// Export (Anforderungen v2, Abschnitt 12): Form als PNG und PDF, Einheit als PDF. Ein Layout für alles.
// Der Layout-Teil (contentOf, layoutForm, layoutUnit) ist rein und mit Node testbar. Gezeichnet wird auf einem Canvas,
// das PDF besteht aus diesen Seiten als JPEG (Text im PDF ist deshalb nicht markierbar, dafür sieht alles gleich aus).
import { diagramSVG, viewFrameOf, hasDiagram } from './pitchdraw.js';
import { loesungById } from '../data/loesungen.js';
import { coachingSicht } from './schema.js';
import { TEILE, METH, STAGES, GOALS, TF_PLAYERS } from './konst.js';

export const PAGE = { W: 1240, H: 1754, M: 72 };
/* Design D (W44): weißes Blatt, Inter, Rosé nur in der Zeichnung (Offensive). Phasen als getönte Kürzel-Kacheln wie in der App (css/tokens.css). */
const COL = { bg: '#FFFFFF', soft: '#F3F0EA', pitch: '#ECE7E4', line: '#E3DED5', ink: '#1E1E1E', ink2: '#4F4A45', mid: '#6B665E' };
export const PH = {
  warmup: { k: 'WU', bg: '#FBEFD9', ink: '#7A4E00' }, hinfuehrung: { k: 'HF', bg: '#DDF0EE', ink: '#0E6664' },
  main: { k: 'HT', bg: '#F9E1DC', ink: '#9A3522' }, cooldown: { k: 'AB', bg: '#E7E7FA', ink: '#3E4299' },
};
PH.abschluss = PH.cooldown;
const FONT = (w, s) => `${w} ${s}px Inter, system-ui, sans-serif`;
const SKIP = /^(Leichter|Schwerer|Szene)$/i;

/* ---------- Inhalt ---------- */
export function parseDescription(t) {
  const out = { intro: [], sec: [] }; let cur = null;
  for (const raw of String(t || '').split('\n')) {
    const l = raw.trim(); if (!l) continue;
    if (l.startsWith('## ')) { cur = { h: l.slice(3).trim(), items: [] }; out.sec.push(cur); }
    else if (cur) cur.items.push(l.replace(/^-\s+/, '')); else out.intro.push(l);
  }
  return out;
}
const plain = (s) => String(s || '').replace(/\*\*(.+?)\*\*/g, '$1');
const loadName = (d) => d.load || null;
/** Alles, was auf dem Blatt steht, als einfache Struktur. */
export function contentOf(d, { lookup = loesungById } = {}) {
  const ds = parseDescription(d.description);
  const coach = coachingSicht(d, lookup).haupt; // W29: nur die gewählten 2–3 (alte Formen: alle)
  const tags = [
    (TEILE.find((t) => t.id === d.part) || {}).name,
    loadName(d) ? `Belastung ${loadName(d)}` : '',
    ...(d.methods || []).map((m) => (METH.find((x) => x.id === m) || {}).name || m),
    d.spieler && d.spieler.feld ? `${d.spieler.feld} + ${d.spieler.tw || 0} TW` : (TF_PLAYERS.find((p) => p.id === d.players) || {}).label ? `Spieler ${(TF_PLAYERS.find((p) => p.id === d.players) || {}).label}` : '',
    d.stufe ? `Stufe ${d.stufe} · ${STAGES[d.stufe - 1].short}` : '',
  ].filter(Boolean);
  const sections = ds.sec.filter((s) => !SKIP.test(s.h) && !(coach.length && /^Coachingpunkte$/i.test(s.h))).map((s) => ({ h: s.h, items: s.items.map((t) => ({ runs: [{ t: plain(t), w: 400 }] })) }));
  if (coach.length) {
    const block = { h: 'Coachingpunkte', items: coach.map(({ l, warum }) => ({ runs: [{ t: l.name + ' ', w: 800 }, ...(warum ? [{ t: warum + ' ', w: 600 }] : []), { t: l.text + (l.seite ? ' · ' + l.seite : ''), w: 400 }] })) };
    let at = -1; sections.forEach((s, i) => { if (/^(Organisation|Ablauf|Regeln)$/i.test(s.h)) at = i; });
    sections.splice(at + 1, 0, block);
  }
  const quelle = /^https?:\/\//.test(d.source || '') ? (() => { try { return new URL(d.source).host; } catch (e) { return d.source; } })() : d.source || '';
  return { title: d.title || 'Trainingsform', teil: d.part || null, tags, intro: ds.intro.join(' '), sections, foot: [d.author, quelle].filter(Boolean).join(' · ') };
}

/* ---------- Umbruch ---------- */
/** runs: [{t, w}] → Zeilen aus {t, w, x}-Stücken. measure(font, text) → Breite in px. */
export function wrapRuns(runs, size, maxW, measure, indent = 0) {
  const words = [];
  for (const r of runs) for (const w of String(r.t).split(/(\s+)/).filter((x) => x !== '')) words.push({ t: w, w: r.w });
  const lines = []; let line = [], x = indent;
  for (const wd of words) {
    const wid = measure(FONT(wd.w, size), wd.t);
    if (/^\s+$/.test(wd.t)) { if (line.length) { line.push({ t: ' ', w: wd.w, x }); x += wid; } continue; }
    if (x + wid > maxW && line.length) { while (line.length && line[line.length - 1].t === ' ') line.pop(); lines.push(line); line = []; x = indent; }
    line.push({ t: wd.t, w: wd.w, x }); x += wid;
  }
  while (line.length && line[line.length - 1].t === ' ') line.pop();
  if (line.length) lines.push(line);
  return lines;
}

/* ---------- Seitenfluss ---------- */
class Flow {
  constructor({ infinite = false, kicker = '', footTitle = '' } = {}) { this.infinite = infinite; this.pages = []; this.kicker = kicker; this.footTitle = footTitle; this.newPage(); }
  get bottom() { return PAGE.H - PAGE.M - 36; }
  newPage() {
    this.pages.push({ ops: [{ k: 'text', x: PAGE.M, y: 52, txt: '2v1 Werkstatt', font: FONT(700, 20), color: COL.mid }, { k: 'rect', x: PAGE.M, y: 66, w: PAGE.W - 2 * PAGE.M, h: 2, fill: COL.line }] });
    this.y = PAGE.M + 24;
  }
  get page() { return this.pages[this.pages.length - 1]; }
  need(h) { if (!this.infinite && this.y + h > this.bottom) this.newPage(); }
  add(op) { this.page.ops.push(op); }
}

function drawingBox(d, maxW, maxH) {
  const fr = d && hasDiagram(d) ? viewFrameOf(d.diagram) : null;
  if (!fr) return null;
  const ar = fr.w / fr.h; let w = maxW, h = w / ar;
  if (h > maxH) { h = maxH; w = h * ar; }
  return { w: Math.round(w), h: Math.round(h) };
}

/** Eine Formseite (oder mehrere). kicker = Zeile über dem Titel, z. B. „Hauptteil · 15 Min“. */
/** Kürzel-Kachel (WU/HF/HT/AB) an x, y; gibt die Breite zurück. */
function kachel(f, teil, x, y, h = 40) {
  const p = PH[teil]; if (!p) return 0;
  const w = Math.round(h * 1.3);
  f.add({ k: 'rect', x, y, w, h, r: Math.round(h / 4.5), fill: p.bg });
  f.add({ k: 'text', x: x + w / 2, y: y + Math.round(h * 0.68), txt: p.k, font: FONT(700, Math.round(h * 0.45)), color: p.ink, align: 'center' });
  return w;
}
export function layoutForm(d, measure, { infinite = false, kicker = '', flow = null, lookup = loesungById } = {}) {
  const c = contentOf(d, { lookup });
  const f = flow || new Flow({ infinite, kicker, footTitle: c.title });
  const CW = PAGE.W - 2 * PAGE.M;
  if (kicker) {
    f.need(44); const kw = kachel(f, c.teil, PAGE.M, f.y, 34);
    f.add({ k: 'text', x: PAGE.M + (kw ? kw + 14 : 0), y: f.y + 25, txt: kicker, font: FONT(600, 23), color: COL.ink2 }); f.y += 50;
  }
  const tl = wrapRuns([{ t: c.title, w: 700 }], 52, CW, measure);
  f.need(tl.length * 62 + 20);
  tl.forEach((l, i) => f.add({ k: 'runs', x: PAGE.M, y: f.y + 46 + i * 62, runs: l, size: 52, color: COL.ink }));
  f.y += tl.length * 62 + 14;
  if (c.tags.length) {
    let x = PAGE.M; f.need(60);
    const teilName = c.teil ? (TEILE.find((t) => t.id === c.teil) || {}).name : '';
    for (const t of c.tags) {
      const ph = t === teilName ? PH[c.teil] : null;
      const kw = ph ? Math.round(26 * 1.3) + 10 : 0;
      const w = Math.ceil(measure(FONT(600, 22), t)) + 32 + kw;
      if (x + w > PAGE.W - PAGE.M) { x = PAGE.M; f.y += 52; f.need(52); }
      f.add({ k: 'rect', x, y: f.y, w, h: 40, r: 10, fill: ph ? COL.bg : COL.soft });
      if (ph) { f.add({ k: 'rect', x: x + 0.5, y: f.y + 0.5, w: w - 1, h: 39, r: 10, stroke: COL.line }); kachel(f, c.teil, x + 8, f.y + 7, 26); }
      f.add({ k: 'text', x: x + 16 + kw, y: f.y + 28, txt: t, font: FONT(600, 22), color: COL.ink2 });
      x += w + 10;
    }
    f.y += 64;
  }
  if (c.intro) {
    const ls = wrapRuns([{ t: c.intro, w: 600 }], 27, CW, measure); f.need(ls.length * 40 + 10);
    ls.forEach((l, i) => f.add({ k: 'runs', x: PAGE.M, y: f.y + 30 + i * 40, runs: l, size: 27, color: COL.ink2 })); f.y += ls.length * 40 + 16;
  }
  const box = drawingBox(d, CW, 640);
  if (box) {
    f.need(box.h + 30);
    f.add({ k: 'rect', x: PAGE.M, y: f.y, w: CW, h: box.h, r: 20, fill: COL.pitch });
    f.add({ k: 'img', x: PAGE.M + Math.round((CW - box.w) / 2), y: f.y, w: box.w, h: box.h, key: 'drawing', clip: 20 });
    f.y += box.h + 34;
  }
  for (const s of c.sections) {
    f.need(70 + 40); f.add({ k: 'rect', x: PAGE.M, y: f.y, w: CW, h: 2, fill: COL.line }); f.add({ k: 'text', x: PAGE.M, y: f.y + 44, txt: s.h, font: FONT(700, 29), color: COL.ink }); f.y += 62;
    for (const it of s.items) {
      const ls = wrapRuns(it.runs, 26, CW - 34, measure, 0);
      f.need(ls.length * 38 + 8);
      f.add({ k: 'text', x: PAGE.M + 2, y: f.y + 28, txt: '•', font: FONT(700, 26), color: COL.mid });
      ls.forEach((l, i) => f.add({ k: 'runs', x: PAGE.M + 34, y: f.y + 28 + i * 38, runs: l, size: 26, color: COL.ink }));
      f.y += ls.length * 38 + 8;
    }
    f.y += 16;
  }
  if (!flow) finish(f, c.foot);
  return { flow: f, content: c };
}
function finish(f, foot) {
  const n = f.pages.length;
  const H = f.infinite ? Math.ceil(f.y + 60 + PAGE.M / 2) : PAGE.H;
  f.pages.forEach((p, i) => {
    p.h = H;
    p.ops.push({ k: 'rect', x: PAGE.M, y: H - 66, w: PAGE.W - 2 * PAGE.M, h: 2, fill: COL.line });
    p.ops.push({ k: 'text', x: PAGE.M, y: H - 34, txt: foot || '', font: FONT(500, 20), color: COL.mid });
    if (n > 1) p.ops.push({ k: 'text', x: PAGE.W - PAGE.M, y: H - 34, txt: `${i + 1} / ${n}`, font: FONT(500, 20), color: COL.mid, align: 'right' });
  });
}

/** Einheit: Übersichtsseite plus je Form eine Formseite. */
export function layoutUnit(u, drillOf, measure, { lookup = loesungById } = {}) {
  const BL = [['warmup', 'Warm-up'], ['hinfuehrung', 'Hinführung'], ['main', 'Hauptteil'], ['abschluss', 'Abschluss']];
  const f = new Flow({ footTitle: u.titel || 'Einheit' });
  const CW = PAGE.W - 2 * PAGE.M;
  const goal = (GOALS.find((g) => g[0] === u.wozu) || [, ''])[1];
  const min = (b) => (b.items || []).filter((i) => drillOf(i.drillId)).reduce((s, i) => s + (+i.min || 0), 0); // gelöschte Formen zählen nicht
  const total = (u.blocks || []).reduce((s, b) => s + min(b), 0);
  const tl = wrapRuns([{ t: u.titel || goal || 'Einheit', w: 700 }], 58, CW, measure);
  tl.forEach((l, i) => f.add({ k: 'runs', x: PAGE.M, y: f.y + 54 + i * 68, runs: l, size: 58, color: COL.ink })); f.y += tl.length * 68 + 14;
  const meta = [goal ? `Wozu: ${goal}` : '', `${u.spieler || 0} Feldspieler + ${u.tw || 0} TW`, `${total} / ${u.dauer || 0} Min`].filter(Boolean).join('   ·   ');
  f.add({ k: 'text', x: PAGE.M, y: f.y + 30, txt: meta, font: FONT(600, 26), color: COL.mid }); f.y += 56;
  if (u.notiz) { const ls = wrapRuns([{ t: u.notiz, w: 400 }], 26, CW, measure); ls.forEach((l, i) => f.add({ k: 'runs', x: PAGE.M, y: f.y + 28 + i * 38, runs: l, size: 26, color: COL.ink2 })); f.y += ls.length * 38 + 20; }
  f.y += 10;
  const rows = [];
  for (const [id, name] of BL) {
    const b = (u.blocks || []).find((x) => x.id === id) || { items: [] };
    if (!b.items.length) continue;
    f.need(150);
    const kw = kachel(f, id, PAGE.M, f.y + 4, 40);
    f.add({ k: 'text', x: PAGE.M + kw + 16, y: f.y + 34, txt: name, font: FONT(700, 29), color: COL.ink });
    f.add({ k: 'text', x: PAGE.W - PAGE.M, y: f.y + 34, txt: `${min(b)} Min`, font: FONT(600, 26), color: COL.mid, align: 'right' }); f.y += 64;
    for (const it of b.items) {
      const d = drillOf(it.drillId); if (!d) continue;
      f.need(150); f.add({ k: 'rect', x: PAGE.M, y: f.y - 10, w: CW, h: 2, fill: COL.line });
      const box = drawingBox(d, 160, 128);
      if (box) { f.add({ k: 'rect', x: PAGE.M, y: f.y, w: 160, h: 128, r: 16, fill: COL.pitch }); f.add({ k: 'img', x: PAGE.M + Math.round((160 - box.w) / 2), y: f.y + Math.round((128 - box.h) / 2), w: box.w, h: box.h, key: 'drill:' + it.drillId, clip: 12 }); }
      const c = contentOf(d, { lookup });
      const tagsOhneTeil = c.tags.filter((t) => t !== (TEILE.find((x) => x.id === d.part) || {}).name); // der Teil steht schon im Blockkopf
      const tls = wrapRuns([{ t: c.title, w: 800 }], 30, CW - 160 - 40 - 130, measure);
      tls.forEach((l, i) => f.add({ k: 'runs', x: PAGE.M + 184, y: f.y + 38 + i * 38, runs: l, size: 30, color: COL.ink }));
      f.add({ k: 'text', x: PAGE.M + 184, y: f.y + 38 + tls.length * 38 + 10, txt: tagsOhneTeil.slice(0, 4).join('  ·  '), font: FONT(500, 22), color: COL.mid });
      f.add({ k: 'text', x: PAGE.W - PAGE.M, y: f.y + 38, txt: `${+it.min || 0} Min`, font: FONT(700, 28), color: COL.ink, align: 'right' });
      f.y += 152; rows.push({ id: it.drillId, name, teil: id === 'abschluss' ? 'cooldown' : id, min: +it.min || 0 });
    }
    f.y += 10;
  }
  finish(f, u.titel || '');
  const pages = [...f.pages];
  for (const r of rows) {
    const d = drillOf(r.id); if (!d) continue;
    const { flow } = layoutForm({ ...d, part: r.teil || d.part }, measure, { kicker: `${r.name} · ${r.min} Min`, lookup });
    flow.pages.forEach((pg) => { pg.formId = r.id; });
    pages.push(...flow.pages);
  }
  return { pages, rows };
}

/* ---------- Zeichnen (nur im Browser) ---------- */
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
export function drawPage(ctx, page, images) {
  ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, PAGE.W, page.h || PAGE.H);
  for (const o of page.ops) {
    if (o.k === 'rect' && o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = 2; roundRect(ctx, o.x, o.y, o.w, o.h, o.r || 0); ctx.stroke(); }
    else if (o.k === 'rect') { ctx.fillStyle = o.fill; if (o.r) { roundRect(ctx, o.x, o.y, o.w, o.h, o.r); ctx.fill(); } else ctx.fillRect(o.x, o.y, o.w, o.h); }
    else if (o.k === 'text') { ctx.font = o.font; ctx.fillStyle = o.color; ctx.textAlign = o.align || 'left'; ctx.fillText(o.txt, o.x, o.y); ctx.textAlign = 'left'; }
    else if (o.k === 'runs') { ctx.textAlign = 'left'; ctx.fillStyle = o.color; for (const r of o.runs) { ctx.font = FONT(r.w, o.size); ctx.fillText(r.t, o.x + r.x, o.y); } }
    else if (o.k === 'img') { const im = images[o.key]; if (im) { ctx.save(); roundRect(ctx, o.x, o.y, o.w, o.h, o.clip || 0); ctx.clip(); ctx.drawImage(im, o.x, o.y, o.w, o.h); ctx.restore(); } }
  }
}
function svgToImage(svg, w, h) {
  return new Promise((res, rej) => {
    const src = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `).replace(/class="[^"]*"/, '');
    const im = new Image(); im.onload = () => res(im); im.onerror = rej;
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
  });
}
async function imagesFor(ops, drawingOf) {
  const out = {};
  for (const o of ops) {
    if (o.k !== 'img' || out[o.key] !== undefined) continue;
    const d = drawingOf(o.key); out[o.key] = null;
    if (d && hasDiagram(d)) { try { out[o.key] = await svgToImage(diagramSVG(d.diagram), Math.round(o.w * 2), Math.round(o.h * 2)); } catch (e) { out[o.key] = null; } }
  }
  return out;
}
async function fontsReady() { try { await Promise.all([400, 600, 700, 800].map((w) => document.fonts.load(`${w} 24px Inter`))); } catch (e) { /* Systemschrift */ } }
function measurer() { const c = document.createElement('canvas').getContext('2d'); return (font, text) => { c.font = font; return c.measureText(text).width; }; }
const toBlob = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));

async function renderPages(pages, drawingOf, type, q) {
  const outs = [];
  for (const p of pages) {
    const c = document.createElement('canvas'); c.width = PAGE.W; c.height = p.h || PAGE.H;
    drawPage(c.getContext('2d'), p, await imagesFor(p.ops, drawingOf));
    outs.push(c);
  }
  return outs;
}

/* ---------- Öffentliche Funktionen ---------- */
export async function formPng(d) {
  await fontsReady();
  const { flow } = layoutForm(d, measurer(), { infinite: true });
  const [c] = await renderPages(flow.pages, () => d);
  return toBlob(c, 'image/png');
}
let jspdfP = null;
function loadJsPDF() {
  if (window.jspdf) return Promise.resolve(window.jspdf);
  if (!jspdfP) jspdfP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'; s.onload = () => res(window.jspdf); s.onerror = () => rej(new Error('jsPDF nicht erreichbar')); document.head.appendChild(s); });
  return jspdfP;
}
async function pdfFrom(canvases) {
  const { jsPDF } = await loadJsPDF();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  canvases.forEach((c, i) => { if (i) doc.addPage(); doc.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297); });
  return doc.output('blob');
}
export async function formPdf(d) {
  await fontsReady();
  const { flow } = layoutForm(d, measurer());
  return pdfFrom(await renderPages(flow.pages, () => d));
}
export async function unitPdf(u, drillOf) {
  await fontsReady();
  const { pages } = layoutUnit(u, drillOf, measurer());
  const canvases = [];
  for (const p of pages) {
    const c = document.createElement('canvas'); c.width = PAGE.W; c.height = p.h || PAGE.H;
    const own = p.formId ? drillOf(p.formId) : null;
    drawPage(c.getContext('2d'), p, await imagesFor(p.ops, (key) => (key === 'drawing' ? own : key.startsWith('drill:') ? drillOf(key.slice(6)) : null)));
    canvases.push(c);
  }
  return pdfFrom(canvases);
}
export const dateiname = (t, ext) => (String(t || 'form').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'form') + '.' + ext;
