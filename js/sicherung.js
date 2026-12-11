// Sicherung: alle Formen, Regeln, Reihen und Einheiten als eine JSON-Datei herunterladen (Basis für den Vault-Export).
import { listOnce } from './db.js';
import { saveFile, toast } from './ctx.js';

const SAMMLUNGEN = ['drills', 'rules', 'reihen', 'einheiten'];

export async function sicherungLaden() {
  const daten = { stand: new Date().toISOString(), quelle: '2v1 Werkstatt' };
  for (const c of SAMMLUNGEN) {
    try { daten[c] = await listOnce(c); } catch (e) { daten[c] = []; }
  }
  return daten;
}

export function initSicherung(knopf) {
  if (!knopf) return;
  knopf.onclick = async () => {
    knopf.classList.add('busy');
    try {
      const d = await sicherungLaden();
      const n = SAMMLUNGEN.reduce((s, c) => s + d[c].length, 0);
      if (!n) { toast('Keine Daten gefunden'); return; }
      const tag = d.stand.slice(0, 10);
      const blob = new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' });
      await saveFile(`werkstatt-daten-${tag}.json`, blob);
    } finally { knopf.classList.remove('busy'); }
  };
}
