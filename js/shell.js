// Rahmen der App: Reiter, Routing, Kopfleiste (Suche, Screenshot-Knopf, Einfügen, Ziehen).
import { $ } from './ctx.js';

const VIEWS = ['bauen', 'bibliothek', 'einheiten', 'wissen'];
export function route() {
  let v = (location.hash || '#bauen').slice(1);
  if (v === 'formen') v = 'bibliothek';
  const ok = VIEWS.includes(v) ? v : 'bauen';
  document.querySelectorAll('.view').forEach((s) => s.classList.toggle('on', s.id === 'v-' + ok));
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.v === ok));
}

export function initShell({ addShots }) {
  window.addEventListener('hashchange', route);
  route();
  // Screenshot einfügen (⌘V), nur wenn kein Dialog offen ist
  document.addEventListener('paste', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const its = [...(e.clipboardData?.items || [])].filter((i) => i.type.startsWith('image/'));
    if (!its.length) return;
    e.preventDefault(); addShots(its.map((i) => i.getAsFile()));
  });
  // Dateien ins Fenster ziehen
  let dc = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files') && !document.querySelector('dialog[open]');
  document.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; dc++; document.body.classList.add('dropping'); });
  document.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; if (--dc <= 0) { dc = 0; document.body.classList.remove('dropping'); } });
  document.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  document.addEventListener('drop', (e) => {
    dc = 0; document.body.classList.remove('dropping');
    if (!hasFiles(e)) return;
    if (e.target.closest && e.target.closest('#bw-drop')) return; // die Ablagefläche in Bauen kümmert sich selbst
    e.preventDefault(); addShots(e.dataTransfer.files);
  });
  const g = $('gshot');
  if (g) g.onchange = (e) => { location.hash = 'bauen'; addShots(e.target.files); e.target.value = ''; };
}
