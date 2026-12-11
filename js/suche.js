// Gemeinsame Suche in der Kopfleiste (Anforderungen v2, Abschnitt 17.6): Formen zuerst, darunter Wissen.
// Tippen zeigt eine Trefferliste, Enter öffnet die Bibliothek mit dieser Suche, ein Klick öffnet den Treffer.
import { esc, $ } from './ctx.js';
import { suche as wissenSuche } from './wissen-daten.js';
import { icon } from './icons.js';

const MAX_FORMEN = 5, MAX_WISSEN = 6;
export function initSuche({ formTreffer, zeichnung, openBibliothek, openForm, zeigeWissen }) {
  const input = $('gq'); if (!input) return;
  input.closest('.gsearch')?.setAttribute('title', 'Formen suchen – auch mit Kriterien, z. B. „gering, ab 10 Spieler, differenziell“, „Hauptteil 2v1 dahinter Favoriten“, „Warm-up bis 8 Spieler“');
  const panel = document.createElement('div');
  panel.id = 'gq-panel'; panel.className = 'sp'; panel.hidden = true; panel.setAttribute('role', 'listbox');
  document.body.appendChild(panel);
  let items = [], sel = -1, t = null;

  const close = () => { panel.hidden = true; sel = -1; };
  const place = () => { const r = input.closest('.gsearch').getBoundingClientRect(); panel.style.top = r.bottom + 6 + 'px'; if (r.left < innerWidth / 2) { panel.style.left = Math.max(8, r.left) + 'px'; panel.style.right = 'auto'; } else { panel.style.right = Math.max(8, innerWidth - r.right) + 'px'; panel.style.left = 'auto'; } };
  const mark = () => panel.querySelectorAll('.sp-i').forEach((b, i) => b.classList.toggle('on', i === sel));
  const render = () => {
    const q = input.value.trim();
    if (!q) { close(); return; }
    const f = formTreffer(q, MAX_FORMEN), krit = f.krit || [], w = krit.length ? [] : (wissenSuche(q) || []);
    const kritHtml = krit.length ? `<div class="sp-krit"><span class="sp-kl">Schnellsuche</span>${krit.map((k) => `<span class="sp-kc">${esc(k)}</span>`).join('')}<span class="sp-kn">${f.gesamt} ${f.gesamt === 1 ? 'Form' : 'Formen'}</span></div>` : '';
    items = [...f.liste.map((d) => ({ art: 'form', id: d.id, d })), ...w.slice(0, MAX_WISSEN).map((h) => ({ art: 'wissen', h }))];
    if (!items.length) { panel.innerHTML = `${kritHtml}<div class="sp-leer">${krit.length ? 'Keine Form passt zu allen Kriterien.' : 'Nichts gefunden.'}</div>`; panel.hidden = false; place(); return; }
    let i = -1;
    const eintrag = (it) => { i++; return it.art === 'form'
      ? `<button type="button" class="sp-i" role="option" data-i="${i}"><span class="sp-pic">${zeichnung(it.d)}</span><span class="sp-t"><b>${esc(it.d.title)}</b><small>${esc(it.d.author || it.d.source || '')}</small></span></button>`
      : `<button type="button" class="sp-i" role="option" data-i="${i}"><span class="sp-ic">${icon('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/>', 20)}</span><span class="sp-t"><b>${esc(it.h.titel)}</b><small>${esc(it.h.bereich)}</small></span></button>`; };
    const fo = items.filter((x) => x.art === 'form'), wi = items.filter((x) => x.art === 'wissen');
    panel.innerHTML = `${kritHtml}${fo.length ? `<div class="sp-g">Formen <span>${f.gesamt}</span></div>${fo.map(eintrag).join('')}` : ''}${wi.length ? `<div class="sp-g">Wissen <span>${w.length}</span></div>${wi.map(eintrag).join('')}` : ''}<div class="sp-fuss">${krit.length ? 'Enter zeigt alle Treffer in der Bibliothek, die Kriterien werden zu Filtern' : 'Enter öffnet die Bibliothek · Kriterien gehen auch, z. B. „gering ab 10 Spieler differenziell“'}</div>`;
    panel.hidden = false; place(); sel = -1;
  };
  const waehle = (it) => {
    close();
    if (it.art === 'form') openForm(it.id);
    else { location.hash = 'wissen'; setTimeout(() => zeigeWissen(it.h.key), 30); }
    input.blur();
  };
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 120); });
  input.addEventListener('focus', () => { if (input.value.trim()) render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!panel.hidden) { close(); } else { input.value = ''; } e.preventDefault(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (panel.hidden || !items.length) return; e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; mark(); const b = panel.querySelectorAll('.sp-i')[sel]; if (b) b.scrollIntoView({ block: 'nearest' }); return; }
    if (e.key === 'Enter') { e.preventDefault(); if (sel >= 0 && items[sel]) { waehle(items[sel]); return; } const q = input.value.trim(); close(); if (q) { openBibliothek(q); input.value = ''; } input.blur(); }
  });
  panel.addEventListener('mousedown', (e) => e.preventDefault()); // Eingabefeld behält den Fokus
  panel.addEventListener('click', (e) => { const b = e.target.closest('.sp-i'); if (b && items[+b.dataset.i]) waehle(items[+b.dataset.i]); });
  document.addEventListener('pointerdown', (e) => { if (panel.hidden) return; if (e.target.closest('#gq-panel') || e.target.closest('.gsearch')) return; close(); });
  window.addEventListener('resize', () => { if (!panel.hidden) place(); });
}
