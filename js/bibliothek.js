// Reiter „Bibliothek“ (Anforderungen v2, Abschnitt 7): alle Formen, Suche, fünf Filter, Status, Reihen als Gruppe, Detail.
import { esc, toast, assetUrl, saveFile } from './ctx.js';
import { formPng, formPdf, dateiname } from './export.js';
import { icon } from './icons.js';
import { subscribe } from './db.js';
import { diagramSVG, hasDiagram, mountDrawEditor, toRaster } from './pitchdraw.js';
import { mountFeldschema, raumText as raumLabel } from './feldschema.js';
import { validateForm, SPUREN, DRITTEL, coachingSicht } from './schema.js';
import { loesungById, loesungenFor } from '../data/loesungen.js';
import { patchForm } from './formspeichern.js';
import { mdHtml } from './bauen.js';
import { erfahrung } from './rueckblick.js';
import { methIcon, extraIcon, teilKachel } from './piktos.js';
import { obsidianLink, notizFuer, quellenLink } from './wissen-daten.js';
import { TEILE, LOADS, METH, TF_PARTS, TF_PLAYERS, SIT_NAMEN, STAGES, DEF } from './konst.js';
import { loadOf, triedOf } from './formdaten.js';
import { oeffneVariieren, initVariieren } from './variieren.js';
import { parseSuche, passtSpieler, kritLabel } from './schnellsuche.js';
import { abnahmeOf, durchOf, zeichnungOffen, freigabePatch, zuruecknehmenPatch, zeichnungPatch, DURCH } from './abnahme.js';

