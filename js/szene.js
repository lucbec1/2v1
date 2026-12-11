// „Szene nachzeichnen“ (11.12.2026): Screenshot als Vorlage unter den Zeichnungseditor legen, Luca zeichnet Spieler,
// Tore, Zonen und Linien darüber. Die App liest das Setup aus der ZEICHNUNG (nicht aus dem Bild, keine KI, keine Kosten)
// und gibt es an „Selbst bauen“ (eine Form) oder an die Peters-Reihe in „Mit KI bauen“ weiter.
import { esc, toast, imgUrl } from './ctx.js';
import { shrink } from './ki.js';
import { mountDrawEditor, emptyDiagram, U, diagramSVG, frameOf } from './pitchdraw.js';
import { einpassen, bildTransform, sichtbereich } from './passpunkte.js';
import { mountBildSetzen } from './bildsetzen.js';
import { SPUREN } from './schema.js';
import { TEILE, SIT_NAMEN, STAGES } from './konst.js';
import { raumText } from './feldschema.js';
import { teilKachel, sitPikto, ebenenPikto, spielerIcon } from './piktos.js';

const KEY = 'ws-szene';
const PAD = 6;
const LANES = { 'fluegel-l': [0, 13.84], 'halbraum-l': [13.84, 24.84], zentrum: [24.84, 43.16], 'halbraum-r': [43.16, 54.16], 'fluegel-r': [54.16, 68] };
const DRB = { tor: [0, 35], uebergang: [35, 70], aufbau: [70, 105] };
const SPUR_KURZ = { 'fluegel-l': 'Flügel links', 'halbraum-l': 'Halbraum links', zentrum: 'Zentrum', 'halbraum-r': 'Halbraum rechts', 'fluegel-r': 'Flügel rechts' };
const ROLLE = { pink: 'OFF', white: 'DEF', amber: 'N' };
const TOR_NAME = { goal: ['großes Tor', 'große Tore'], small: ['kleines Tor', 'kleine Tore'], mini: ['Minitor', 'Minitore'] };

const leer = () => ({ bild: null, bw: 0, bh: 0, op: 0.6, sc: 1, dx: 0, dy: 0, rot: 0, ansicht: 'unter', kal: null, diagram: null, teil: '', idee: '', sits: null, ebenen: 1, bezug: null, stufe: null });
let Z = leer(), root = null, ED = null, BS = null, verschieben = false, ro = null, versucht = false, neuScharf = false;

/* ---------- Lesen der Zeichnung (reine Logik) ---------- */
let ME = U; // Rahmeneinheiten je Meter (neutrale Felder können verkleinert sein: dg.mpe)
const mx = (v) => (v - PAD) / ME; // Rahmeneinheiten → Meter (Breite 0–68, Tiefe 0–105 ab Torlinie oben)
const mm = (v) => v / ME; // Länge in Rahmeneinheiten → Meter
const r1 = (v) => Math.round(v);
const spurVon = (xm) => Object.keys(LANES).find((k) => xm >= LANES[k][0] && xm < LANES[k][1]) || (xm < 0 ? 'fluegel-l' : 'fluegel-r');
const drittelVon = (ym) => (ym < 35 ? 'tor' : ym < 70 ? 'uebergang' : 'aufbau');

