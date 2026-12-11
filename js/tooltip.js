// Tooltips (Anforderungen v2, Abschnitt 13): ruhige Sprechblase bei Hover, Tastaturfokus und langem Tippen.
// Quelle der Texte: entweder ein Schlüssel `data-tipkey="load:hoch"` (Text aus js/wissen-daten.js, eine Quelle für alles)
// oder ein einfaches `title`. Escape, Scrollen und Klicken schließen die Blase.
import { tip as tipFor, notizFuer, obsidianLink } from './wissen-daten.js';

export function initTooltips() {
  // Design-Review 10.12.: Korrekturen hinter die letzte Stildatei hängen
  if (!document.getElementById('css-review')) { const l = document.createElement('link'); l.id = 'css-review'; l.rel = 'stylesheet'; l.href = new URL('../css/review.css', import.meta.url).href; document.body.appendChild(l); }
  const tip = document.getElementById('tip');
  if (!tip) return;
  let cur = null, t = null;
  let hideT = null;
  const show = (el) => {
    const txt = el.dataset.tip;
    if (!txt || !el.isConnected) return;
    cur = el; clearTimeout(hideT);
    const host = el.closest('dialog[open]') || document.body;
    if (tip.parentNode !== host) host.appendChild(tip);
    // Wissens-Tooltips mit Notiz bekommen einen kleinen Obsidian-Link; nur dann ist die Blase anklickbar
    const note = el.dataset.tipkey ? notizFuer(el.dataset.tipkey) : null;
    tip.textContent = txt;
    tip.classList.toggle('link', !!note);
    if (note) { const a = document.createElement('a'); a.className = 'tip-link'; a.href = obsidianLink(note); a.textContent = ' In Obsidian öffnen'; tip.appendChild(a); }
    tip.classList.add('on');
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    let x = r.left + r.width / 2 - w / 2, y = r.top - h - 4;
    if (y < 6) y = r.bottom + 4;
    x = Math.max(6, Math.min(innerWidth - w - 6, x));
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  const hide = () => { cur = null; clearTimeout(t); clearTimeout(hideT); tip.classList.remove('on'); };
  const sanft = () => { clearTimeout(hideT); hideT = setTimeout(hide, tip.classList.contains('link') ? 280 : 0); }; // Zeit, um mit der Maus in die Blase zu wandern
  tip.addEventListener('pointerenter', () => clearTimeout(hideT));
  tip.addEventListener('pointerleave', hide);
  const grab = (e) => {
    const el = e.target && e.target.closest && e.target.closest('[title],[data-tip],[data-tipkey]');
    if (!el || el.tagName === 'svg' || el.closest('svg.dg-canvas')) return null;
    if (el.dataset.tipkey && !el.dataset.tip) {
      const txt = tipFor(el.dataset.tipkey);
      if (txt) { el.dataset.tip = txt; if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', txt); }
    }
    if (el.hasAttribute('title')) {
      const v = el.getAttribute('title');
      if (v) { el.dataset.tip = v; if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', v); }
      el.removeAttribute('title');
    }
    return el.dataset.tip ? el : null;
  };
  document.addEventListener('pointerover', (e) => {
    const el = grab(e);
    if (e.target.closest && e.target.closest('#tip')) return;
    if (!el) { if (cur) sanft(); return; }
    if (el === cur) return;
    clearTimeout(t); t = setTimeout(() => show(el), e.pointerType === 'touch' ? 450 : 300);
  });
  document.addEventListener('focusin', (e) => { const el = grab(e); if (el && e.target.matches(':focus-visible')) show(el); });
  ['pointerdown', 'scroll', 'focusout', 'keydown'].forEach((k) => document.addEventListener(k, (e) => { if (e.target && e.target.closest && e.target.closest('#tip')) return; hide(); }, true));
  window.__tipFor = tipFor;
}
