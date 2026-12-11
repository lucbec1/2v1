// Übernehmen (Schritt 4): Entwürfe in die Bibliothek schreiben, Szene (Screenshots) anhängen, Reihe anlegen.
import { getCtx, slug } from './ctx.js';
import { neueAbnahme } from './abnahme.js';

/** Lädt Blobs als Assets hoch (einmal), gibt die Asset-IDs in Reihenfolge zurück. */
export async function uploadShots(shots) {
  const { assets } = await getCtx();
  const ids = [];
  for (const x of shots) {
    if (typeof x === 'string') { ids.push(x); continue; }
    if (!assets) throw new Error('Bilder können hier nicht gespeichert werden');
    const r = await assets.upload(x, { type: x.type || 'image/jpeg' });
    ids.push(r.id);
  }
  return ids;
}

/** docs: Formen im Schema 2. opts.shots: Blobs oder Asset-IDs. opts.reiheId: gesetzt, wenn alle drei als Reihe gespeichert werden.
 *  opts.durch: wer die Form erstellt hat (abnahme.js DURCH). Alles außer herkunft 'selbst' landet mit Abnahme offen. Gibt die neuen IDs zurück. */
export async function saveForms(docs, { shots = [], reiheId = null, idee = null, durch = 'ki-bauen' } = {}) {
  const { db } = await getCtx();
  if (!db) throw new Error('Datenbank nicht erreichbar');
  const shotIds = shots.length ? await uploadShots(shots) : [];
  const stamp = Date.now().toString(36).slice(-4);
  const ids = [];
  let k = 0;
  for (const d of docs) {
    k++;
    const doc = JSON.parse(JSON.stringify(d));
    if (doc.szene) doc.szene.shots = shotIds;
    doc.reihe = reiheId ? { id: reiheId, pos: (d.reihe && d.reihe.pos) || k } : null;
    // W35: Grundidee + „was ändert sich“ bleiben an der Form, auch wenn nur eine Form übernommen wird
    // 11.12.: Nichts von der KI gilt als fertig, bevor Luca es abgenommen hat
    if (doc.herkunft !== 'selbst') doc.abnahme = neueAbnahme(doc, durch);
    doc.updatedAt = Date.now();
    const id = `werkstatt-${slug(doc.title)}-${stamp}${k}`;
    await db.collection('drills').doc(id).set(doc);
    ids.push(id);
  }
  if (reiheId) {
    await db.collection('reihen').doc(reiheId).set({ title: docs[docs.length - 1].title, drillIds: ids, sceneIds: [], createdAt: Date.now(), ...(idee ? { idee: { satz: idee.satz, auftakt: idee.auftakt, spielrichtung: idee.spielrichtung, kern: idee.kern, merkmal: idee.merkmal, coaching: idee.coaching, stufen: idee.stufen.map((x) => ({ stufe: x.stufe, aenderung: x.aenderung, regel: x.regel })) } } : {}) });
  }
  return ids;
}

export async function patchForm(id, patch) {
  const { db } = await getCtx();
  if (!db) throw new Error('Datenbank nicht erreichbar');
  await db.collection('drills').doc(id).update({ ...patch, updatedAt: Date.now() });
}