let warteAuf = null; // W38: nach dem Speichern einer Variante öffnen, sobald sie in der Liste ist
let root = null, DR = [], dlg = null, cur = null, ED = null, editDesc = false, drawMode = false, einordOffen = false;
/* Design D (W43): breite Ansicht = Liste links, Form rechts (pane statt Dialog) */
let pane = null;
const breit = () => typeof matchMedia === 'function' && matchMedia('(min-width: 1100px)').matches;
const box = () => (breit() ? paneEl() : dlgEl());
const PH_K = { warmup: 'WU', hinfuehrung: 'HF', main: 'HT', cooldown: 'AB' };
const ZEILEN = { abn: 'Abnahme', fav: 'Favoriten', teil: 'Teil der Einheit', load: 'Belastung', meth: 'Methodik', players: 'Spielerzahl', status: 'Status' };
const LEER = { q: '', abn: null, fav: null, teil: null, load: null, meth: null, players: null, status: null, sit: null, stufe: null, min: null, max: null };
const F = { ...LEER };
const KRIT = ['abn', 'fav', 'teil', 'load', 'meth', 'players', 'status', 'sit', 'stufe', 'min', 'max'];
const nAktivF = () => KRIT.filter((k) => F[k] != null && !(k === 'max' && F.min != null)).length;
/* Favoriten-Stern an Formen (W31), gleiche Form wie der Stern an Regeln (W30). Feld fav: true an der Form. */
const stern = (an, gr = 20) => `<svg width="${gr}" height="${gr}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="${an ? 'var(--acc)' : 'none'}" stroke="${an ? 'var(--acc-ink)' : 'var(--mid)'}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const sternBtn = (d, cls) => `<button type="button" class="${cls}${d.fav ? ' an' : ''}" data-fav="${esc(d.id)}" aria-pressed="${!!d.fav}" aria-label="${d.fav ? 'Favorit entfernen' : 'Als Favorit markieren'}" title="${d.fav ? 'Favorit entfernen' : 'Als Favorit markieren'}">${stern(d.fav)}</button>`;

const IC = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  entwurf: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  erprobt: '<path d="M7 11v9H4v-9zM7 11l4-7c1.5 0 2.5 1 2.2 2.6L12.6 10H19a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7"/>',
  nacharbeit: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>',
  pruefen: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  zeichnung: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M3 3l18 18"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.8.3 5 2.6 5 5.8"/>',
};
const STATUS = [
  { id: 'entwurf', name: 'Entwurf' },
  { id: 'erprobt', name: 'erprobt' },
  { id: 'nacharbeit', name: 'Nacharbeit' },
];
export const statusOf = (d) => (STATUS.some((s) => s.id === d.status) ? d.status : triedOf(d) ? 'erprobt' : 'entwurf');
/* Abnahme (11.12.): offen = von der KI erstellt, noch nicht von Luca freigegeben; zeichnung = Zeichnung offen */
const ABN = [
  { id: 'offen', name: 'zu prüfen', test: (d) => abnahmeOf(d) === 'offen' },
  { id: 'zeichnung', name: 'Zeichnung offen', test: (d) => zeichnungOffen(d) },
  { id: 'ok', name: 'abgenommen', test: (d) => abnahmeOf(d) === 'ok' },
];
const abnTest = (id) => (ABN.find((a) => a.id === id) || { test: () => true }).test;
const loadId = (d) => (loadOf(d) || {}).id || null;
const bars = (id) => `<span class="load">${[1, 2, 3].map((k) => `<i class="${k <= ({ gering: 1, mittel: 2, hoch: 3 }[id] || 0) ? 'on' : ''}"></i>`).join('')}</span>`;
const partPath = (id) => (TF_PARTS.find((p) => p.id === id) || {}).path || '';
const partLabel = (id) => (TEILE.find((t) => t.id === id) || {}).name || '';
const methName = (id) => (METH.find((m) => m.id === id) || {}).name || id;
const bandLabel = (b) => (TF_PLAYERS.find((p) => p.id === b) || {}).label || '';

function bild(d, cls) {
  if (hasDiagram(d)) return diagramSVG(d.diagram, cls);
  const src = d.imageId ? assetUrl(d.imageId) : d.imageUrl || '';
  return src ? `<img class="bib-img" src="${esc(src)}" alt="">` : '<div class="bib-noimg"></div>';
}
function picture(d, cls = 'dg-view') {
  // Zeichnung offen: nicht als gültige Zeichnung zeigen, sondern blass mit Hinweis
  return zeichnungOffen(d) ? `<div class="abn-pic">${bild(d, cls)}<span class="abn-zl">Zeichnung offen</span></div>` : bild(d, cls);
}

/* ---------- Filtern ---------- */
function haystack(d) { return [d.title, d.author, d.description, d.source, ...(d.methods || []).map(methName)].join(' ').toLowerCase(); }
function matches(d, skip, f = F) {
  if (f.q) { const h = haystack(d); if (!f.q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => h.includes(t))) return false; }
  if (skip !== 'abn' && f.abn && !abnTest(f.abn)(d)) return false;
  if (skip !== 'fav' && f.fav && !d.fav) return false;
  if (skip !== 'teil' && f.teil && d.part !== f.teil) return false;
  if (skip !== 'load' && f.load && loadId(d) !== f.load) return false;
  if (skip !== 'meth' && f.meth && !(d.methods || []).includes(f.meth)) return false;
  if (skip !== 'players' && f.players && d.players !== f.players) return false;
  if (skip !== 'status' && f.status && statusOf(d) !== f.status) return false;
  // Schnellsuche: Grundsituation (gesetzt oder im Text genannt), Stufe, Spielerzahl mit ≥/≤
  if (f.sit && !(d.grundsituationen || []).some((g) => g.sit === f.sit) && !haystack(d).includes(f.sit)) return false;
  if (f.stufe && d.stufe !== f.stufe) return false;
  if (!passtSpieler(d, f.min, f.max)) return false;
  return true;
}
const active = () => !!(F.q || nAktivF());
const visible = () => DR.filter((d) => !d.archived && matches(d));
const count = (key, test) => DR.filter((d) => !d.archived && matches(d, key) && test(d)).length;

/* ---------- Liste ---------- */
/* Schnellsuche: aktive Kriterien als entfernbare Chips über der Liste */
function kritHtml() {
  const ks = [...(F.q ? ['q'] : []), ...KRIT.filter((k) => F[k] != null && !(k === 'max' && F.min != null))];
  if (!ks.length) return '';
  const x = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  return `<div class="bib-krit" aria-label="Aktive Suche">${ks.map((k) => `<button type="button" class="chip on bib-kc" data-weg="${k}" title="Kriterium entfernen">${esc(kritLabel(k, F[k], F))}${x}</button>`).join('')}${ks.length > 1 ? '<button type="button" class="ghost sm bib-kc-alle" data-f="reset">Alle entfernen</button>' : ''}</div>`;
}
function filterHtml() {
  const fx = (key, id, label, n, on, ico, tip, nur) => `<button type="button" class="chip bib-f${on ? ' on' : ''}${n === 0 && !on ? ' zero' : ''}" data-f="${key}:${id}" aria-pressed="${on}"${nur ? ` aria-label="${esc(nur)}"` : ''}${tip ? ` data-tipkey="${esc(tip)}"` : ''}>${ico || ''}${label ? `<span>${label}</span>` : ''}<b>${n}</b></button>`;
  // W46: jede Zeile mit kurzer Beschriftung statt Nur-Icon
  const row = (key, ico, html) => `<div class="bib-row"><span class="bib-rl" data-tipkey="zeile:${key}">${esc(ZEILEN[key])}</span><div class="row">${html}</div></div>`;
  return `<div class="bib-filter">
    ${row('abn', icon(IC.pruefen, 20), ABN.map((a) => fx('abn', a.id, a.name, count('abn', a.test), F.abn === a.id, icon(IC[a.id === 'offen' ? 'pruefen' : a.id], 16), '')).join(''))}
    ${row('fav', stern(true), fx('fav', 'ja', 'Favoriten', count('fav', (d) => !!d.fav), !!F.fav, '', '', ''))}
    ${row('teil', icon(partPath('main'), 20), TEILE.map((t) => fx('teil', t.id, t.name, count('teil', (d) => d.part === t.id), F.teil === t.id, teilKachel(t.id), 'teil:' + t.id)).join(''))}
    ${row('load', bars('hoch'), LOADS.map((l) => fx('load', l.id, l.name, count('load', (d) => loadId(d) === l.id), F.load === l.id, bars(l.id), 'load:' + l.id)).join(''))}
    ${row('meth', methIcon('2v1', 20), METH.map((m) => fx('meth', m.id, esc(m.name), count('meth', (d) => (d.methods || []).includes(m.id)), F.meth === m.id, methIcon(m.id, 18), 'meth:' + m.id)).join(''))}
    ${row('players', icon(IC.people, 20), TF_PLAYERS.map((p) => fx('players', p.id, p.label, count('players', (d) => d.players === p.id), F.players === p.id, '')).join(''))}
    ${row('status', icon(IC.entwurf, 20), STATUS.map((s) => fx('status', s.id, s.name, count('status', (d) => statusOf(d) === s.id), F.status === s.id, icon(IC[s.id], 16), 'status:' + s.id)).join(''))}
  </div>`;
}
function cardHtml(d) {
  const st = statusOf(d), l = loadId(d);
  return `<div class="bib-cw${d.fav ? ' fav' : ''}">${sternBtn(d, 'bib-stern')}<button type="button" class="bib-card" data-open="${esc(d.id)}" title="${esc(d.title)}">
    <div class="bib-pic">${picture(d)}</div>
    <div class="bib-ct"><b>${esc(d.title)}</b>
      <div class="bib-ic">${teilKachel(d.part)}${l ? `<span ${d.loadAbgeleitet ? `title="Belastung ${l}, aus Teil und Ziel abgeleitet"` : `data-tipkey="load:${l}"`}>${bars(l)}</span>` : ''}
        ${(d.methods || []).slice(0, 2).map((m) => `<span class="mi-t" data-tipkey="meth:${esc(m)}">${methIcon(m, 15)}${esc(methName(m))}</span>`).join('')}
        ${abnahmeOf(d) === 'offen' ? `<span class="bib-stt abn" title="Von der KI erstellt, noch nicht abgenommen">${icon(IC.pruefen, 13)} prüfen</span>` : ''}
        ${st === 'entwurf' ? '' : `<span class="bib-stt ${st}" data-tipkey="status:${st}">${icon(IC[st], 13)} ${esc((STATUS.find((x) => x.id === st) || {}).name)}</span>`}</div></div></button></div>`;
}
function rowHtml(d) {
  const st = statusOf(d), l = loadId(d), k = PH_K[d.part] || '–';
  const meta = [abnahmeOf(d) === 'offen' ? (zeichnungOffen(d) ? 'Zeichnung offen' : 'zu prüfen') : '', partLabel(d.part), l ? 'Belastung ' + l : '', (STATUS.find((x) => x.id === st) || {}).name].filter(Boolean).join(' · ');
  return `<div class="bib-li${cur && cur.id === d.id ? ' on' : ''}"><button type="button" class="bib-lb" data-open="${esc(d.id)}"><span class="bib-th" data-th="${esc(d.id)}" aria-hidden="true">${thumbFertig(d)}<span class="bib-ph ph-${esc(d.part || 'x')}">${k}</span></span><span class="bib-lt"><b>${esc(d.title)}</b><small>${esc(meta)}</small></span></button>${sternBtn(d, 'bib-stern bib-stern-l')}</div>`;
}
/* Vorschaubild je Listenzeile: Zeichnung erst rendern, wenn die Zeile in Sicht kommt; fertige Bilder zwischenspeichern */
const TH = new Map(); let thObs = null;
const thumbSvg = (d) => {
  const c = TH.get(d.id);
  if (c && c.dg === d.diagram && c.img === (d.imageId || d.imageUrl) && c.zo === zeichnungOffen(d)) return c.html;
  const html = picture(d, 'dg-view dg-th');
  TH.set(d.id, { dg: d.diagram, img: d.imageId || d.imageUrl, zo: zeichnungOffen(d), html });
  return html;
};
function thumbFertig(d) {
  const c = TH.get(d.id);
  return c && c.dg === d.diagram && c.img === (d.imageId || d.imageUrl) && c.zo === zeichnungOffen(d) ? c.html : '';
}
function thumbsFuellen(el) {
  const leer = [...el.querySelectorAll('.bib-th[data-th]')].filter((t) => !t.querySelector('svg,img,.bib-noimg'));
  if (!leer.length) return;
  const fuell = (t) => { const d = DR.find((x) => x.id === t.dataset.th); if (d) t.insertAdjacentHTML('afterbegin', thumbSvg(d)); };
  if (typeof IntersectionObserver === 'undefined') { leer.forEach(fuell); return; }
  if (thObs) thObs.disconnect();
  thObs = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { thObs.unobserve(e.target); fuell(e.target); } }, { rootMargin: '400px 0px' });
  leer.forEach((t) => thObs.observe(t));
}
function listHtml() {
  const list = visible().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  if (!list.length) return '<div class="empty">Keine Formen passen zu Suche und Filtern.</div>';
  const reihen = new Map(), einzeln = [];
  for (const d of list) { if (d.reihe && d.reihe.id) { if (!reihen.has(d.reihe.id)) reihen.set(d.reihe.id, []); reihen.get(d.reihe.id).push(d); } else einzeln.push(d); }
  const rh = [...reihen.values()].map((g) => g.sort((a, b) => (a.reihe.pos || 0) - (b.reihe.pos || 0)));
  return `${rh.map((g) => `<section class="bib-reihe"><div class="bib-rh">${icon('<path d="M4 18h4V12H4zM10 18h4V8h-4zM16 18h4V4h-4z"/>', 18)} Methodische Reihe <small>${g.length} Formen, vom Leichten zum Schweren</small></div><div class="bib-grid">${g.map(cardHtml).join('')}</div></section>`).join('')}
    <div class="bib-grid">${einzeln.map(cardHtml).join('')}</div>`;
}
function paneEl() {
  if (pane) return pane;
  pane = document.createElement('div'); pane.className = 'bib-pane'; pane.id = 'bib-pane';
  pane.addEventListener('click', onDlgClick);
  pane.addEventListener('change', onDlgChange);
  return pane;
}
function renderBreit() {
  let side = root.querySelector('.bib-side');
  if (!side || !root.querySelector('.bib-md')) {
    root.innerHTML = '<div class="bib bib-md"><div class="bib-side"></div></div>';
    side = root.querySelector('.bib-side'); root.querySelector('.bib-md').appendChild(paneEl());
  }
  const list = visible().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const nAktiv = nAktivF();
  const offen = side.querySelector('.bib-fd') ? side.querySelector('.bib-fd').open : false;
  side.innerHTML = `<div class="head"><h1>Bibliothek <small class="tf-count">${list.length}${active() ? ' von ' + DR.filter((d) => !d.archived).length : ''}</small></h1><button type="button" class="ghost sm bib-neu" data-neu title="Eine Form selbst anlegen, ohne KI">+ Neue Form</button></div>
    <details class="bib-fd"${offen ? ' open' : ''}><summary>Filter${nAktiv ? ` <b>${nAktiv} aktiv</b>` : ''}</summary>${filterHtml()}${active() ? '<div class="row"><button type="button" class="ghost sm" data-f="reset">Filter zurücksetzen</button></div>' : ''}</details>
    ${kritHtml()}
    ${DR.length ? (list.length ? `<div class="bib-list">${list.map(rowHtml).join('')}</div>` : '<div class="empty">Keine Formen passen zu Suche und Filtern.</div>') : '<div class="empty">Die Bibliothek ist noch leer.</div>'}`;
  thumbsFuellen(side);
  if (!cur && list.length) { cur = JSON.parse(JSON.stringify(list[0])); editDesc = false; drawMode = false; detail(); side.querySelector('.bib-li')?.classList.add('on'); }
  else if (!cur) pane.innerHTML = '<div class="empty">Wähle links eine Form.</div>';
}
function render() {
  if (!root) return;
  if (breit()) return renderBreit();
  if (root.querySelector('.bib-md')) { pane && pane.remove(); if (cur && dlg && !dlg.open) cur = null; }
  root.innerHTML = `<div class="bib"><div class="head"><div><h1>Bibliothek <small class="tf-count">${visible().length}${active() ? ' von ' + DR.filter((d) => !d.archived).length : ''}</small></h1></div><button type="button" class="ghost sm bib-neu" data-neu title="Eine Form selbst anlegen, ohne KI">+ Neue Form</button>