/** Setup aus einer Zeichnung (Schema v2) lesen: Besetzung, Raum, Tore, Ball, Abläufe, Zonen, Vorschlag Grundsituation. */
export function erkenne(dg) {
  const its = (dg && dg.items) || [];
  ME = (dg && dg.mpe) || U;
  const raster = dg && dg.v === 2 && dg.field === 'raster';
  const ps = its.filter((i) => i.t === 'p');
  const tws = ps.filter((p) => p.s === 3), feldSp = ps.filter((p) => p.s !== 3);
  const anz = (c) => feldSp.filter((p) => p.c === c).length;
  const e = { off: anz('pink'), def: anz('white'), neu: anz('amber'), tw: tws.length, feld: feldSp.length, raster, leer: !its.length };
  e.besetzung = ps.length ? `${e.off}v${e.def}${e.neu ? ` + ${e.neu} N` : ''}${e.tw ? ` + ${e.tw} TW` : ''}` : '';
  // Namen je Rolle: OFF1, OFF2 … in Zeichenreihenfolge
  const rolle = (p) => (p.s === 3 ? 'TW' : ROLLE[p.c] || 'OFF');
  const gesamt = {}; ps.forEach((p) => { gesamt[rolle(p)] = (gesamt[rolle(p)] || 0) + 1; });
  const zaehler = {}; const name = new Map();
  for (const p of ps) { const r = rolle(p); zaehler[r] = (zaehler[r] || 0) + 1; name.set(p, p.lab && r !== 'TW' ? `${r}${p.lab}` : gesamt[r] > 1 ? `${r}${zaehler[r]}` : r); }
  e.name = (p) => name.get(p) || '?';
  const naechster = (x, y, max = 6, menge = ps) => { let b = null, bd = max; for (const p of menge) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; b = p; } } return b; };
  // Ball
  const ball = its.find((i) => i.t === 'ball');
  e.ballBei = ball ? naechster(ball.x, ball.y, 7) : null;
  // Tore (Tor oben: y in der oberen Hälfte des gezeigten Bereichs)
  const tore = its.filter((i) => TOR_NAME[i.t]);
  const ys = its.flatMap((i) => ('y' in i ? [i.y] : 'y1' in i ? [i.y1, i.y2] : []));
  const mitteY = ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 : 50;
  e.tore = tore.map((t) => ({ t: t.t, oben: t.y <= mitteY, tw: tws.some((w) => Math.hypot(w.x - t.x, w.y - t.y) < 8) }));
  // Linien: Pässe (durchgezogen) und Laufwege/Dribblings (gestrichelt), mit Ablaufnummer
  // 11.12.: methodische Linien (Werkzeug oder ohne Pfeil, fast waagerecht, mind. 8 m) sind keine Aktionen
  const istMethodLinie = (l) => !!l.art || (!l.a && !l.k && Math.abs(l.y2 - l.y1) < 0.2 * Math.abs(l.x2 - l.x1) && mm(Math.abs(l.x2 - l.x1)) >= 8);
  const mls = its.filter((i) => i.t === 'line' && istMethodLinie(i));
  const ls = its.filter((i) => i.t === 'line' && !istMethodLinie(i));
  e.paesse = ls.filter((l) => !l.d).length; e.laeufe = ls.filter((l) => l.d).length;
  e.ablaufAlle = ls.slice().sort((a, b) => (a.k || 99) - (b.k || 99)).map((l) => {
    const von = naechster(l.x1, l.y1, 5) || (ball && Math.hypot(ball.x - l.x1, ball.y - l.y1) < 5 ? e.ballBei : null), nach = naechster(l.x2, l.y2, 5);
    const art = l.d ? 'Laufweg/Dribbling' : 'Pass';
    const ziel = nach && nach !== von ? ` zu ${e.name(nach)}` : ` in Richtung ${SPUR_KURZ[spurVon(mx(l.x2))]}, ${r1(mx(l.y2))} m vor dem Tor`;
    return { k: l.k || null, text: `${art}${von ? ' von ' + e.name(von) : ''}${ziel}`, vonBall: !!(ball && Math.hypot(ball.x - l.x1, ball.y - l.y1) < 5) };
  });
  // Nur der Auftakt zählt (Luca 11.12.: keine Pass-/Aktionsfolgen): Aktion 1, sonst die Linie am Ball, sonst die erste
  const auf = e.ablaufAlle.find((a) => a.k === 1) || e.ablaufAlle.find((a) => a.vonBall) || e.ablaufAlle[0];
  e.ablauf = auf ? [auf] : [];
  // Zonen und Feldgröße
  const zb = (z) => ({ x0: Math.min(z.x, z.x + (z.w || 0)), x1: Math.max(z.x, z.x + (z.w || 0)), y0: Math.min(z.y, z.y + (z.h || 0)), y1: Math.max(z.y, z.y + (z.h || 0)) });
  const drin = (p, z) => { const b = zb(z); return p.x >= b.x0 - 0.5 && p.x <= b.x1 + 0.5 && p.y >= b.y0 - 0.5 && p.y <= b.y1 + 0.5; };
  const alleZ = its.filter((i) => i.t === 'zone');
  // Spielfeld: Werkzeug „Spielfeld“, sonst eine große Zone, in der fast alle Spieler stehen
  const feldZ = alleZ.find((z) => z.art === 'feld') || alleZ.filter((z) => !z.hatch && !z.art && feldSp.length >= 3 && feldSp.filter((p) => drin(p, z)).length >= feldSp.length - feldSp.filter((p) => p.c === 'amber').length && mm(Math.abs(z.w)) * mm(Math.abs(z.h)) > 150).sort((a, b) => Math.abs(b.w * b.h) - Math.abs(a.w * a.h))[0] || null;
  const vzone = (z) => z !== feldZ && !z.hatch && (z.art === 'vzone' || (!z.art && feldSp.some((p) => p.c === 'white' && drin(p, z)) && !feldSp.some((p) => p.c === 'pink' && drin(p, z))));
  e.vzonen = alleZ.filter(vzone).map((z) => ({ z, w: r1(mm(Math.abs(z.w || 0))), h: r1(mm(Math.abs(z.h || 0))), wer: feldSp.filter((p) => p.c === 'white' && drin(p, z)) }));
  e.zonen = alleZ.filter((z) => z !== feldZ && !vzone(z)).map((z) => ({ w: r1(mm(Math.abs(z.w || 0))), h: r1(mm(Math.abs(z.h || 0))), tabu: !!z.hatch || z.art === 'tabu', anspiel: z.art === 'anspiel' }));
  // Linien: Verteidigerlinie (Werkzeug oder ein DEF steht darauf), sonst Durchbruch-/Startlinie
  const aufLinie = (l, p) => { const vx = l.x2 - l.x1, vy = l.y2 - l.y1, L2 = vx * vx + vy * vy || 1, u = Math.max(0, Math.min(1, ((p.x - l.x1) * vx + (p.y - l.y1) * vy) / L2)); return Math.hypot(l.x1 + vx * u - p.x, l.y1 + vy * u - p.y) < 2.2 * U; };
  e.linien = mls.map((l) => { const wer = feldSp.filter((p) => p.c === 'white' && aufLinie(l, p)); const art = l.art || (wer.length ? 'vlinie' : 'dlinie'); return { l, art, wer: art === 'vlinie' ? wer : [], laenge: r1(mm(Math.hypot(l.x2 - l.x1, l.y2 - l.y1))) }; });
  const rahmen = feldZ ? [feldZ] : its.filter((i) => ['cone', 'pole', 'zone', 'goal', 'small', 'mini'].includes(i.t) || (i.t === 'line' && mls.includes(i)));
  const box = (menge) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const i of menge) {
      const pts = i.t === 'zone' ? [[i.x, i.y], [i.x + (i.w || 0), i.y + (i.h || 0)]] : 'x1' in i ? [[i.x1, i.y1], [i.x2, i.y2]] : [[i.x, i.y]];
      for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    return Number.isFinite(x0) ? { w: r1(mm(x1 - x0)), h: r1(mm(y1 - y0)), y0 } : null;
  };
  const gr = feldZ || rahmen.length >= 3 || e.zonen.some((z) => z.w * z.h > 150) ? box(rahmen) : null;
  e.feldMass = gr && gr.w >= 5 && gr.h >= 5 ? gr : null;
  e.feldGezeichnet = !!feldZ;
  // Methodik in Worten (Lucas Fokus: Linien, Zonen, Tore statt Ablauf)
  const vonOben = (y) => (e.feldMass ? (mm(y - e.feldMass.y0) < 1 ? 'an der oberen Feldgrenze' : mm(e.feldMass.y0 + e.feldMass.h * ME - y) < 1 ? 'an der unteren Feldgrenze' : `${r1(mm(y - e.feldMass.y0))} m unter der oberen Feldgrenze`) : raster ? `${r1(mx(y))} m vor dem Tor` : '');
  const namen = (ws) => (ws.length ? ` (${ws.map((p) => e.name(p)).join(', ')} darauf)` : '');
  e.methodik = [
    ...e.linien.map((x) => (x.art === 'vlinie' ? `Verteidigerlinie ${x.laenge} m breit, ${vonOben((x.l.y1 + x.l.y2) / 2)}${namen(x.wer)}` : `Durchbruch-/Startlinie ${x.laenge} m, ${vonOben((x.l.y1 + x.l.y2) / 2)}`)),
    ...e.vzonen.map((x) => `Verteidigerzone ${x.w} × ${x.h} m${x.wer.length ? ` (${x.wer.map((p) => e.name(p)).join(', ')} darin)` : ''}`),
    ...e.zonen.filter((z) => z.tabu).map((z) => `Tabuzone ${z.w} × ${z.h} m`),
    ...e.zonen.filter((z) => z.anspiel).map((z) => `Anspielzone ${z.w} × ${z.h} m`),
  ];
  e.zonen = e.zonen.filter((z) => !z.tabu && !z.anspiel);
  // Raum (nur im Raster): Spuren und Drittel, in denen OFF/DEF, Ball und Zonen liegen (Neutrale stehen oft außen an)
  e.raum = null;
  if (raster) {
    const sp = new Set(), dr = new Set();
    for (const i of its.filter((x) => (x.t === 'p' && x.s !== 3 && x.c !== 'amber') || x.t === 'ball' || x.t === 'zone')) {
      const pts = i.t === 'zone' ? [[i.x, i.y], [i.x + (i.w || 0), i.y + (i.h || 0)]] : [[i.x, i.y]];
      const xs = pts.map((p) => mx(p[0])), yss = pts.map((p) => mx(p[1]));
      const xa = Math.min(...xs), xb = Math.max(...xs), ya = Math.min(...yss), yb = Math.max(...yss);
      Object.keys(LANES).forEach((k) => { if (xb >= LANES[k][0] && xa < LANES[k][1]) sp.add(k); });
      Object.keys(DRB).forEach((k) => { if (yb >= DRB[k][0] && ya < DRB[k][1]) dr.add(k); });
    }
    e.raum = sp.size ? { spuren: SPUREN.filter((s) => sp.has(s)), drittel: ['tor', 'uebergang', 'aufbau'].filter((d) => dr.has(d)) } : null;
  }
  // Kern des 2v1: Ballführender (oder vorderster OFF), nächster Mitspieler, nächster Verteidiger
  const offs = feldSp.filter((p) => p.c === 'pink'), defs = feldSp.filter((p) => p.c === 'white');
  const B = e.ballBei && e.ballBei.c === 'pink' ? e.ballBei : offs.slice().sort((a, b) => b.y - a.y)[0];
  e.sit = null; e.sitGrund = '';
  if (B && offs.length >= 2 && defs.length >= 1) {
    const V = naechster(B.x, B.y, 1e9, defs), M = naechster(B.x, B.y, 1e9, offs.filter((p) => p !== B));
    const tief = (p) => -mx(p.y); // Angriff nach oben: größer = weiter vorne
    const dM = tief(M) - tief(B), dV = tief(V) - tief(B), quer = Math.abs(mx(M.x) - mx(V.x));
    if (Math.abs(dM) < 4 && dV > 3) { e.sit = 'frontal'; e.sitGrund = `${e.name(B)} und ${e.name(M)} auf einer Höhe, ${e.name(V)} vor ihnen`; }
    else if (dM > dV + 2 && dV > 0) { e.sit = 'dahinter'; e.sitGrund = `${e.name(V)} steht zwischen ${e.name(B)} und ${e.name(M)}`; }
    else if (Math.abs(dM - dV) <= 5 && quer > 4) { e.sit = 'seitlich'; e.sitGrund = `${e.name(M)} seitlich neben ${e.name(V)}`; }
    else if (dM > 0 && dM < dV + 2) { e.sit = 'davor'; e.sitGrund = `${e.name(M)} vor ${e.name(V)}, mit dem Rücken zu ihm`; }
    e.kern = { B: e.name(B), M: e.name(M), V: e.name(V) };
  }
  // Hinweise: was für eine gute Form noch fehlt
  e.hinweise = [];
  if (ps.length && !ball) e.hinweise.push('Kein Ball: wo startet die Aktion?');
  if (e.off && !e.def) e.hinweise.push('Kein Verteidiger gezeichnet');
  if (ps.length && !tore.length && !e.linien.some((x) => x.art === 'dlinie') && !e.zonen.length && !its.some((i) => i.t === 'cone')) e.hinweise.push('Kein Ziel: Tor, Minitor oder Durchbruchlinie (E)?');
  if (feldSp.length >= 2 && !e.feldGezeichnet) e.hinweise.push('Kein Spielfeld gezeichnet (Taste F): mit Feldgröße stimmen die Abstände');
  const n = e.off + e.def;
  if (e.feldMass && n) { const a = (e.feldMass.w * e.feldMass.h) / n; if (a < 35) e.hinweise.push(`Feld sehr eng: ${Math.round(a)} m² je Spieler`); else if (a > 350) e.hinweise.push(`Feld sehr groß: ${Math.round(a)} m² je Spieler`); }
  for (let i = 0; i < feldSp.length; i++) for (let j = i + 1; j < feldSp.length; j++) { const a = feldSp[i], b = feldSp[j], d = mm(Math.hypot(a.x - b.x, a.y - b.y)); if (a.c === b.c && d < 3) { e.hinweise.push(`${e.name(a)} und ${e.name(b)} stehen nur ${Math.round(d * 10) / 10} m auseinander`); i = feldSp.length; break; } }
  const fx = feldZ ? zb(feldZ) : null;
  e.positionen = ps.map((p) => `${e.name(p)}${e.ballBei === p ? ' (mit Ball)' : ''}: ${fx ? `im Feld ${r1(mm(p.x - fx.x0))} m von links, ${r1(mm(p.y - fx.y0))} m von oben${raster ? ` (${SPUR_KURZ[spurVon(mx(p.x))]})` : ''}` : raster ? `${SPUR_KURZ[spurVon(mx(p.x))]}, ${r1(mx(p.y))} m vor dem Tor` : `${r1(mx(p.x))}|${r1(mx(p.y))} m`}`);
  return e;
}

