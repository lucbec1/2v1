// Claude-Aufrufe über die Fähigkeit „sample“ des Artefakts (keine API-Schlüssel, keine Zusatzkosten).
import { getCtx } from './ctx.js';

export function parseJSON(t) {
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('keine Antwort');
  return JSON.parse(t.slice(a, b + 1));
}
export async function ask(prompt, images, onProg) {
  const { sample } = await getCtx();
  if (!sample) throw { code: 'not_granted' };
  const lim = sample.limits ? await sample.limits().catch(() => ({})) : {};
  const opts = { modelTier: 'complex', onText: ({ text }) => onProg && onProg(text || '') };
  if (images && images.length && lim && lim.images) opts.images = images.slice(0, 3);
  const res = await sample(prompt, opts);
  return parseJSON(res.text || '');
}
export const errMsg = (e) => (e && e.code === 'rate_limited' ? 'Gerade zu viele Anfragen, kurz warten' : e && e.code === 'not_granted' ? 'Claude ist für diese App nicht freigegeben' : 'Das hat nicht geklappt, bitte nochmal');

/** Screenshot verkleinern (max. 1600 px, JPEG). */
export async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file);
    const sc = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
  } catch (e) { return file; }
}
export async function toBlobs(list, assetUrl) {
  const out = [];
  for (const x of list) { try { out.push(typeof x === 'string' ? await (await fetch(assetUrl(x))).blob() : x); } catch (e) { /* Bild übersprungen */ } }
  return out;
}