</div>
    <details class="bib-fd-s"${root.querySelector('.bib-fd-s[open]') ? ' open' : ''}><summary>Filter${nAktivF() ? ` <b>${nAktivF()} aktiv</b>` : ''}</summary>${filterHtml()}</details>${kritHtml()}
    ${DR.length ? listHtml() : '<div class="empty">Die Bibliothek ist noch leer.</div>'}</div>`;
}

/* ---------- Detail ---------- */
function dlgEl() {
  if (dlg) return dlg;
  dlg = document.createElement('dialog'); dlg.className = 'bib-dlg'; dlg.id = 'bib-dlg';
  document.body.appendChild(dlg);
  dlg.addEventListener('click', onDlgClick);
  dlg.addEventListener('change', onDlgChange);
  dlg.addEventListener('close', () => { ED && ED.destroy && ED.destroy(); ED = null; cur = null; editDesc = false; drawMode = false; });
  return dlg;
}
function openDetail(id) {
  const d = DR.find((x) => x.id === id); if (!d) return;
  cur = JSON.parse(JSON.stringify(d)); editDesc = false; drawMode = false;
  if (breit()) { render(); detail(); pane.scrollTop = 0; return; }
  detail(); const el = dlgEl(); if (!el.open) el.showModal();
}
const chipb = (on, attrs, label, tip = '', aria = '') => `<button type="button" class="chip${aria ? ' pk-chip' : ''}${on ? ' on' : ''}" ${attrs} aria-pressed="${!!on}"${aria ? ` aria-label="${esc(aria)}"` : ''}${tip ? ` data-tipkey="${esc(tip)}"` : ''}>${label}</button>`;
function erfahrungHtml(d) {
  const e = erfahrung(d); if (!e.up && !e.down) return '';
  const th = (v) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${v === 'down' ? 'style="transform:rotate(180deg)"' : ''}><path d="M7 11v9H4v-9zM7 11l4-7c1.5 0 2.5 1 2.2 2.6L12.6 10H19a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7"/></svg>`;
  return `<div class="grp"><div class="lbl" data-tipkey="rueckblick">Erfahrung</div><div class="row"><span class="tag p2" data-tipkey="vote:up">${th('up')} ${e.up}</span><span class="tag p2" data-tipkey="vote:down">${th('down')} ${e.down}</span></div>
    <ul class="wz-list">${e.letzte.filter((f) => f.text).map((f) => `<li>${f.vote === 'up' ? '👍' : '👎'} <small>${esc(f.datum || '')}</small> ${esc(f.text)}</li>`).join('')}</ul></div>`;
}
/* W38: Verweis auf die Ausgangsform und auf Varianten dieser Form */
function verweisHtml(d) {
  const a = d.ausgangsform, vars = DR.filter((x) => x.ausgangsform && x.ausgangsform.id === d.id && !x.archived);
  const link = (id, t) => (DR.some((x) => x.id === id) ? `<button type="button" class="link" style="padding:0" data-d="open:${esc(id)}">${esc(t || 'Form')}</button>` : esc(t || 'gelöschte Form'));
  return `${a ? `<p class="note bib-var">Variante von ${link(a.id, a.title)} · ${esc(({ sit: 'Grundsituation', raum: 'Raum', stufe: 'Stufe', teil: 'Teil' })[a.art] || '')}: ${esc(a.vorher)} → ${esc(a.nachher)}</p>` : ''}${vars.length ? `<p class="note bib-var">Varianten: ${vars.map((x) => link(x.id, x.title)).join(' · ')}</p>` : ''}`;
}
/* Abnahme (11.12.): KI-Formen erst nach Lucas Freigabe fertig */
function abnahmeHtml(d) {
  const st = abnahmeOf(d), zo = zeichnungOffen(d), durch = durchOf(d), a = d.abnahme || {};
  if (st === 'ok') {
    if (durch === 'selbst') return '';
    return `<p class="note abn-ok">${icon(IC.ok, 14)} Von dir abgenommen${a.freigegebenAm ? ' am ' + new Date(a.freigegebenAm).toLocaleDateString('de-DE') : ''} <button type="button" class="link" data-d="abn-zurueck">zurücknehmen</button></p>`;
  }
  const rest = visible().filter((x) => x.id !== d.id && abnahmeOf(x) === 'offen').length;
  return `<div class="abn-box${zo ? ' zo' : ''}" role="group" aria-label="Abnahme">
    <div class="abn-t">${icon(IC.pruefen, 18)} <b>Abnahme offen</b> <small>${esc(DURCH[durch] || 'von der KI erstellt')}</small></div>
    <p class="note">${zo ? `Die Zeichnung ist offen: aus der Quelle nicht sicher ableitbar oder von dir als falsch markiert. Zeichne sie (links „Zeichnung ${hasDiagram(d) ? 'bearbeiten' : 'anlegen'}“) oder markiere sie als passend.` : 'Prüfe Zeichnung und Text gegen die Quelle. Erst nach deiner Freigabe gilt die Form als fertig.'}</p>
    <div class="row">
      <button type="button" class="go narrow" data-d="abn-ok" ${zo ? 'disabled title="Erst die Zeichnung korrigieren oder als passend markieren"' : ''}>Freigeben${rest ? ' und nächste' : ''}</button>
      ${zo ? `<button type="button" class="ghost" data-d="abn-zok">${hasDiagram(d) ? 'Zeichnung passt doch' : 'Ohne Zeichnung ok'}</button>` : (hasDiagram(d) ? '<button type="button" class="ghost" data-d="abn-zfalsch">Zeichnung falsch</button>' : '')}
      ${rest ? '<button type="button" class="ghost" data-d="abn-weiter">Später, nächste</button>' : ''}
      ${rest ? `<span class="abn-rest">${rest} weitere zu prüfen</span>` : ''}
    </div></div>`;
}
function naechsteOffene(id) {
  const list = visible().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const i = list.findIndex((x) => x.id === id);
  const n = [...list.slice(i + 1), ...list.slice(0, Math.max(0, i))].find((x) => x.id !== id && abnahmeOf(x) === 'offen');
  if (n) openDetail(n.id); else toast('Keine weitere Form zu prüfen');
}
function einordKurz(d) {
  const t = TEILE.find((x) => x.id === d.part), l = loadId(d), p = TF_PLAYERS.find((x) => x.id === d.players);
  return esc([t && t.name, l && 'Belastung ' + l, ...(d.methods || []).map(methName), p && p.label + ' Spieler', d.raum && d.raum.bezug === 'feld' ? 'mit Raum' : ''].filter(Boolean).join(' · ') || 'Teil, Belastung, Methodik, Spieler, Raum');
}
function detail() {
  const d = cur; if (!d) return;
  const el = box();
  ED && ED.destroy && ED.destroy(); ED = null;
  const st = statusOf(d), cs = coachingSicht(d, loesungById), loes = [...cs.haupt, ...cs.rest].map((x) => x.l);
  const mögliche = loesungenFor(d.grundsituationen || []);
  const raum = d.raum || null;
  const quelle = /^https?:\/\//.test(d.source || '') ? `<a href="${esc(d.source)}" target="_blank" rel="noopener">${esc(new URL(d.source).host)}</a>` : esc(d.source || '');
  el.innerHTML = `<div class="bib-d"><button type="button" class="x bib-x" data-d="close" aria-label="Schließen" title="Schließen">×</button>
    <div class="bib-dl">
      <div class="board"><div id="bib-draw">${drawMode ? '' : picture(d)}</div></div>
      <div class="row">${drawMode ? '<button type="button" class="go narrow" data-d="draw-save">Zeichnung speichern</button><button type="button" class="ghost" data-d="draw-cancel">Abbrechen</button>' : `<button type="button" class="ghost" data-d="draw">${hasDiagram(d) ? 'Zeichnung bearbeiten' : 'Zeichnung anlegen'}</button>`}
        ${!drawMode ? '<button type="button" class="ghost" data-d="png" title="Als Bild (PNG) für Trainerkollegen">Als Bild</button><button type="button" class="ghost" data-d="pdf" title="Als PDF (A4)">Als PDF</button><button type="button" class="ghost" data-d="variieren" title="Aus dieser Form eine neue bauen: genau eine Sache ändert sich (Grundsituation, Raum, Stufe oder Teil)">Variieren</button><button type="button" class="ghost" data-d="vorlage" title="Selbst bauen: alle Felder und die Zeichnung als Kopie übernehmen und von Hand ändern (ohne KI)">Als Vorlage</button>' : ''}</div>
      ${d.szene ? `<div class="grp"><div class="lbl">Angehängte Szene</div>${(d.szene.shots || []).length ? `<div class="shots">${d.szene.shots.map((s) => `<a class="shot" href="${esc(assetUrl(s))}" target="_blank" rel="noopener"><img src="${esc(assetUrl(s))}" alt="Screenshot"></a>`).join('')}</div>` : ''}
        ${d.szene.text ? `<p class="note">${esc(d.szene.text)}</p>` : ''}${d.szene.lesart?.kurz ? `<p class="note why">${esc(d.szene.lesart.kurz)} ${esc(d.szene.lesart.begruendung || '')}</p>` : ''}</div>` : ''}
    </div>
    <div class="bib-dr">
      <div class="bib-tz">${sternBtn(d, 'bib-stern bib-stern-d')}<input type="text" class="bib-title" id="bib-title" value="${esc(d.title)}" aria-label="Titel"></div>
      ${abnahmeHtml(d)}
      ${verweisHtml(d)}
      <div class="grp"><div class="lbl">Status</div><div class="row">${STATUS.map((s) => chipb(st === s.id, `data-d="status:${s.id}"`, `${icon(IC[s.id], 15)} ${s.name}`, 'status:' + s.id)).join('')}</div>
        ${(d.nacharbeit || []).length ? `<p class="note why">Offen: ${esc(d.nacharbeit.join(', '))}</p>` : ''}</div>
      <div class="grp"><div class="lbl">Beschreibung <button type="button" class="link" data-d="desc-edit">${editDesc ? 'Abbrechen' : 'Bearbeiten'}</button></div>
        ${editDesc ? `<textarea id="bib-desc" rows="14">${esc(d.description || '')}</textarea><button type="button" class="go narrow" data-d="desc-save">Beschreibung speichern</button>` : `<div class="md">${mdHtml(d.description) || '<p class="note">Keine Beschreibung.</p>'}</div>`}</div>
      <div class="grp"><div class="lbl">Coachingpunkte <small class="opt">aus der festen Lösungsliste</small></div>
        ${loes.length ? (() => {
          const li = (x) => { const l = x.l, n = notizFuer('loesung:' + l.id); return `<li><b>${esc(l.name)}</b>${x.warum ? ` <span class="warum">${esc(x.warum)}</span>` : ''} ${esc(l.text)}${l.seite ? ' <small>· ' + esc(l.seite) + '</small>' : ''}${n ? ` <a class="wz-link" href="${esc(obsidianLink(n))}" title="In Obsidian öffnen" aria-label="In Obsidian öffnen: ${esc(n)}">${extraIcon('obsidian', 16)}</a>` : ''}</li>`; };
          return `<ul class="bw-coach${cs.auswahl ? ' bw-wahl' : ''}">${cs.haupt.map(li).join('')}</ul>${cs.rest.length ? `<details class="bw-more"><summary>${cs.rest.length} weitere Lösungen der Grundsituation</summary><ul class="bw-coach bw-rest">${cs.rest.map(li).join('')}</ul></details>` : ''}`;
        })() : '<p class="note">Noch keine Coachingpunkte. Unter „Einordnung“ die Grundsituation wählen, dann lassen sie sich einsetzen.</p>'}
        ${mögliche.length && loes.length !== mögliche.length ? '<button type="button" class="ghost sm" data-d="coach-set">Lösungen der Grundsituation einsetzen</button>' : ''}</div>
      <details class="bib-einord" id="bib-einord"${einordOffen ? ' open' : ''}><summary><span class="bib-eo-t">Einordnung</span> <small class="opt">${einordKurz(d)}</small></summary>
      <div class="grp"><div class="lbl">Teil der Einheit</div><div class="row">${TEILE.map((t) => chipb(d.part === t.id, `data-d="part:${t.id}"`, `${teilKachel(t.id)} ${t.name}`, 'teil:' + t.id)).join('')}</div></div>
      <div class="grp"><div class="lbl">Belastung ${d.loadAbgeleitet ? '<small class="opt">aus Teil und Ziel abgeleitet</small>' : ''}</div><div class="row">${LOADS.map((l) => chipb(loadId(d) === l.id, `data-d="load:${l.id}"`, `${bars(l.id)} ${l.name}`, 'load:' + l.id)).join('')}</div></div>
      <div class="grp"><div class="lbl">Methodik</div><div class="row">${METH.map((m) => chipb((d.methods || []).includes(m.id), `data-d="meth:${m.id}"`, `${methIcon(m.id, 18)} ${esc(m.name)}`, 'meth:' + m.id)).join('')}</div></div>
      <div class="grp"><div class="lbl">Spielerzahl${d.spieler?.feld ? ` <small class="opt">${d.spieler.feld} + ${d.spieler.tw ?? 0} TW</small>` : ''}</div><div class="row">${TF_PLAYERS.map((p) => chipb(d.players === p.id, `data-d="players:${p.id}"`, p.label)).join('')}</div></div>
      <details class="bib-adv"${d.szene || (d.raum && d.raum.bezug === 'feld') || (d.grundsituationen || []).length ? ' open' : ''}><summary>Raum und Grundsituation <small class="opt">${d.szene && (d.szene.shots || []).length && d.bezug2v1 === 'direkt' ? 'Pflicht bei 2v1 aus Screenshot' : 'freiwillig'}</small></summary>
        <div class="grp"><div class="lbl">Raum</div><div id="bib-fs"></div>
          <div class="row">${chipb(raum && raum.bezug === 'keiner', 'data-d="raum-keiner"', 'Ohne Raumbezug (Rondo, Regeneration)')}${raum ? '<button type="button" class="ghost sm" data-d="raum-leer">Raum entfernen</button>' : ''}</div></div>
        <div class="grp"><div class="lbl">2v1-Bezug</div><div class="row">${[['direkt', 'direkt'], ['indirekt', 'indirekt'], ['keiner', 'kein 2v1-Bezug']].map(([id, n]) => chipb(d.bezug2v1 === id, `data-d="bezug:${id}"`, n)).join('')}</div>
          <div class="row" style="margin-top:6px">${Object.keys(SIT_NAMEN).map((s) => chipb((d.grundsituationen || []).some((g) => g.sit === s), `data-d="sit:${s}"`, SIT_NAMEN[s])).join('')}</div>
          <div class="row" style="margin-top:6px">${chipb(!(d.grundsituationen || []).some((g) => g.ebenen === 2), 'data-d="ebenen:1"', '1 Ebene')}${chipb((d.grundsituationen || []).some((g) => g.ebenen === 2), 'data-d="ebenen:2"', '2 Ebenen')}</div></div></details>
      </details>
      ${erfahrungHtml(d)}
      ${d.nacharbeitText ? `<p class="note why">Grund aus dem Rückblick: ${esc(d.nacharbeitText)}</p>` : ''}
      ${d.todo ? `<p class="note why">Vermerk: ${esc(d.todo)}</p>` : ''}
      <p class="note">${d.author ? esc(d.author) : ''}${d.author && quelle ? ' · ' : ''}${quelle}${quellenLink(d.source) ? ` <a class="wz-link" href="${esc(quellenLink(d.source))}" title="In Obsidian nach der Quelle suchen" aria-label="In Obsidian nach der Quelle suchen">${extraIcon('obsidian', 16)}</a>` : ''}</p>
    </div></div>`;
  const fsH = el.querySelector('#bib-fs');
  if (fsH) mountFeldschema(fsH, raum && raum.bezug === 'feld' ? { spuren: raum.spuren || [], drittel: raum.drittel || [] } : {}, (v) => setRaum(v));
  if (drawMode) { const h = el.querySelector('#bib-draw'); ED = mountDrawEditor(h, d.diagram, { drittel: raum && raum.drittel }); }
  const eo = el.querySelector('#bib-einord'); if (eo) eo.ontoggle = () => { einordOffen = eo.open; };
  const t = el.querySelector('#bib-title'); if (t) t.onchange = (e) => save({ title: e.target.value.trim() || d.title });
}