/** Text für die KI (Peters-Reihe) und für die Form: das gezeichnete Setup, eindeutig formuliert. */
export function setupText(e, { idee = '', stufe = null } = {}) {
  if (!e || e.leer) return idee;
  const tore = toreText(e);
  return [idee ? `IDEE VON LUCA: ${idee}` : '',
    `AUSGANGSAUFSTELLUNG (von Luca selbst gezeichnet; Tor oben, Angriff nach oben): Besetzung ${e.besetzung}.${e.raum ? ` Raum: ${raumText(e.raum)}.` : ''}${e.feldMass ? ` Feld ca. ${e.feldMass.w} × ${e.feldMass.h} m.` : ''}`,
    e.positionen.length ? `Spieler: ${e.positionen.join('; ')}.` : '',
    tore ? `Tore: ${tore}.` : '',
    e.methodik.length ? `Methodik: ${e.methodik.join('; ')}.` : '',
    e.zonen.length ? `Weitere Zonen: ${e.zonen.map((z) => `${z.w} × ${z.h} m`).join(', ')}.` : '',
    e.ablauf.length ? `Auftakt: ${e.ablauf[0].text}. Danach entscheiden die Spieler (keine vorgegebene Pass-/Laufwegfolge).` : '',
    stufe ? `Die gezeichnete Form entspricht etwa Stufe ${stufe} (${STAGES[stufe - 1].name}).` : '',
    'Dieses Setup ist das Gerüst der Reihe: Besetzung, Raum, Feldgröße, Tore, Linien/Zonen und Auftakt wie gezeichnet übernehmen; von Stufe zu Stufe steigt nur der Druck (z. B. Verteidiger erst auf der Linie/in der Zone, dann frei).'].filter(Boolean).join('\n');
}
function toreText(e) {
  const g = {};
  e.tore.forEach((t) => { const k = `${t.t}|${t.oben ? 'oben' : 'unten'}|${t.tw ? 1 : 0}`; g[k] = (g[k] || 0) + 1; });
  return Object.entries(g).map(([k, n]) => { const [t, wo, tw] = k.split('|'); return `${n} ${TOR_NAME[t][n > 1 ? 1 : 0]} ${wo}${tw === '1' ? ' mit TW' : ''}`; }).join(', ');
}

