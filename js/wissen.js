// Reiter „Wissen“ (Anforderungen v2, Abschnitt 9 und 17.4): Nachschlagen, mit Skizzen, Treppen und Chips statt Fließtext.
// Die Suche steht in der Kopfleiste (js/suche.js). Kein Quiz, kein Lernmodus.
import { esc } from './ctx.js';
import { subscribe, updateDoc } from './db.js';
import { wissen, setKnowledge, obsidianLink, notizFuer } from './wissen-daten.js';
import { sitSkizze, katIcon, extraIcon } from './piktos.js';
import { stilProfil, beiStilAenderung } from './stil.js';

/* Design D (W44, Sprint 6): eigenes Stylesheet für den Reiter, einmal beim Laden eingehängt. */
if (typeof document !== 'undefined' && !document.getElementById('css-wissen')) {
  const l = document.createElement('link'); l.id = 'css-wissen'; l.rel = 'stylesheet'; l.href = new URL('../css/wissen.css', import.meta.url).href; document.head.appendChild(l);
}

let root = null, RULES = [], obs = null, aktiv = '';
const S = { kat: 'alle', quelle: 'alle', offen: new Set(), nurFav: false };

const link = (note, label = 'In Obsidian öffnen') => (note ? `<a class="wz-link" href="${esc(obsidianLink(note))}" title="${esc(label)}" aria-label="${esc(label)}">${extraIcon('obsidian', 16)}</a>` : '');
const seite = (s) => (s ? ` <small>· ${esc(s)}</small>` : '');