/* ---------- Speichern aus dem Detail ---------- */
async function save(patch) {
  if (!cur) return;
  const merged = { ...cur, ...patch };
  // Pflichtprüfung nur für Formen mit Screenshot-Szene und 2v1 (Schema 2); alles andere bleibt, wie du es setzt
  if (merged.schema === 2 && !('status' in patch)) {
    const { gruende } = validateForm({ ...merged, status: 'erprobt' });
    if (gruende.length && statusOf(merged) === 'entwurf') { patch.status = 'nacharbeit'; patch.nacharbeit = gruende; }
    else if (!gruende.length && merged.status === 'nacharbeit' && (merged.nacharbeit || []).length) { patch.status = 'entwurf'; patch.nacharbeit = null; }
  }
  Object.assign(cur, patch);
  try { await patchForm(cur.id, patch); } catch (e) { toast('Speichern hat nicht geklappt'); }
  detail();
}
function setRaum(v) {
  const had = cur.raum && cur.raum.bezug === 'feld';
  if (!v.spuren.length && !v.drittel.length) { save({ raum: null }); return; }
  save({ raum: { bezug: 'feld', spuren: v.spuren.length ? v.spuren : null, drittel: v.drittel.length ? v.drittel : null }, ...(had ? {} : {}) });
}
async function favUmschalten(id) {
  const d = DR.find((x) => x.id === id); if (!d) return;
  const neu = !d.fav; d.fav = neu; if (cur && cur.id === id) cur.fav = neu;
  render(); if (cur && cur.id === id) detail();
  try { await patchForm(id, { fav: neu }); }
  catch (e) { d.fav = !neu; if (cur && cur.id === id) { cur.fav = !neu; detail(); } render(); toast('Speichern hat nicht geklappt'); }
}
function onDlgClick(e) {
  const fs = e.target.closest('[data-fav]'); if (fs) { favUmschalten(fs.dataset.fav); return; }
  const x = e.target.closest('[data-d]'); if (!x) return;
  const [k, v] = x.dataset.d.split(':');
  const d = cur;
  if (k === 'close') { if (breit()) return; dlg.close(); return; }
  if (k === 'status') return save({ status: v, tried: v === 'erprobt', ...(v !== 'nacharbeit' ? { nacharbeit: null } : {}) });
  if (k === 'part') return save({ part: v });
  if (k === 'load') return save({ load: v, loadAbgeleitet: null });
  if (k === 'meth') { const m = new Set(d.methods || []); if (m.has(v)) m.delete(v); else m.add(v); return save({ methods: [...m] }); }
  if (k === 'players') return save({ players: v });
  if (k === 'raum-keiner') return save({ raum: d.raum && d.raum.bezug === 'keiner' ? null : { bezug: 'keiner' } });
  if (k === 'raum-leer') return save({ raum: null });
  if (k === 'bezug') return save({ bezug2v1: v, ...(v === 'keiner' ? { grundsituationen: [], coaching: [] } : {}), profile: { ...(d.profile || {}), bezug: v } });
  if (k === 'sit') {
    const g = [...(d.grundsituationen || [])], i = g.findIndex((y) => y.sit === v);
    if (i >= 0) g.splice(i, 1); else g.push({ sit: v, ebenen: g.some((y) => y.ebenen === 2) ? 2 : 1 });
    return save({ grundsituationen: g, profile: { ...(d.profile || {}), sits: g.map((y) => y.sit) }, ...(g.length && d.bezug2v1 == null ? { bezug2v1: 'direkt' } : {}) });
  }
  if (k === 'ebenen') { const g = (d.grundsituationen || []).map((y) => ({ ...y, ebenen: +v })); return save({ grundsituationen: g }); }
  if (k === 'coach-set') return save({ coaching: loesungenFor(d.grundsituationen || []).map((l) => ({ id: l.id })) });
  if (k === 'desc-edit') { editDesc = !editDesc; return detail(); }
  if (k === 'desc-save') { editDesc = false; return save({ description: box().querySelector('#bib-desc').value }); }
  if (k === 'draw') { drawMode = true; return detail(); }
  if (k === 'draw-cancel') { drawMode = false; return detail(); }
  if (k === 'draw-save') { const dg = ED.get(); drawMode = false; return save({ diagram: dg, ...((abnahmeOf(d) === 'offen' || d.abnahme) && (dg.items || []).length ? zeichnungPatch(d, 'luca') : {}) }); }
  if (k === 'abn-ok') { const id = d.id; return save(freigabePatch(d)).then(() => { toast('Abgenommen'); naechsteOffene(id); }); }
  if (k === 'abn-weiter') return naechsteOffene(d.id);
  if (k === 'abn-zurueck') return save(zuruecknehmenPatch(d));
  if (k === 'abn-zfalsch') return save(zeichnungPatch(d, 'offen'));
  if (k === 'abn-zok') return save(zeichnungPatch(d, hasDiagram(d) ? 'ki' : null));
  if (k === 'png' || k === 'pdf') return exportiere(k, x);
  if (k === 'open') return openDetail(x.dataset.d.slice(5));
  if (k === 'vorlage') { const von = DR.find((y) => y.id === d.id) || d; if (!breit() && dlg.open) dlg.close(); return window.__ws && window.__ws.selbstAus && window.__ws.selbstAus(von); }
  if (k === 'variieren') { const von = d.id; if (!breit()) dlg.close(); return oeffneVariieren(DR.find((y) => y.id === von) || d, { onSaved: (id) => oeffneWennDa(id), onAbbruch: () => openDetail(von) }); }
}
async function exportiere(art, btn) {
  const alt = btn.textContent; btn.disabled = true; btn.textContent = 'Erstelle …';
  try {
    const blob = art === 'png' ? await formPng(cur) : await formPdf(cur);
    await saveFile(dateiname(cur.title, art), blob);
  } catch (e) { toast(art === 'pdf' ? 'PDF hat nicht geklappt' : 'Bild hat nicht geklappt'); }
  btn.disabled = false; btn.textContent = alt;
}
function onDlgChange() { /* Titel wird über onchange am Feld gespeichert */ }