/* ---------- Zustand ---------- */
let mt;
function merke() { clearTimeout(mt); mt = setTimeout(() => { try { if (ED) Z.diagram = ED.get(); localStorage.setItem(KEY, JSON.stringify(Z)); } catch (e) { try { localStorage.setItem(KEY, JSON.stringify({ ...Z, bild: null })); } catch (x) { /* voll */ } } }, 400); }
function laden() { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); if (x && typeof x === 'object') Z = { ...leer(), ...x }; if (Z.ansicht === 'bild' && !(Z.kal && Z.bild)) Z.ansicht = 'unter'; } catch (e) { /* egal */ } }
const dg = () => (ED ? ED.get() : Z.diagram);
const sitsJetzt = (e) => (Z.sits ? Z.sits : e.sit ? [e.sit] : []);
const bezugJetzt = (e) => Z.bezug || (sitsJetzt(e).length ? 'direkt' : !e.feld ? null : e.off > e.def ? 'indirekt' : 'keiner');
const fehlt = (e) => [!Z.teil && 'Teil der Einheit', !(e.feld >= 1) && 'mindestens ein Feldspieler in der Zeichnung'].filter(Boolean);

/** Bild übernehmen: Datei, Blob oder Asset-ID. Wird verkleinert und als Daten-URL gemerkt. */
export async function addBild(x) {
  if (!x) return;
  let blob = x;
  try {
    if (typeof x === 'string') blob = await (await fetch(imgUrl(x))).blob();
    if (!blob.type || !blob.type.startsWith('image/')) { toast('Das ist kein Bild'); return; }
    blob = await shrink(blob);
    const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    Object.assign(Z, { bild: url, bw: img.naturalWidth, bh: img.naturalHeight, sc: 1, dx: 0, dy: 0, rot: 0, kal: null, ansicht: Z.ansicht === 'bild' ? 'unter' : Z.ansicht });
    if (!(dg()?.items || []).length) Z.diagram = emptyDiagram(['tor', 'uebergang']);
    render(); merke();
  } catch (e) { toast('Bild ließ sich nicht öffnen'); }
}
/** Daten-URL → Blob ohne fetch (die Sicherheitsregeln des Artefakts sperren fetch auf data:). */
export function dataBlob(u) {
  const [kopf, daten] = String(u).split(',');
  const typ = (/data:([^;]+)/.exec(kopf) || [])[1] || 'image/jpeg';
  const bin = atob(daten || ''); const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: typ });
}

/* ---------- Bild unter der Zeichnung ---------- */
function legeBild() {
  const host = root && root.querySelector('#sz-draw'); if (!host) return;
  let bg = host.querySelector('.sz-bg');
  const svg = host.querySelector('.dg-canvas');
  const an = !!(Z.bild && Z.ansicht === 'unter' && svg);
  host.classList.toggle('sz-unter', an);
  if (!an) { if (bg) bg.remove(); return; }
  if (!bg) { bg = document.createElement('div'); bg.className = 'sz-bg'; bg.innerHTML = '<img alt="Screenshot als Vorlage"><div class="sz-move" title="Bild ziehen verschiebt, Mausrad vergrößert"></div>'; host.appendChild(bg); bindMove(bg); }
  const h = host.getBoundingClientRect(), s = svg.getBoundingClientRect();
  Object.assign(bg.style, { left: `${s.left - h.left}px`, top: `${s.top - h.top}px`, width: `${s.width}px`, height: `${s.height}px` });
  const img = bg.querySelector('img');
  if (img.getAttribute('src') !== Z.bild) img.src = Z.bild;
  // Eingepasst (Passpunkte): Bild perspektivisch aufs Feld, Maßstab stimmt
  const d = dg();
  if (Z.kal && Z.kal.H && d && d.v === 2 && d.field === 'raster') {
    const p0 = (Z.kal.paare || [])[0];
    Object.assign(img.style, { left: '0px', top: '0px', width: `${Z.bw}px`, height: `${Z.bh}px`, opacity: Z.op, transformOrigin: '0 0',
      transform: bildTransform(Z.kal.H, { fr: frameOf(d), w: s.width, h: s.height, me: U, pad: PAD, ref: p0 ? [p0.ix, p0.iy] : [Z.bw / 2, Z.bh / 2] }) });
    bg.classList.remove('on');
    return;
  }
  img.style.left = ''; img.style.top = ''; img.style.transformOrigin = '';
  const quer = Z.rot % 180 !== 0, iw = Z.bw || 16, ih = Z.bh || 9;
  const base = Math.min(s.width / (quer ? ih : iw), s.height / (quer ? iw : ih));
  Object.assign(img.style, { width: `${iw * base}px`, height: `${ih * base}px`, opacity: Z.op, transform: `translate(-50%,-50%) translate(${Z.dx * s.width}px,${Z.dy * s.height}px) rotate(${Z.rot}deg) scale(${Z.sc})` });
  bg.classList.toggle('on', verschieben);
}
function bindMove(bg) {
  const mv = bg.querySelector('.sz-move');
  let st = null;
  mv.addEventListener('pointerdown', (e) => { st = { x: e.clientX, y: e.clientY, dx: Z.dx, dy: Z.dy }; mv.setPointerCapture(e.pointerId); });
  mv.addEventListener('pointermove', (e) => { if (!st) return; const r = bg.getBoundingClientRect(); Z.dx = st.dx + (e.clientX - st.x) / r.width; Z.dy = st.dy + (e.clientY - st.y) / r.height; legeBild(); });
  mv.addEventListener('pointerup', () => { st = null; merke(); });
  mv.addEventListener('wheel', (e) => { e.preventDefault(); Z.sc = Math.max(0.2, Math.min(6, Z.sc * Math.exp(-e.deltaY * 0.0015))); legeBild(); syncRegler(); merke(); }, { passive: false });
}
function syncRegler() { const g = root && root.querySelector('[data-r="sc"]'); if (g) g.value = Z.sc; }