function loesungenHtml(list) {
  return `<div class="row wz-chips">${list.map((l) => `<button type="button" class="chip${S.offen.has(l.id) ? ' on' : ''}" data-wz-loes="${esc(l.id)}" data-wz-key="loesung:${esc(l.id)}" aria-pressed="${S.offen.has(l.id)}" data-tipkey="loesung:${esc(l.id)}">${esc(l.name)}</button>`).join('')}</div>
    ${list.filter((l) => S.offen.has(l.id)).map((l) => `<p class="wz-loes"><b>${esc(l.name)}</b> ${esc(l.text)}${seite(l.seite)} ${link(notizFuer('loesung:' + l.id))}</p>`).join('')}`;
}
function sitHtml(w) {
  return `<section class="wz-sec" id="wz-sit"><h2>Grundsituationen <small>${w.sits.length}</small></h2>
    <div class="wz-grid wz-sits">${w.sits.map((s) => `<article class="card wz-card" data-wz-key="sit:${esc(s.id)}"><h3 data-tipkey="sit:${esc(s.id)}" tabindex="0">${esc(s.name)}${s.seite ? ` <small>${esc(s.seite)}</small>` : ''} ${link(notizFuer('sit:' + s.id))}</h3>
      <div class="wz-skizze" data-tipkey="sit:${esc(s.id)}">${sitSkizze(s.id)}</div>${loesungenHtml(s.loesungen)}</article>`).join('')}
      ${w.allgemein.length ? `<article class="card wz-card"><h3>Für alle Grundsituationen</h3>${loesungenHtml(w.allgemein)}</article>` : ''}</div></section>`;
}
function begriffeHtml(w) {
  return `<section class="wz-sec" id="wz-beg"><h2>2v1-Begriffe <small>${w.begriffe.length}</small></h2><div class="wz-grid">${w.begriffe.map((b) => `<article class="card wz-card" data-wz-key="${esc(b.key)}"><h3>${esc(b.titel)} ${link(b.note)}</h3><p>${esc(b.text)}</p><small class="note">${esc(b.quelle || '')}</small></article>`).join('')}</div></section>`;
}
function treppeHtml(items, art) {
  return `<div class="wz-treppe wz-t-${art}">${items.map((x, i) => `<div class="wz-st" style="--h:${(i + 1) * 25}%" data-tipkey="${art}:${x.n}" tabindex="0" aria-label="${esc(x.name)}"><span class="wz-bar"></span><b>${x.n}</b><small>${esc(x.short || x.name)}</small></div>`).join('')}</div>`;
}
function reiheHtml(w) {
  return `<section class="wz-sec" id="wz-reihe"><h2>Peters-Reihe</h2>
    <div class="wz-treppen"><div class="card wz-card"><div class="lbl" data-tipkey="reihe">Stufen der Trainingsform</div>${treppeHtml(w.reihe.stufen, 'stufe')}</div>
    <div class="card wz-card"><div class="lbl">Verteidigerverhalten</div>${treppeHtml(w.reihe.def.map((d) => ({ ...d, short: d.name })), 'def')}</div></div></section>`;
}
/* Regelbaukasten mit Favoriten-Stern (Quick Fix Q2 / W30). Ein Klick setzt oder entfernt den Favoriten. */
const REGEL_KAT = [['regel', 'Regeln'], ['raum', 'Raum'], ['spieler', 'Spieler'], ['tore', 'Tore'], ['wertung', 'Wertung']];
const stern = (an) => `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="${an ? 'var(--acc)' : 'none'}" stroke="${an ? 'var(--acc-ink)' : 'var(--mid)'}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
function regelnHtml() {
  const alle = RULES.filter((r) => !r.archived);
  const nFav = alle.filter((r) => r.fav).length;
  const l = alle.filter((r) => !S.nurFav || r.fav);
  const kats = [...REGEL_KAT, ...[...new Set(alle.map((r) => r.cat))].filter((c) => c && !REGEL_KAT.some(([k]) => k === c)).map((c) => [c, c])];
  const zeile = (r) => `<li class="rg-z${r.fav ? ' fav' : ''}"><button type="button" class="rg-stern" data-rg-fav="${esc(r.id)}" aria-pressed="${!!r.fav}" aria-label="${r.fav ? 'Favorit entfernen' : 'Als Favorit markieren'}" title="${r.fav ? 'Favorit entfernen' : 'Als Favorit markieren'}">${stern(r.fav)}</button>
    <div><b>${esc(r.title)}</b>${r.effect ? `<small>${esc(r.effect)}</small>` : ''}</div></li>`;
  return `<section class="wz-sec" id="wz-regeln"><h2>Regelbaukasten${alle.length ? ` <small>${alle.length}</small>` : ''}</h2>
    ${alle.length ? `<div class="row"><button type="button" class="chip bib-f${S.nurFav ? '' : ' on'}" data-rg-filter="alle" aria-pressed="${!S.nurFav}"><span>Alle</span><b>${alle.length}</b></button><button type="button" class="chip bib-f${S.nurFav ? ' on' : ''}" data-rg-filter="fav" aria-pressed="${S.nurFav}">${stern(true)}<span>Favoriten</span><b>${nFav}</b></button></div>
    <div class="wz-grid rg-grid">${kats.map(([k, name]) => { const z = l.filter((r) => (r.cat || '') === k).sort((a, b) => (a.order ?? 999) - (b.order ?? 999)); return z.length ? `<article class="card wz-card"><h3>${esc(name)} <small>${z.length}</small></h3><ul class="rg-liste">${z.map(zeile).join('')}</ul></article>` : ''; }).join('') || '<p class="note">Noch keine Favoriten.</p>'}</div>` : '<p class="note">Noch keine Regeln.</p>'}</section>`;
}
async function favUmschalten(id) {
  const r = RULES.find((x) => x.id === id); if (!r) return;
  const neu = !r.fav; r.fav = neu; render();
  try { await updateDoc('rules', id, { fav: neu, updatedAt: Date.now() }); }
  catch (e) { r.fav = !neu; render(); }
}

/* Mein Stil (W32): Spiegel der Obsidian-Notiz „Stilprofil“, nur lesen. */
function stilHtml() {
  const p = stilProfil(); if (!p || !(p.leitsaetze || []).length) return '';
  return `<section class="wz-sec" id="wz-stil"><h2>Mein Stil ${link(p.note || '40_Life/Trainingsapp/Stilprofil', 'Stilprofil in Obsidian öffnen')}</h2>
    ${p.kern ? `<p class="wz-stil-kern">${esc(p.kern)}</p>` : ''}
    <div class="wz-grid wz-stil">${p.leitsaetze.map((l, i) => `<article class="card wz-card"><h3><span class="wz-nr">${i + 1}</span> ${esc(l.satz)}</h3><p>${esc(l.pruefen)}</p></article>`).join('')}</div>
    ${p.geltung ? `<p class="note">${esc(p.geltung)}</p>` : ''}</section>`;
}
function vaultHtml(w) {
  const zaehl = (key) => { const m = new Map(); for (const v of w.vault) if (v[key]) m.set(v[key], (m.get(v[key]) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de')); };
  const kats = zaehl('kategorie'), quellen = zaehl('quelle');
  const l = w.vault.filter((v) => (S.kat === 'alle' || v.kategorie === S.kat) && (S.quelle === 'alle' || v.quelle === S.quelle));
  const chip = (k, id, name, n, ico) => `<button type="button" class="chip bib-f${S[k] === id ? ' on' : ''}" data-wz="${k}:${esc(id)}" aria-pressed="${S[k] === id}">${ico || ''}<span>${esc(name)}</span><b>${n}</b></button>`;
  return `<section class="wz-sec" id="wz-vault"><h2>Aus deinem Vault${w.vault.length ? ` <small>${w.vault.length}</small>` : ''}</h2>
    ${w.vault.length ? `<div class="row">${chip('kat', 'alle', 'Alle', w.vault.length)}${kats.map(([k, n]) => chip('kat', k, k, n, katIcon(k, 16))).join('')}</div>
    <div class="row" style="margin-top:6px">${chip('quelle', 'alle', 'Alle Quellen', w.vault.length)}${quellen.map(([q, n]) => chip('quelle', q, q, n)).join('')}</div>
    <div class="wz-grid" style="margin-top:12px">${l.map((v) => `<article class="card wz-card" data-wz-key="note:${esc(v.titel)}">${v.kategorie ? `<span class="tag p2" style="justify-self:start">${katIcon(v.kategorie, 14)} ${esc(v.kategorie)}</span>` : ''}<h3>${esc(v.titel)} ${link(v.note)}</h3><p>${esc(v.text)}</p><small class="note">${esc(v.quelle)}</small></article>`).join('') || '<p class="note">Nichts gefunden.</p>'}</div>` : '<p class="note">Noch keine Notizen gespiegelt.</p>'}</section>`;
}

/* Design D: links ein Inhaltsverzeichnis (Liste), rechts die Bereiche. Schmal: Bereiche als Chip-Leiste oben. */
function bereiche(w) {
  const p = stilProfil(), nStil = p && (p.leitsaetze || []).length;
  return [...(nStil ? [['wz-stil', 'Mein Stil', nStil]] : []), ['wz-sit', 'Grundsituationen', w.sits.length], ['wz-beg', '2v1-Begriffe', w.begriffe.length],
    ['wz-reihe', 'Peters-Reihe', w.reihe.stufen.length], ['wz-regeln', 'Regelbaukasten', RULES.filter((r) => !r.archived).length], ['wz-vault', 'Aus deinem Vault', w.vault.length]];
}
function render() {
  if (!root) return;
  const w = wissen(), b = bereiche(w);
  if (!b.some(([id]) => id === aktiv)) aktiv = b[0][0];
  root.innerHTML = `<div class="wz wz-d"><div class="head"><div><h1>Wissen</h1><p class="sub">Nachschlagen: Grundsituationen, Begriffe, Peters-Reihe, Regeln und deine Notizen.</p></div></div>
    <div class="wz-lay"><div class="wz-nav" role="navigation" aria-label="Bereiche">${b.map(([id, n, z]) => `<a href="#" class="wz-ni${id === aktiv ? ' on' : ''}" data-wz-go="${id}"${id === aktiv ? ' aria-current="true"' : ''}><span>${n}</span>${z ? `<small>${z}</small>` : ''}</a>`).join('')}</div>
    <div class="wz-main">${stilHtml()}${sitHtml(w)}${begriffeHtml(w)}${reiheHtml(w)}${regelnHtml()}${vaultHtml(w)}</div></div></div>`;
  beobachten();
}
/** Markiert im Inhaltsverzeichnis den Bereich, der gerade oben im Bild ist (Status, keine Deko). */
function setAktiv(id) {
  if (!root || id === aktiv) return; aktiv = id;
  for (const a of root.querySelectorAll('.wz-ni')) { const on = a.dataset.wzGo === id; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
}
function beobachten() {
  if (obs) obs.disconnect();
  if (typeof IntersectionObserver === 'undefined') return;
  obs = new IntersectionObserver((es) => { const sicht = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top); if (sicht.length) setAktiv(sicht[0].target.id); }, { rootMargin: '-10% 0px -70% 0px' });
  for (const s of root.querySelectorAll('.wz-sec')) obs.observe(s);
}

/** Springt von der Kopfleisten-Suche an eine Stelle im Reiter und hebt sie kurz hervor. */
export function zeigeWissen(key) {
  if (!root) return;
  if (key.startsWith('loesung:')) S.offen.add(key.slice(8));
  if (key.startsWith('note:')) { S.kat = 'alle'; S.quelle = 'alle'; }
  render();
  const el = [...root.querySelectorAll('[data-wz-key]')].find((e) => e.dataset.wzKey === key);
  const ziel = el ? (el.closest('.wz-card') || el) : null;
  if (!ziel) return;
  ziel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  ziel.classList.add('wz-hit'); setTimeout(() => ziel.classList.remove('wz-hit'), 1800);
}

export function mountWissen(host) {
  root = host;
  root.addEventListener('click', (e) => {
    const f = e.target.closest('[data-rg-fav]'); if (f) { favUmschalten(f.dataset.rgFav); return; }
    const rf = e.target.closest('[data-rg-filter]'); if (rf) { S.nurFav = rf.dataset.rgFilter === 'fav'; render(); return; }
    const c = e.target.closest('[data-wz]'); if (c) { const [k, v] = c.dataset.wz.split(':'); S[k] = v; render(); return; }
    const l = e.target.closest('[data-wz-loes]'); if (l) { const id = l.dataset.wzLoes; if (S.offen.has(id)) S.offen.delete(id); else S.offen.add(id); render(); return; }
    const g = e.target.closest('[data-wz-go]'); if (g) { e.preventDefault(); const t = root.querySelector('#' + g.dataset.wzGo); setAktiv(g.dataset.wzGo); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  subscribe('rules', (l) => { RULES = l; render(); });
  beiStilAenderung(render);
  subscribe('knowledge', (l) => { setKnowledge([...l].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'de'))); render(); });
  render();
}