/* ---------- Einstieg ---------- */
function onClick(e) {
  if (e.target.closest('[data-neu]')) { if (window.__ws && window.__ws.selbst) window.__ws.selbst(); return; }
  const fs = e.target.closest('[data-fav]'); if (fs) { favUmschalten(fs.dataset.fav); return; }
  const w = e.target.closest('[data-weg]');
  if (w) { const k = w.dataset.weg; F[k] = k === 'q' ? '' : null; if (k === 'min') F.max = null; render(); return; }
  const f = e.target.closest('[data-f]');
  if (f) {
    if (f.dataset.f === 'reset') { Object.assign(F, LEER); }
    else { const [k, v] = f.dataset.f.split(':'); F[k] = F[k] === v ? null : v; }
    render(); return;
  }
  const o = e.target.closest('[data-open]'); if (o) openDetail(o.dataset.open);
}
function oeffneWennDa(id) { if (DR.some((x) => x.id === id)) openDetail(id); else warteAuf = id; }
export function mountBibliothek(host) {
  root = host;
  if (!document.getElementById('css-abnahme')) { const l = document.createElement('link'); l.id = 'css-abnahme'; l.rel = 'stylesheet'; l.href = new URL('../css/abnahme.css', import.meta.url).href; document.body.appendChild(l); }
  root.addEventListener('click', onClick);
  subscribe('drills', (docs) => { DR = docs; render(); if (warteAuf && DR.some((x) => x.id === warteAuf)) { const id = warteAuf; warteAuf = null; openDetail(id); } });
  initVariieren();
  if (typeof matchMedia === 'function') matchMedia('(min-width: 1100px)').addEventListener('change', () => { if (!breit() && pane) { ED && ED.destroy && ED.destroy(); ED = null; cur = null; } render(); });
  render();
}
/** Suche aus der Kopfleiste. Enthält sie Kriterien (Schnellsuche), ersetzen diese alle Filter; reiner Text lässt die Filter stehen. */
export function sucheBibliothek(q) {
  const p = parseSuche(q);
  if (p.n) Object.assign(F, LEER, p.k);
  F.q = p.rest; render();
}
/** Formen für die Kopfleisten-Suche (Text + Kriterien der Schnellsuche, ohne die Filter der Bibliothek). */
export function formTreffer(q, max = 5) {
  const p = parseSuche(q);
  if (!p.rest && !p.n) return { liste: [], gesamt: 0, krit: [] };
  const f = { ...LEER, ...p.k, q: p.rest };
  const alle = DR.filter((d) => !d.archived && matches(d, null, f));
  const krit = p.n ? KRIT.filter((k) => f[k] != null && !(k === 'max' && f.min != null)).map((k) => kritLabel(k, f[k], f)) : [];
  return { liste: alle.slice(0, max), gesamt: alle.length, krit };
}
export function oeffneForm(id) { openDetail(id); }
export const zeichnung = (d) => picture(d);
export { toRaster };
