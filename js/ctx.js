// Gemeinsamer Zugriff auf die Fähigkeiten des Artefakts (Datenbank, Claude, Bilder, Downloads) und kleine Helfer.
let P = null;
export function getCtx() {
  if (!P) {
    const use = (n) => (window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null));
    P = Promise.all([use('db'), use('sample'), use('assets'), use('downloads')]).then(([db, sample, assets, downloads]) => ({ db, sample, assets, downloads }));
  }
  return P;
}
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (id) => document.getElementById(id);
let tt;
export function toast(m) {
  const t = $('toast'); if (!t) return;
  t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400);
}
/** Bild-URL zu einer Asset-ID (im Artefakt: /_blob/<id>; die Vorschau darf das überschreiben). */
export const assetUrl = (id) => (window.__assetUrl ? window.__assetUrl(id) : `/_blob/${id}`);
const URLC = new WeakMap();
export const imgUrl = (x) => { if (typeof x === 'string') return assetUrl(x); if (!URLC.has(x)) URLC.set(x, URL.createObjectURL(x)); return URLC.get(x); };
export const slug = (s) => String(s || 'form').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'form';

/** Datei über die Fähigkeit „downloads“ des Artefakts speichern. */
export async function saveFile(filename, data) {
  const { downloads } = await getCtx();
  if (!downloads) { toast('Download hier nicht verfügbar'); return false; }
  try { await downloads.save({ filename, data }); toast('Gespeichert'); return true; }
  catch (e) { if (e && e.code !== 'declined') toast(e.code === 'host_unavailable' ? 'Hier nicht möglich, bitte im Browser öffnen' : 'Download hat nicht geklappt'); return false; }
}