/* ---------- Darstellung ---------- */
const chip = (on, attrs, label, tip = '', aria = '') => `<button type="button" class="chip${aria ? ' pk-chip' : ''}${on ? ' on' : ''}" ${attrs} aria-pressed="${!!on}"${aria ? ` aria-label="${esc(aria)}"` : ''}${tip ? ` data-tipkey="${esc(tip)}"` : ''}>${label}</button>`;
const I = {
  bild: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/>',
  dreh: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>',
  move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  weg: '<path d="M6 6l12 12M18 6L6 18"/>',
  pp: '<path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3"/><circle cx="12" cy="12" r="2.2"/><path d="M12 5v3M12 16v3M5 12h3M16 12h3"/>',
};
const ico = (p) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;

function bildLeiste() {
  if (!Z.bild) {
    return `<label class="drop sz-drop" id="sz-drop" title="Screenshot wählen, einfügen (⌘V / Strg+V) oder hierher ziehen">${ico(I.bild)}<b>Screenshot als Vorlage</b><span>wählen, einfügen (⌘V / Strg+V) oder hierher ziehen</span><input type="file" accept="image/*" id="sz-file"></label>`;
  }
  return `<div class="sz-bar">
    <div class="seg sz-seg" role="group" aria-label="Wo zeichnest du?">${Z.kal ? `<button type="button" data-z="ansicht:bild" class="${Z.ansicht === 'bild' ? 'on' : ''}" title="Im Original-Screenshot setzen: Spieler, Ball, Tore und Hütchen dorthin klicken, wo sie im Bild stehen. Die App rechnet aufs Feld um.">Im Bild</button><button type="button" data-z="ansicht:unter" class="${Z.ansicht === 'unter' ? 'on' : ''}" title="Auf dem Spielfeld zeichnen (Linien, Zonen, Pfeile). Das Bild liegt entzerrt darunter.">Auf dem Feld</button>` : `<button type="button" data-z="ansicht:unter" class="${Z.ansicht === 'unter' ? 'on' : ''}" title="Screenshot unter der Zeichnung: direkt darüber nachzeichnen">Darunter</button>`}<button type="button" data-z="ansicht:neben" class="${Z.ansicht === 'neben' ? 'on' : ''}" title="Screenshot neben der Zeichnung">Daneben</button></div>
    ${Z.ansicht !== 'neben' ? `<button type="button" class="ghost sm sz-pp${Z.kal ? ' on' : ''}" data-z="einpassen" title="${Z.kal ? 'Eingepasst über Passpunkte. Klicken zum Prüfen oder Ändern.' : 'Mindestens 4 feste Punkte (Ecken, Strafraum, 11-m-Punkt, Mittelkreis …) im Bild markieren: das Bild wird maßstabsgetreu aufs Feld entzerrt, auch bei TV-Perspektive'}">${ico(I.pp)}<span>${Z.kal ? `Eingepasst · ${(Z.kal.paare || []).length} Punkte` : 'Einpassen'}</span></button>
    ${Z.ansicht === 'bild' ? '' : `<label class="sz-rg" title="Wie kräftig das Bild unter der Zeichnung liegt"><span>Deckkraft</span><input type="range" min="0.15" max="1" step="0.05" value="${Z.op}" data-r="op"></label>`}
    ${Z.kal || Z.ansicht === 'bild' ? '' : `<label class="sz-rg" title="Bild vergrößern oder verkleinern (auch Mausrad im Modus „Bild ausrichten“)"><span>Größe</span><input type="range" min="0.3" max="4" step="0.05" value="${Z.sc}" data-r="sc"></label>
    <button type="button" class="ghost sm${verschieben ? ' on' : ''}" data-z="schieben" aria-pressed="${verschieben}" title="Bild mit der Maus verschieben, Mausrad vergrößert. Solange aktiv, ist das Zeichnen gesperrt.">${ico(I.move)}<span>${verschieben ? 'Fertig' : 'Ausrichten'}</span></button>
    <button type="button" class="ghost sm" data-z="dreh" title="Bild um 90° drehen (TV-Bilder liegen quer, das Feld steht hoch)" aria-label="Bild um 90° drehen">${ico(I.dreh)}</button>`}` : ''}
    <label class="ghost sm sz-file" title="Anderen Screenshot nehmen" aria-label="Anderen Screenshot nehmen">${ico(I.bild)}<input type="file" accept="image/*" id="sz-file"></label>
    <button type="button" class="ghost sm" data-z="bildweg" title="Screenshot entfernen, Zeichnung bleibt">${ico(I.weg)}</button>
  </div>`;
}

function erkanntHtml(e) {
  if (e.leer) return `<section class="sb-sec sz-erkannt"><h2>Erkannt aus deiner Zeichnung</h2><p class="note">Zeichne das Spielfeld (F), die Spieler (Taste 1 OFF, 2 DEF, 3 N, groß = TW), Tore (T, K, M), Verteidigerlinie (G), Verteidigerzone (W), Durchbruchlinie (E) und den Ball (B). Pass- oder Laufwege braucht es nicht, höchstens den Auftakt. Hier steht dann, was die App daraus liest.</p></section>`;
  const zeile = (k, v) => (v ? `<div class="sz-z"><span class="lbl">${k}</span><span>${v}</span></div>` : '');
  const tore = toreText(e);
  return `<section class="sb-sec sz-erkannt"><h2>Erkannt aus deiner Zeichnung</h2>
    ${e.besetzung ? `<div class="sz-bes"><b>${esc(`${e.off} v ${e.def}`)}</b>${e.neu ? `<span class="tag">+ ${e.neu} N</span>` : ''}${e.tw ? `<span class="tag">${spielerIcon('tw', 14)} + ${e.tw} TW</span>` : ''}<span class="note">${e.off > e.def ? `Überzahl +${e.off - e.def}` : e.off === e.def ? 'Gleichzahl' : `Unterzahl ${e.off - e.def}`}${e.neu ? ', mit Neutralen' : ''}</span></div>` : ''}
    <div class="sz-zeilen">
      ${zeile('Raum', e.raum ? esc(raumText(e.raum)) : e.raster ? '' : 'Feld ohne Raumbezug')}
      ${zeile('Feld', e.feldMass ? `ca. ${e.feldMass.w} × ${e.feldMass.h} m` : '')}
      ${zeile('Tore', tore ? esc(tore) : '')}
      ${zeile('Ball', e.ballBei ? `bei ${esc(e.ballBei ? e.name(e.ballBei) : '')}` : '')}
      ${zeile('Methodik', e.methodik.length ? `<ul class="sz-ab">${e.methodik.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : '')}
      ${zeile('Zonen', e.zonen.length ? esc(e.zonen.map((z) => `${z.w} × ${z.h} m`).join(', ')) : '')}
      ${zeile('Auftakt', e.ablauf.length ? esc(e.ablauf[0].text) : '')}
    </div>
    ${e.hinweise.length ? `<p class="note sz-hin">${e.hinweise.map(esc).join(' · ')}</p>` : ''}
  </section>`;
}

function ideeHtml(e) {
  const sits = sitsJetzt(e), bez = bezugJetzt(e), f = fehlt(e);
  return `<section class="sb-sec sz-idee"><h2>Deine Idee</h2>
    <div class="grp"><div class="lbl">Teil der Einheit</div><div class="tiles${versucht && !Z.teil ? ' need' : ''}">${TEILE.map((t) => `<button type="button" class="tile${Z.teil === t.id ? ' on' : ''}" data-z="teil:${t.id}" data-tipkey="teil:${t.id}">${teilKachel(t.id)}<span>${t.name}</span></button>`).join('')}</div></div>
    <div class="grp"><label class="lbl" for="sz-idee">Worum geht es? <small class="opt">ein Satz, optional</small></label><input type="text" id="sz-idee" value="${esc(Z.idee)}" placeholder="z. B. AV überspielen: 2v1 auf dem Flügel nach Seitenverlagerung" maxlength="160"></div>
    <div class="sb-2">
      <div class="grp"><div class="lbl">2v1-Bezug</div><div class="row">${[['direkt', 'direkt'], ['indirekt', 'indirekt'], ['keiner', 'kein 2v1-Bezug']].map(([id, n]) => chip(bez === id, `data-z="bezug:${id}"`, n, 'bezug:' + id)).join('')}</div>
        ${bez !== 'keiner' ? `<div class="lbl">Grundsituation ${!Z.sits && e.sit ? '<small class="opt">aus der Zeichnung vorgeschlagen</small>' : ''}</div><div class="row">${Object.keys(SIT_NAMEN).map((s) => chip(sits.includes(s), `data-z="sit:${s}"`, sitPikto(s, 28), 'sit:' + s, SIT_NAMEN[s])).join('')}</div><div class="row">${chip(Z.ebenen !== 2, 'data-z="ebenen:1"', ebenenPikto(1, 28), 'ebenen:1', '1 Ebene')}${chip(Z.ebenen === 2, 'data-z="ebenen:2"', ebenenPikto(2, 28), 'ebenen:2', '2 Ebenen')}</div>
        ${!Z.sits && e.sit ? `<p class="note">${esc(SIT_NAMEN[e.sit])}: ${esc(e.sitGrund)}</p>` : ''}` : ''}</div>
      <div class="grp"><div class="lbl">Deine Zeichnung ist etwa <small class="opt">optional</small></div><div class="row">${STAGES.map((s) => chip(Z.stufe === s.n, `data-z="stufe:${s.n}"`, `${s.n} ${esc(s.short)}`, 'stufe:' + s.n)).join('')}</div></div>
    </div>
  </section>
  <div class="sz-fuss">
    <button type="button" class="go narrow${f.length ? ' wartet' : ''}" data-z="reihe" title="Die KI baut aus deinem Setup eine methodische Reihe nach Peters (Gerüst bleibt, nur der Druck steigt). Du bestätigst vorher Raum und Grundsituation.">Peters-Reihe daraus bauen</button>
    <button type="button" class="ghost" data-z="form" title="Ohne KI: alle Felder aus der Zeichnung vorbelegt in „Selbst bauen“ öffnen, dort ergänzen und speichern">Als eine Form anlegen</button>
    <button type="button" class="ghost sm sz-neu${neuScharf ? ' armed' : ''}" data-z="neu" title="Bild und Zeichnung verwerfen">${neuScharf ? 'Nochmal klicken: alles leeren' : 'Neu anfangen'}</button>
    ${versucht && f.length ? `<span class="note sb-fehlt">Noch offen: ${f.join(' · ')}</span>` : '<span class="note">Gelesen wird nur deine Zeichnung, nicht das Bild. Der Screenshot hängt später an der Form.</span>'}
  </div>`;
}

function rechtsHtml() {
  const e = erkenne(dg());
  return `${Z.bild && Z.ansicht === 'neben' ? `<section class="sb-sec sz-neben"><img src="${Z.bild}" alt="Screenshot als Vorlage"></section>` : ''}${imBild() ? feldVorschau() : ''}${erkanntHtml(e)}${ideeHtml(e)}`;
}

const imBild = () => !!(Z.bild && Z.kal && Z.kal.H && Z.ansicht === 'bild');
function feldVorschau() {
  const d = Z.diagram;
  return `<section class="sb-sec sz-feldv"><div class="sz-feldv-k"><h3>Auf dem Feld</h3><button type="button" class="ghost sm" data-z="ansicht:unter" title="Zum Spielfeld wechseln: dort Linien, Zonen, Pfeile und Verteidigerlinien zeichnen">Linien &amp; Zonen zeichnen</button></div>
    <div class="sz-feldv-b">${d && (d.items || []).length ? diagramSVG(d, 'dg-view') : '<p class="note">Setz im Bild die Spieler, den Ball und die Tore. Hier siehst du sofort, wie das maßstabsgetreu auf dem Feld steht.</p>'}</div></section>`;
}
function render() {
  if (!root) return;
  if (ED && ED.get) Z.diagram = ED.get();
  root.innerHTML = `<div class="sz${imBild() ? ' sz-imbild' : ''}">
    ${Z.bild ? '' : '<p class="note sz-intro">Screenshot rein, Setup selbst darüber zeichnen. Die App liest Besetzung, Spielfeld, Tore, Verteidigerlinien und -zonen aus deiner Zeichnung und baut daraus eine Form oder eine Peters-Reihe.</p>'}
    <div class="sb-grid">
      <div class="sb-links"><section class="sb-sec sz-links">${bildLeiste()}<div id="sz-draw" class="sz-draw"></div></section></div>
      <div class="sb-rechts" id="sz-rechts">${rechtsHtml()}</div>
    </div></div>`;
  mountEditor();
  bindDrop();
}
function paintRechts() { const h = root && root.querySelector('#sz-rechts'); if (!h) return; const a = document.activeElement, id = a && a.id, pos = a && a.selectionStart; h.innerHTML = rechtsHtml(); if (id) { const n = root.querySelector('#' + id); if (n && n !== a) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { /* egal */ } } } }

function mountEditor() {
  const host = root.querySelector('#sz-draw'); if (!host) return;
  ED && ED.destroy && ED.destroy(); ED = null;
  BS && BS.destroy(); BS = null;
  if (imBild()) {
    if (!Z.diagram) Z.diagram = startDiagramm();
    Z.diagram.items = Z.diagram.items || [];
    ro && ro.disconnect();
    BS = mountBildSetzen(host, { bild: Z.bild, bw: Z.bw, bh: Z.bh, H: Z.kal.H, paare: Z.kal.paare || [], dg: Z.diagram, onChange: () => { paintRechts(); merke(); } });
    return;
  }
  ED = mountDrawEditor(host, Z.diagram || emptyDiagram(['tor', 'uebergang']), { drittel: ['tor', 'uebergang'] });
  const svg = host.querySelector('.dg-canvas');
  ro && ro.disconnect();
  if (svg && typeof ResizeObserver === 'function') { ro = new ResizeObserver(() => legeBild()); ro.observe(svg); ro.observe(host); }
  legeBild();
}
function bindDrop() {
  const f = root.querySelector('#sz-file'); if (f) f.onchange = (e) => { addBild(e.target.files[0]); e.target.value = ''; };
  const d = root.querySelector('#sz-drop');
  if (d) { d.ondragover = (e) => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over'); d.ondrop = (e) => { e.preventDefault(); e.stopPropagation(); d.classList.remove('over'); addBild(e.dataTransfer.files[0]); }; }
}

/* ---------- Übergaben ---------- */
function paket() {
  const d = dg(), e = erkenne(d), sits = sitsJetzt(e), bez = bezugJetzt(e);
  const raum = e.raum ? { spuren: e.raum.spuren, drittel: e.raum.drittel } : { spuren: [], drittel: [] };
  const kurz = `Aus deiner Zeichnung: ${e.besetzung}${e.raum ? ' · ' + raumText(e.raum) : ''}${e.ballBei ? ' · Ball bei ' + e.name(e.ballBei) : ''}.`;
  const lesart = {
    kurz, begruendung: `Gelesen aus der Zeichnung, nicht aus dem Bild.${!Z.sits && e.sit ? ` Grundsituation vorgeschlagen: ${SIT_NAMEN[e.sit]} (${e.sitGrund}).` : ''}`,
    raum: { ...raum, sicher: raum.spuren.length > 0 && raum.drittel.length > 0 },
    grundsituationen: bez === 'keiner' ? [] : sits.map((s) => ({ sit: s, ebenen: Z.ebenen === 2 ? 2 : 1 })), bezug2v1: bez || 'keiner', phase: '', element: '', hasShots: false,
  };
  return { d, e, lesart, sits, bez, text: setupText(e, { idee: Z.idee.trim(), stufe: Z.stufe }) };
}
async function zurReihe() {
  const p = paket();
  if (fehlt(p.e).length) { versucht = true; paintRechts(); return; }
  const shots = Z.bild ? [dataBlob(Z.bild)] : [];
  window.__ws.reiheAus({ teil: Z.teil, feld: p.e.feld, tw: p.e.tw, text: p.text, lesart: p.lesart, szene: { diagram: p.d, titel: Z.idee.trim() || `Szene ${p.e.besetzung}`, shots, zurueck: true } });
}
function zurForm() {
  const p = paket(), e = p.e;
  if (!(e.feld >= 1)) { versucht = true; paintRechts(); return; }
  const tore = toreText(e);
  const org = [e.feldMass ? `Feld ca. ${e.feldMass.w} × ${e.feldMass.h} m` : '', `Besetzung ${e.besetzung}`, tore ? `Tore: ${tore}` : '', ...e.methodik, ...e.zonen.map((z) => `Zone ${z.w} × ${z.h} m`)].filter(Boolean).join('\n');
  const ablauf = [e.ballBei ? `Start: Ball bei ${e.name(e.ballBei)}` : '', ...e.ablauf.map((a) => `Auftakt: ${a.text}`), 'Danach frei: die Spieler entscheiden'].filter(Boolean).join('\n');
  window.__ws.selbstMit({
    title: (Z.idee.trim() || `Szene ${e.besetzung}${e.raum ? ' – ' + raumText(e.raum) : ''}`).slice(0, 90), part: Z.teil, feld: e.feld, tw: e.tw,
    raum: e.raum ? { bezug: 'feld', spuren: e.raum.spuren, drittel: e.raum.drittel } : e.raster ? null : { bezug: 'keiner' },
    bezug2v1: p.bez, sits: p.bez === 'keiner' ? [] : p.sits, ebenen: Z.ebenen, stufe: Z.stufe, ziel: Z.idee.trim(), org, ablauf, diagram: p.d,
    szene: { bild: Z.bild, text: Z.idee.trim(), lesart: p.lesart },
  });
}
/** Aus einer gespeicherten Form (z. B. nach „Selbst bauen“) die Peters-Reihe starten. */
export function reiheAusForm(d) {
  if (!d) return;
  const e = erkenne(d.diagram);
  const ziel = String(d.description || '').split('\n').find((z) => z.trim() && !z.startsWith('#')) || '';
  const lesart = {
    kurz: `Aus „${d.title}“: ${e.besetzung || `${d.spieler?.feld || '?'} Feldspieler`}${d.raum && d.raum.bezug === 'feld' ? ' · ' + raumText(d.raum) : ''}.`,
    begruendung: 'Gelesen aus der Form und ihrer Zeichnung.',
    raum: { spuren: d.raum?.spuren || [], drittel: d.raum?.drittel || [], sicher: !!((d.raum?.spuren || []).length && (d.raum?.drittel || []).length) },
    grundsituationen: d.bezug2v1 === 'keiner' ? [] : (d.grundsituationen || []).map((g) => ({ sit: g.sit, ebenen: g.ebenen === 2 ? 2 : 1 })), bezug2v1: d.bezug2v1 || ((d.grundsituationen || []).length ? 'direkt' : 'keiner'), phase: '', element: '', hasShots: false,
  };
  window.__ws.reiheAus({ teil: d.part, feld: d.spieler?.feld || e.feld || 1, tw: d.spieler?.tw ?? e.tw, text: setupText(e, { idee: [d.title, ziel].filter(Boolean).join(' – '), stufe: d.stufe }), lesart, szene: { diagram: d.diagram, titel: d.title, shots: d.szene?.shots || [], zurueck: false } });
}

/* ---------- Einpassen über Passpunkte ---------- */
/** Leere Rasterzeichnung mit den Dritteln, die das eingepasste Bild zeigt. */
function startDiagramm() {
  let ds = ['tor', 'uebergang'];
  if (Z.kal && Z.kal.H) {
    const sb = sichtbereich(Z.kal.H, Z.bw, Z.bh, Z.kal.paare || []);
    if (sb) { const x = [['tor', 0, 35], ['uebergang', 35, 70], ['aufbau', 70, 105]].filter(([, a, b]) => sb[1] > a + 3 && sb[0] < b - 3).map((y) => y[0]); if (x.length) ds = x; }
  }
  return emptyDiagram(ds);
}
async function kalibrieren() {
  if (!Z.bild) return;
  verschieben = false;
  const r = await einpassen({ bild: Z.bild, bw: Z.bw, bh: Z.bh, paare: (Z.kal && Z.kal.paare) || [] });
  if (!r) return;
  if (r.weg) { Z.kal = null; if (Z.ansicht === 'bild') Z.ansicht = 'unter'; render(); merke(); toast('Einpassung entfernt'); return; }
  Z.kal = { paare: r.paare, H: r.H };
  Z.ansicht = 'bild';
  // Leere Zeichnung: Ausschnitt auf die Drittel stellen, die das Bild zeigt
  const d = dg();
  if (d && d.v === 2 && d.field === 'raster' && !(d.items || []).length) {
    const sb = sichtbereich(r.H, Z.bw, Z.bh, r.paare);
    if (sb) { const ds = [['tor', 0, 35], ['uebergang', 35, 70], ['aufbau', 70, 105]].filter(([, a, b]) => sb[1] > a + 3 && sb[0] < b - 3).map((x) => x[0]); if (ds.length) Z.diagram = { ...d, drittel: ds }; }
  }
  if (ED && ED.get && Z.diagram !== d) { ED.destroy && ED.destroy(); ED = null; }
  render(); merke(); toast('Eingepasst. Jetzt Spieler, Ball und Tore direkt im Bild setzen.');
}

/* ---------- Eingaben ---------- */
function onClick(e) {
  const x = e.target.closest('[data-z]'); if (!x || !root.contains(x)) return;
  const [k, v] = x.dataset.z.split(':');
  const eNow = () => erkenne(dg());
  if (k === 'ansicht') { Z.ansicht = v; verschieben = false; render(); merke(); return; }
  if (k === 'schieben') { verschieben = !verschieben; x.classList.toggle('on', verschieben); x.setAttribute('aria-pressed', verschieben); x.lastChild.textContent = verschieben ? 'Fertig' : 'Ausrichten'; legeBild(); return; }
  if (k === 'einpassen') { kalibrieren(); return; }
  if (k === 'dreh') { Z.rot = (Z.rot + 90) % 360; legeBild(); merke(); return; }
  if (k === 'bildweg') { Z.bild = null; Z.kal = null; Z.ansicht = 'unter'; verschieben = false; render(); merke(); return; }
  if (k === 'neu') {
    if (!neuScharf) { neuScharf = true; paintRechts(); setTimeout(() => { if (neuScharf) { neuScharf = false; paintRechts(); } }, 2500); return; }
    neuScharf = false; ED && ED.destroy && ED.destroy(); ED = null; BS && BS.destroy(); BS = null; Z = leer(); versucht = false; verschieben = false; render(); merke(); return;
  }
  if (k === 'reihe') { zurReihe(); return; }
  if (k === 'form') { zurForm(); return; }
  if (k === 'teil') Z.teil = Z.teil === v ? '' : v;
  else if (k === 'bezug') { Z.bezug = v; if (v === 'keiner') Z.sits = []; }
  else if (k === 'sit') { const cur = sitsJetzt(eNow()); Z.sits = cur.includes(v) ? cur.filter((s) => s !== v) : [...cur, v]; if (Z.sits.length && Z.bezug === 'keiner') Z.bezug = 'direkt'; }
  else if (k === 'ebenen') Z.ebenen = +v;
  else if (k === 'stufe') Z.stufe = Z.stufe === +v ? null : +v;
  else return;
  paintRechts(); merke();
}
function onInput(e) {
  const t = e.target;
  if (t.id === 'sz-idee') { Z.idee = t.value; merke(); return; }
  if (t.dataset.r) { Z[t.dataset.r] = +t.value; legeBild(); merke(); }
}

export function mountSzene(view) {
  if (!view || document.getElementById('szene-root')) return;
  const l = document.createElement('link'); l.id = 'css-szene'; l.rel = 'stylesheet'; l.href = new URL('../css/szene.css', import.meta.url).href;
  // ans Ende von body (wie review.css), damit die Regeln nach app.css greifen
  document.body.appendChild(l);
  root = document.createElement('div'); root.id = 'szene-root'; root.hidden = true;
  view.appendChild(root);
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  // Zeichnung geändert → Erkanntes neu lesen
  const neu = () => { setTimeout(() => { paintRechts(); legeBild(); merke(); }, 0); };
  root.addEventListener('pointerup', (e) => { if (e.target.closest('#sz-draw')) neu(); });
  root.addEventListener('click', (e) => { if (e.target.closest('#sz-draw .dg-b')) neu(); });
  document.addEventListener('keyup', (e) => { if (!root.hidden && !e.target.closest('input,textarea,select')) neu(); });
  window.addEventListener('resize', () => legeBild());
  laden();
}
/** Rahmen aus Einheiten: Teil der Einheit vorbelegen. */
export function szeneRahmen(r) { if (r && r.teil && !Z.teil) { Z.teil = r.teil; if (root && root.firstChild) paintRechts(); merke(); } }
/** Wird sichtbar: einmal aufbauen (Editor braucht sichtbare Fläche zum Ausmessen). */
export function zeigeSzene() { if (!root) return; if (!root.firstChild) render(); else legeBild(); }
