// Sprint 5 (W39): Zeichnen über Bausteine statt geschätzter Koordinaten.
// Die KI beschreibt die Zeichnung nur noch mit Rollen und Feldmarken (Spur, Lage in der Spur, Abstand zur Torlinie)
// und mit Aktionen von Rolle zu Rolle. Die App rechnet daraus die Positionen und zieht die Pfeile selbst.
// Ergebnis sind Items in Metern (x 0–68, y 0–105, Tor oben) wie bisher, damit rasterDiagram/aufraeumen unverändert bleiben.
// Reine Logik ohne DOM (in Node testbar).
import { SPUREN } from './schema.js';

const LANES = { 'fluegel-l': [0, 13.84], 'halbraum-l': [13.84, 24.84], zentrum: [24.84, 43.16], 'halbraum-r': [43.16, 54.16], 'fluegel-r': [54.16, 68] };
const DR = { tor: [0, 35], uebergang: [35, 70], aufbau: [70, 105] };
const ORDER = ['tor', 'uebergang', 'aufbau'];
const ALIAS = { links: 'fluegel-l', rechts: 'fluegel-r', mitte: 'zentrum', zentral: 'zentrum', 'fluegel-links': 'fluegel-l', 'fluegel-rechts': 'fluegel-r', 'halbraum-links': 'halbraum-l', 'halbraum-rechts': 'halbraum-r', hl: 'halbraum-l', hr: 'halbraum-r', fl: 'fluegel-l', fr: 'fluegel-r', z: 'zentrum' };
const TEAM = { off: 'pink', angriff: 'pink', a: 'pink', def: 'white', abwehr: 'white', v: 'white', neutral: 'amber', n: 'amber', anspieler: 'amber' };
const f1 = (v) => Math.round(v * 10) / 10;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d) => (v !== null && v !== '' && Number.isFinite(+v) ? +v : d);
const key = (s) => String(s || '').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/ü/g, 'ue').replace(/ä/g, 'ae').replace(/ö/g, 'oe');
const spurOf = (s, fb = 'zentrum') => { const k = key(s); return SPUREN.includes(k) ? k : ALIAS[k] || fb; };
// OFF1/DEF1 (Schreibweise im Text) = A1/V1 (intern)
const idOf = (s) => String(s || '').trim().toUpperCase().replace(/\s+/g, '').replace(/^OFF(?=\d)/, 'A').replace(/^DEF(?=\d)/, 'V');

/** Tiefenbereich (Meter ab Torlinie oben), der im Raum gezeigt wird. */
export function tiefenBereich(raum) {
  if (!raum || raum.bezug === 'keiner') return [0, 105];
  const ds = (raum.drittel || []).filter((d) => DR[d]);
  if (!ds.length) return [35, 70];
  const idx = ds.map((d) => ORDER.indexOf(d));
  return [DR[ORDER[Math.min(...idx)]][0], DR[ORDER[Math.max(...idx)]][1]];
}

/** x in Metern: Mitte der Spur, „innen/aussen“ bzw. „links/rechts“ verschiebt um ein Viertel der Spurbreite. */
export function xVon(spur, lage) {
  const [a, b] = LANES[spurOf(spur)], w = b - a, m = (a + b) / 2;
  const l = key(lage);
  const rechtsSeite = (spurOf(spur)).endsWith('-r');
  if (l === 'links') return m - w / 4;
  if (l === 'rechts') return m + w / 4;
  if (l === 'innen') return rechtsSeite ? m - w / 4 : spurOf(spur) === 'zentrum' ? m : m + w / 4;
  if (l === 'aussen') return rechtsSeite ? m + w / 4 : spurOf(spur) === 'zentrum' ? m : m - w / 4;
  if (l === 'linie' || l === 'seitenlinie') return rechtsSeite ? 66.5 : 1.5;
  return m;
}

/** Peters-Grundaufbauten (W39): Lage von Mitspieler und Verteidiger relativ zum Ballführer A1, Spielrichtung oben.
 *  dx positiv = zur Feldmitte hin (auf Flügel/Halbraum rechts also nach links). */
export const GRUNDAUFBAUTEN = {
  frontal: { A2: [12, 0], V1: [6, -10] }, // Ballführer und Mitspieler nebeneinander frontal auf den Verteidiger
  seitlich: { V1: [0, -9], A2: [11, -9] }, // Mitspieler neben dem Gegenspieler
  dahinter: { V1: [0, -8], A2: [5, -17], V2: [9, -25] }, // Mitspieler hinter dem Gegenspieler (zwei Ebenen)
  davor: { A2: [2, -8], V1: [2, -12.5] }, // Mitspieler vor dem Gegenspieler, mit dem Rücken zum Verteidiger
};
/** Positionen der Kernrollen aus dem Grundaufbau. aufbau = { sit, spur, lage, m } (Ort des Ballführers A1). */
export function grundaufbauOrte(aufbau, tief) {
  const t = GRUNDAUFBAUTEN[key(aufbau && aufbau.sit)];
  if (!t) return new Map();
  const ax = xVon(aufbau.spur, aufbau.lage), ay = tief(aufbau.m, 30);
  const dir = ax > 34 ? -1 : 1;
  const out = new Map([['A1', { x: ax, y: ay }]]);
  for (const [id, [dx, dy]] of Object.entries(t)) out.set(id, { x: clamp(ax + dir * dx, 1.5, 66.5), y: clamp(ay + dy, 1, 104) });
  return out;
}

/**
 * Bausteine → Items in Metern.
 * raw = { aufbau:{sit,spur,lage,m}, spieler:[{id,team,tw,spur,lage,m,ball}], tore:[{art,spur,lage,m,fuer}], material:[{t,spur,lage,m}],
 *         felder:[{spuren,von,bis,c,hatch}], linien:[{spuren,m}], aktionen:[{k,wer,art,zu,ziel:{spur,lage,m}}], wege:[{wer,zu,ziel}] }
 * Gibt { items, hinweise } zurück; hinweise = was die App nicht zuordnen konnte.
 */
export function bausteineZuItems(raw = {}, { raum = null } = {}) {
  if (raw && raw.feld && typeof raw.feld === 'object') return feldZuItems(raw, { raum });
  const [lo, hi] = tiefenBereich(raum);
  const neutral = raum && raum.bezug === 'keiner';
  const tief = (m, fb) => clamp(num(m, fb), neutral ? 0 : Math.max(0, lo - 6), neutral ? 105 : Math.min(105, hi + 6));
  const mitte = (lo + hi) / 2;
  const items = [], hinweise = [];
  const pos = new Map(), team = new Map(), start = new Map();

  // Felder (Rechtecke) über Spuren und Tiefe
  for (const f of Array.isArray(raw.felder) ? raw.felder : []) {
    const sp = (Array.isArray(f.spuren) ? f.spuren : [f.spuren]).map((s) => spurOf(s, null)).filter(Boolean);
    const xs = sp.length ? sp.flatMap((s) => LANES[s]) : [0, 68];
    const y0 = tief(Math.min(num(f.von, lo), num(f.bis, hi)), lo), y1 = tief(Math.max(num(f.von, lo), num(f.bis, hi)), hi);
    items.push({ t: 'zone', x: f1(Math.min(...xs)), y: f1(y0), w: f1(Math.max(...xs) - Math.min(...xs)), h: f1(Math.max(2, y1 - y0)), c: ['pink', 'white', 'amber'].includes(f.c) ? f.c : 'amber', ...(f.hatch ? { hatch: true } : {}) });
  }
  // Linien (z. B. Durchbruchlinie) = Hütchenreihe an den Spurgrenzen
  for (const l of Array.isArray(raw.linien) ? raw.linien : []) {
    const sp = (Array.isArray(l.spuren) ? l.spuren : [l.spuren]).map((s) => spurOf(s, null)).filter(Boolean);
    const xs = [...new Set((sp.length ? sp : SPUREN).flatMap((s) => LANES[s]))].sort((a, b) => a - b);
    const y = tief(l.m, mitte);
    xs.forEach((x) => items.push({ t: 'cone', c: 'amber', x: f1(clamp(x, 1, 67)), y: f1(y) }));
  }
  // Tore: fuer off = das Tor, auf das die Angreifer spielen (Öffnung nach unten, r 0), fuer def = Kontertor (r 180)
  for (const g of Array.isArray(raw.tore) ? raw.tore : []) {
    const art = ['goal', 'small', 'mini'].includes(g.art) ? g.art : g.art === 'gross' || g.art === 'groß' ? 'goal' : g.art === 'klein' ? 'small' : 'mini';
    const fuer = key(g.fuer) === 'def' || key(g.fuer) === 'abwehr' ? 'def' : 'off';
    const m = art === 'goal' && fuer === 'off' && g.m == null ? 0 : tief(g.m, fuer === 'off' ? lo : hi);
    items.push({ t: art, x: f1(art === 'goal' && g.spur == null ? 34 : xVon(g.spur, g.lage)), y: f1(m), r: fuer === 'def' ? 180 : 0 });
  }
  for (const o of Array.isArray(raw.material) ? raw.material : []) {
    const t = ['cone', 'dummy', 'pole'].includes(o.t) ? o.t : key(o.t) === 'stange' ? 'pole' : key(o.t) === 'dummy' ? 'dummy' : 'cone';
    items.push({ t, ...(t === 'cone' ? { c: 'amber' } : {}), x: f1(xVon(o.spur, o.lage)), y: f1(tief(o.m, mitte)) });
  }
  // Spieler (Kernrollen ohne eigenen Ort kommen aus dem Grundaufbau)
  const kern = grundaufbauOrte(raw.aufbau, tief);
  let ballBei = null;
  for (const p of Array.isArray(raw.spieler) ? raw.spieler : []) {
    const id = idOf(p.id) || `P${pos.size + 1}`;
    const tw = !!p.tw || key(p.team) === 'tw' || /^TW/.test(id);
    const c = TEAM[key(p.team)] || (/^V/.test(id) ? 'white' : /^N/.test(id) ? 'amber' : 'pink');
    const vorlage = p.spur == null && p.m == null ? kern.get(id) : null;
    const x = vorlage ? vorlage.x : tw && p.spur == null ? 34 : xVon(p.spur, p.lage);
    const y = vorlage ? vorlage.y : tw && p.m == null ? (c === 'pink' ? hi - 1 : 1) : tief(p.m, mitte);
    const it = { t: 'p', c, x: f1(x), y: f1(y), tw };
    items.push(it);
    pos.set(id, { x: it.x, y: it.y }); start.set(id, { x: it.x, y: it.y }); team.set(id, it.c);
    if (p.ball && !ballBei) ballBei = id;
  }
  // Ziel einer Aktion: Spieler-ID, „tor“, oder Ort {spur, lage, m}
  const torZiel = () => { const g = items.find((i) => (i.t === 'goal' || i.t === 'small' || i.t === 'mini') && i.r === 0); return g ? { x: g.x, y: g.y + 1 } : { x: 34, y: 1 }; };
  const ziel = (a, vonP, orte = pos) => {
    const z = a.zu ?? a.nach;
    if (z && typeof z === 'string' && orte.has(idOf(z))) return { ...orte.get(idOf(z)), spieler: idOf(z) };
    if (z && typeof z === 'string' && /tor/i.test(z)) return torZiel();
    const o = a.ziel || (z && typeof z === 'object' ? z : null);
    if (o && (o.spur != null || o.m != null)) return { x: o.spur != null ? xVon(o.spur, o.lage) : vonP.x, y: tief(o.m, vonP.y - 10) };
    return null;
  };
  const aktionen = (Array.isArray(raw.aktionen) ? raw.aktionen : []).slice().sort((a, b) => num(a.k, 99) - num(b.k, 99));
  let k = 0;
  for (const a of aktionen) {
    const wer = idOf(a.wer ?? a.von);
    if (!pos.has(wer)) { hinweise.push(`Aktion ${a.k ?? ''}: unbekannter Spieler ${a.wer ?? a.von ?? '–'}`); continue; }
    const von = pos.get(wer), z = ziel(a, von);
    if (!z) { hinweise.push(`Aktion ${a.k ?? ''} von ${wer}: Ziel fehlt`); continue; }
    const art = key(a.art);
    const lauf = art === 'lauf' || art === 'dribbling' || art === 'laufweg' || art === 'andribbeln';
    let { x, y } = z;
    // Laufweg auf einen Spieler zu (z. B. Verteidiger attackiert): 3 m davor stoppen
    if (lauf && z.spieler) { const dx = x - von.x, dy = y - von.y, L = Math.hypot(dx, dy) || 1; x -= (dx / L) * 3; y -= (dy / L) * 3; }
    // Lauf-/Dribbelziel nicht auf einen anderen Spieler setzen: entlang des Weges zurück, bis 5 m frei
    if (lauf) {
      const dx = x - von.x, dy = y - von.y, L = Math.hypot(dx, dy) || 1;
      for (let back = 0; back < L - 2; back += 0.5) {
        const px = x - (dx / L) * back, py = y - (dy / L) * back;
        if ([...pos.entries()].every(([oid, q]) => oid === wer || Math.hypot(q.x - px, q.y - py) >= 5)) { x = px; y = py; break; }
      }
    }
    if (Math.hypot(x - von.x, y - von.y) < 2) { hinweise.push(`Aktion ${a.k ?? ''} von ${wer}: zu kurz`); continue; }
    if (!ballBei && !lauf && team.get(wer) !== 'white') ballBei = wer;
    if (!ballBei && art === 'dribbling') ballBei = wer;
    items.push({ t: 'line', x1: f1(von.x), y1: f1(von.y), x2: f1(x), y2: f1(y), c: team.get(wer) === 'white' ? 'white' : 'pink', d: lauf, a: true, k: ++k });
    if (lauf) pos.set(wer, { x: f1(x), y: f1(y) });
  }
  // Verteidiger- und Nebenwege ohne Nummer (gestrichelt)
  for (const w of Array.isArray(raw.wege) ? raw.wege : []) {
    const wer = idOf(w.wer); if (!start.has(wer)) continue;
    const von = start.get(wer), z = ziel(w, von, start); if (!z) continue;
    let { x, y } = z;
    if (z.spieler) { const dx = x - von.x, dy = y - von.y, L = Math.hypot(dx, dy) || 1; x -= (dx / L) * 3; y -= (dy / L) * 3; }
    if (Math.hypot(x - von.x, y - von.y) < 2) continue;
    items.push({ t: 'line', x1: von.x, y1: von.y, x2: f1(x), y2: f1(y), c: team.get(wer) === 'white' ? 'white' : 'pink', d: true, a: true });
  }
  // Ball beim Startspieler (an der Seite zur ersten Aktion bzw. Richtung Tor)
  if (ballBei && start.has(ballBei)) {
    const s = start.get(ballBei), l = items.find((i) => i.t === 'line' && i.k === 1 && i.x1 === s.x && i.y1 === s.y);
    const dx = l ? l.x2 - l.x1 : 0, dy = l ? l.y2 - l.y1 : -1, L = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy / L, dx / L) + 0.6;
    items.push({ t: 'ball', x: f1(s.x + Math.cos(ang) * 1.8), y: f1(s.y + Math.sin(ang) * 1.8) });
  }
  return { items, hinweise };
}

export const BAUSTEINE_HINT_ALT = `ZEICHNUNG ALS BAUSTEINE – KEINE Koordinaten schätzen. Die App setzt alle Positionen selbst.
Feldmarken: Großfeld, angegriffenes Tor OBEN. "spur" = fluegel-l | halbraum-l | zentrum | halbraum-r | fluegel-r. "lage" in der Spur (optional) = links | mitte | rechts | innen | aussen | linie. "m" = Abstand zur oberen Torlinie in Metern (Torraum 5,5 · Elfmeterpunkt 11 · Strafraumgrenze 16,5 · Torerzielungsdrittel bis 35 · Mittellinie 52,5 · Aufbaudrittel ab 70).
- "aufbau": Peters-Grundaufbau des 2v1 {"sit":"seitlich|davor|dahinter|frontal","spur":"..","lage":"..","m":..} = Ort des Ballführers A1. Die App setzt dann A1, A2, V1 (bei dahinter auch V2) selbst: diese Spieler in "spieler" OHNE spur/m aufführen.
- "spieler": jede Person GENAU EINMAL: {"id":"A1","team":"off|def|neutral","tw":false,"spur":"..","lage":"..","m":..,"ball":true nur beim Startspieler}. IDs: A1, A2 … Angreifer, V1 … Verteidiger, N1 … Neutrale/Anspieler, TW1 … Torhüter (bei TW "team" = Team, dessen Tor er hütet; TW im großen Tor oben: "team":"def").
- "tore": {"art":"goal|small|mini","fuer":"off|def","spur":"..","lage":"..","m":..}; "fuer":"off" = Tor, auf das die Angreifer spielen (großes Tor oben braucht weder spur noch m), "fuer":"def" = Kontertor der Verteidiger.
- "material": {"t":"cone|dummy|pole","spur":"..","lage":"..","m":..}; "linien": Durchbruch-/Startlinie als Hütchenreihe {"spuren":[..],"m":..}; "felder": Feld/Zone {"spuren":[..],"von":m,"bis":m,"c":"amber|pink|white","hatch":true nur bei Tabuzone}.
- "aktionen": die nummerierten Aktionen des Ablaufs in Reihenfolge, NUR von Spieler zu Spieler oder Ort: {"k":1,"wer":"A1","art":"pass|dribbling|lauf|schuss","zu":"A2"} oder {"k":2,"wer":"A2","art":"lauf","ziel":{"spur":"..","lage":"..","m":..}}; Schuss: "zu":"tor". Wer läuft oder dribbelt, steht danach am Ziel.
- "wege": Verteidigerwege ohne Nummer {"wer":"V1","zu":"A1"} oder mit "ziel".
Mindestens 4 m Abstand zwischen Personen (unterschiedliche "m" oder "lage").`;

/* ---------- 11.12.: Feld zuerst (realistische Abstände, methodische Elemente statt Ablaufpfeile) ----------
 * Die KI legt zuerst das SPIELFELD fest (Breite × Länge in Metern) und setzt alles in Feldmetern:
 * x = Meter ab linker Seitenlinie des Feldes, y = Meter ab oberer Grundlinie (Angriff nach oben).
 * Methodische Elemente sind eigene Bausteine: Verteidigerlinien, Verteidigerzonen, Tabuzonen, Durchbruchlinien, Tore.
 * Die App setzt das Feld in den Raum des Großfelds, prüft Abstände und schiebt zu enge Spieler auseinander. */
const ZONEN_ART = { verteidigerzone: 'vzone', 'v-zone': 'vzone', vzone: 'vzone', tabuzone: 'tabu', tabu: 'tabu', anspielzone: 'anspiel', neutralzone: 'anspiel', endzone: 'zone', schusszone: 'zone', zone: 'zone' };
const LINIEN_ART = { verteidigerlinie: 'vlinie', 'v-linie': 'vlinie', vlinie: 'vlinie', abwehrlinie: 'vlinie', abseitslinie: 'vlinie', durchbruchlinie: 'dlinie', dlinie: 'dlinie', startlinie: 'slinie', slinie: 'slinie' };
const LINIEN_ZWECK = { dlinie: 'Durchbruch', slinie: 'Start' };
const WORT_X = { links: 0.2, halblinks: 0.35, mitte: 0.5, zentral: 0.5, halbrechts: 0.65, rechts: 0.8, 'seitenlinie-links': 0, 'seitenlinie-rechts': 1 };
const WORT_Y = { oben: 0, grundlinie: 0, 'grundlinie-oben': 0, mitte: 0.5, unten: 1, 'grundlinie-unten': 1 };
/** Richtwerte für Feldgrößen (Fläche je Feldspieler ohne Neutrale/TW). */
export const FELD_RICHTWERT = { eng: 35, weit: 350 };

export function feldZuItems(raw = {}, { raum = null } = {}) {
  const hinweise = [], items = [];
  const neutral = !raum || raum.bezug === 'keiner' || !(raum.spuren || []).length;
  const f = raw.feld || {};
  const B = clamp(num(f.breite ?? f.b, 20), 6, 68), L = clamp(num(f.laenge ?? f.l, 25), 6, 105);
  const tore = Array.isArray(raw.tore) ? raw.tore : [];
  const grossOben = tore.some((g) => /^(gross|groß|goal)$/.test(key(g.art)) && key(g.seite || 'oben') === 'oben');
  // Feld im Großfeld platzieren
  let x0 = 34 - B / 2, y0 = 52.5 - L / 2;
  if (!neutral) {
    const sp = (raum.spuren || []).map((s) => spurOf(s, null)).filter(Boolean);
    const xs = sp.flatMap((s) => LANES[s]);
    const cx = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 34;
    x0 = clamp(cx - B / 2, 0, 68 - B);
    const [lo, hi] = tiefenBereich(raum);
    if (f.oben != null && Number.isFinite(+f.oben)) y0 = +f.oben;
    else if (grossOben && lo === 0) y0 = 0;
    else y0 = (lo + hi) / 2 - L / 2;
    y0 = clamp(y0, 0, 105 - L);
    if (grossOben && y0 === 0) x0 = clamp(34 - B / 2, 0, 68 - B); // großes Tor oben steht in der Mitte
  }
  const X = (v, rand = 3) => x0 + clamp(v, -rand, B + rand), Y = (v, rand = 3) => y0 + clamp(v, -rand, L + rand);
  const lx = (v, d = B / 2) => { if (typeof v === 'string' && WORT_X[key(v)] != null) return WORT_X[key(v)] * B; return num(v, d); };
  const ly = (v, d = L / 2) => { if (typeof v === 'string' && WORT_Y[key(v)] != null) return WORT_Y[key(v)] * L; return num(v, d); };
  // Spielfeld (nur wenn es nicht die ganze Breite des Großfelds ist)
  if (B < 66 || neutral) items.push({ t: 'zone', art: 'feld', c: 'white', x: f1(x0), y: f1(y0), w: f1(B), h: f1(L) });
  // Linien
  // 11.12. (Luca): nur Linien mit klarer Funktion. Verteidigerlinie braucht einen Verteidiger darauf, Durchbruch-/Startlinie
  // wird beschriftet; „Linie“ ohne Art (Reste aus einer früheren Stufe) wird nicht gezeichnet.
  const linien = [];
  for (const l of Array.isArray(raw.linien) ? raw.linien : []) {
    const art = LINIEN_ART[key(l.art)];
    if (!art) { hinweise.push(`Linie ohne klare Funktion weggelassen (${l.art || 'ohne Art'})`); continue; }
    const y = clamp(ly(l.y ?? l.m, L / 2), 0, L), a = clamp(lx(l.x_von, 0), 0, B), b = clamp(lx(l.x_bis, B), 0, B);
    if (Math.abs(b - a) < 2) continue;
    linien.push({ art, y, a: Math.min(a, b), b: Math.max(a, b), fuer: idOf(l.fuer ?? l.wer), wer: [], zweck: String(l.zweck || '').trim().slice(0, 14) });
  }
  const vlinien = linien.filter((l) => l.art === 'vlinie');
  // Zonen
  const zonen = [];
  for (const z of Array.isArray(raw.zonen) ? raw.zonen : []) {
    const art = ZONEN_ART[key(z.art)] || 'zone';
    const ya = clamp(ly(z.y_von, 0), 0, L), yb = clamp(ly(z.y_bis, L), 0, L), xa = clamp(lx(z.x_von, 0), 0, B), xb = clamp(lx(z.x_bis, B), 0, B);
    if (Math.abs(yb - ya) < 1.5 || Math.abs(xb - xa) < 1.5) continue;
    const it = { t: 'zone', art, x: f1(X(Math.min(xa, xb))), y: f1(Y(Math.min(ya, yb))), w: f1(Math.abs(xb - xa)), h: f1(Math.abs(yb - ya)), c: art === 'vzone' ? 'white' : art === 'anspiel' ? 'amber' : art === 'tabu' ? 'white' : 'amber', ...(art === 'tabu' ? { hatch: true } : {}) };
    items.push(it); zonen.push({ art, ya: Math.min(ya, yb), yb: Math.max(ya, yb), xa: Math.min(xa, xb), xb: Math.max(xa, xb) });
  }
  // Tore auf den Feldseiten: oben r 0 (Öffnung ins Feld), unten r 180, links r 270, rechts r 90
  // 11.12. (Luca): Kontertore gehören nach unten; kein Minitor neben dem großen Tor; Tore einer Seite überlappen nicht.
  const torOrte = [];
  const tw0 = tore.map((g) => {
    const a = key(g.art), t = /^(gross|groß|goal)$/.test(a) ? 'goal' : /^(klein|small)$/.test(a) ? 'small' : 'mini';
    const konter = /^(def|abwehr|konter|verteidiger)/.test(key(g.fuer)) || /konter/.test(key(g.zweck));
    let seite = ['oben', 'unten', 'links', 'rechts'].includes(key(g.seite)) ? key(g.seite) : konter ? 'unten' : 'oben';
    if (konter && seite === 'oben') seite = 'unten';
    return { g, t, seite, konter };
  });
  const grossOben2 = tw0.some((o) => o.t === 'goal' && o.seite === 'oben');
  for (const o of tw0) if (grossOben2 && o.t !== 'goal' && o.seite === 'oben') { o.seite = 'unten'; hinweise.push('Minitor neben dem großen Tor nach unten gesetzt (Kontertor)'); }
  const breite = { goal: 7.32, small: 5, mini: 2 };
  for (const seite of ['oben', 'unten', 'links', 'rechts']) {
    const grp = tw0.filter((o) => o.seite === seite), quer = seite === 'oben' || seite === 'unten', S = quer ? B : L;
    const ohne = grp.filter((o) => (quer ? o.g.x : (o.g.y ?? o.g.x)) == null);
    grp.forEach((o) => { o.p = quer ? lx(o.g.x, NaN) : ly(o.g.y ?? o.g.x, NaN); });
    ohne.forEach((o, k) => { o.p = o.t === 'goal' && grp.length === 1 ? S / 2 : (S * (k + 1)) / (ohne.length + 1); });
    grp.sort((a, b) => a.p - b.p);
    for (let k = 1; k < grp.length; k++) { const need = (breite[grp[k - 1].t] + breite[grp[k].t]) / 2 + 3; if (grp[k].p - grp[k - 1].p < need) grp[k].p = grp[k - 1].p + need; }
    grp.forEach((o) => { o.p = clamp(o.p, 1, S - 1); });
    // Kontertore unten dürfen vor der Grundlinie stehen ("y" = Abstand von oben)
    for (const o of grp) {
      const tief = seite === 'unten' && o.g.y != null && Number.isFinite(+o.g.y) && +o.g.y < L - 1 && +o.g.y > L / 2 ? +o.g.y : null;
      const it = quer ? { t: o.t, x: f1(X(o.p)), y: f1(Y(seite === 'oben' ? 0 : tief ?? L)), r: seite === 'oben' ? 0 : 180 } : { t: o.t, x: f1(X(seite === 'links' ? 0 : B)), y: f1(Y(o.p)), r: seite === 'links' ? 270 : 90 };
      if (o.t === 'goal' && seite === 'oben' && y0 === 0 && !neutral && grp.length === 1) { it.x = 34; it.y = 0; }
      items.push(it); torOrte.push({ ...it, seite, tw: !!o.g.tw });
    }
  }
  for (const o of Array.isArray(raw.material) ? raw.material : []) {
    const t = ['cone', 'dummy', 'pole'].includes(o.t) ? o.t : key(o.t) === 'stange' ? 'pole' : key(o.t) === 'dummy' ? 'dummy' : 'cone';
    items.push({ t, ...(t === 'cone' ? { c: 'amber' } : {}), x: f1(X(lx(o.x))), y: f1(Y(ly(o.y))) });
  }
  // Spieler (in Feldmetern). Kernrollen ohne Ort kommen aus dem Peters-Grundaufbau.
  const au = raw.aufbau && GRUNDAUFBAUTEN[key(raw.aufbau.sit)] ? raw.aufbau : null;
  const kern = new Map();
  if (au) {
    const ax = clamp(lx(au.x, B * 0.3), 1, B - 1), ay = clamp(ly(au.y, L - 4), 1, L);
    const dir = ax > B / 2 ? -1 : 1;
    kern.set('A1', { x: ax, y: ay });
    for (const [id, [dx, dy]] of Object.entries(GRUNDAUFBAUTEN[key(au.sit)])) kern.set(id, { x: clamp(ax + dir * dx, 0.5, B - 0.5), y: clamp(ay + dy, 0.5, L) });
  }
  const ps = [];
  let ballBei = null;
  for (const p of Array.isArray(raw.spieler) ? raw.spieler : []) {
    const id = idOf(p.id) || `P${ps.length + 1}`;
    const tw = !!p.tw || key(p.team) === 'tw' || /^TW/.test(id);
    const c = TEAM[key(p.team)] || (/^V/.test(id) ? 'white' : /^N/.test(id) ? 'amber' : 'pink');
    let x, y, fixY = false;
    if (tw) {
      const g = torOrte.find((o) => o.tw) || torOrte.find((o) => o.t === 'goal' || o.t === 'small');
      if (g && p.x == null && p.y == null) { const lxg = g.x - x0, lyg = g.y - y0; x = g.seite === 'links' ? lxg + 1.5 : g.seite === 'rechts' ? lxg - 1.5 : lxg; y = g.seite === 'oben' ? lyg + 1.5 : g.seite === 'unten' ? lyg - 1.5 : lyg; }
    }
    if (x == null) {
      const k = p.x == null && p.y == null ? kern.get(id) : null;
      x = k ? k.x : lx(p.x, B / 2); y = k ? k.y : ly(p.y, L / 2);
    }
    const auf = key(p.auf);
    // Verteidiger auf SEINE Linie: zuerst die Linie mit "fuer", sonst die nächste noch freie, sonst die nächste
    if (/linie/.test(auf) && vlinien.length) {
      const nah = (ls) => ls.slice().sort((q, r) => Math.abs(q.y - (p.y != null ? ly(p.y) : y)) - Math.abs(r.y - (p.y != null ? ly(p.y) : y)))[0];
      const l = vlinien.find((q) => q.fuer === id) || nah(vlinien.filter((q) => !q.fuer && !q.wer.length)) || nah(vlinien);
      y = l.y; fixY = true; l.wer.push(id); x = clamp(x, l.a + 0.5, l.b - 0.5);
    }
    if (/zone/.test(auf)) { const z = zonen.find((q) => q.art === (ZONEN_ART[auf] || 'vzone')) || zonen[0]; if (z) { y = clamp(y, z.ya + 1, z.yb - 1); x = clamp(x, z.xa + 1, z.xb - 1); } }
    const rand = c === 'amber' ? 4 : tw ? 0.5 : 2;
    ps.push({ id, c, tw, x: clamp(x, -rand, B + rand), y: clamp(y, -rand, L + rand), fixY, rand });
    if (p.ball && !ballBei) ballBei = id;
  }
  // Abstände: Mitspieler mind. 4 m, Gegenspieler mind. 1,8 m (eng decken ist erlaubt), TW bleibt im Tor
  const minD = (a, b) => (a.c === b.c ? 4 : 1.8);
  let geschoben = 0;
  for (let r = 0; r < 60; r++) {
    let moved = false;
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j]; if (a.tw && b.tw) continue;
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); const need = minD(a, b);
      if (d >= need) continue;
      if (d < 0.01) { dx = 1; dy = 0.2; d = Math.hypot(dx, dy); }
      // auf einer Linie: nur seitlich schieben
      const ya = a.fixY || a.tw ? 0 : 1, yb = b.fixY || b.tw ? 0 : 1;
      const fa = a.tw ? 0 : b.tw ? 1 : 0.5, push = (need - d) / d;
      a.x -= dx * push * fa; a.y -= dy * push * fa * ya; b.x += dx * push * (1 - fa); b.y += dy * push * (1 - fa) * yb;
      for (const q of [a, b]) { q.x = clamp(q.x, -q.rand, B + q.rand); q.y = clamp(q.y, -q.rand, L + q.rand); }
      moved = true; geschoben++;
    }
    if (!moved) break;
  }
  if (geschoben) hinweise.push('Zu enge Spieler auseinandergeschoben');
  // Linien zeichnen: Verteidigerlinie nur mit Verteidiger darauf (zugeordnet oder höchstens 1,5 m daneben)
  for (const l of linien) {
    if (l.art === 'vlinie' && !l.wer.length && !ps.some((p) => p.c === 'white' && !p.tw && Math.abs(p.y - l.y) <= 1.5 && p.x >= l.a - 1 && p.x <= l.b + 1)) { hinweise.push('Verteidigerlinie ohne Verteidiger weggelassen'); continue; }
    const zweck = l.art === 'vlinie' ? '' : l.zweck || LINIEN_ZWECK[l.art];
    items.push({ t: 'line', art: l.art === 'vlinie' ? 'vlinie' : 'dlinie', x1: f1(X(l.a)), y1: f1(Y(l.y)), x2: f1(X(l.b)), y2: f1(Y(l.y)), c: l.art === 'vlinie' ? 'white' : 'amber', d: l.art !== 'vlinie', a: false, ...(zweck ? { txt: zweck } : {}) });
  }
  const pos = new Map();
  for (const p of ps) {
    const nr = (p.id.match(/(\d+)$/) || [])[1];
    const it = { t: 'p', c: p.c, x: f1(X(p.x, 4)), y: f1(Y(p.y, 4)), tw: p.tw, ...(nr && !p.tw ? { lab: nr } : {}) };
    items.push(it); pos.set(p.id, it);
  }
  // Fläche je Feldspieler
  const n = ps.filter((p) => !p.tw && p.c !== 'amber').length;
  if (n) { const a = (B * L) / n; if (a < FELD_RICHTWERT.eng) hinweise.push(`Feld sehr eng (${Math.round(a)} m² je Spieler)`); if (a > FELD_RICHTWERT.weit) hinweise.push(`Feld sehr groß (${Math.round(a)} m² je Spieler)`); }
  // Auftakt: höchstens eine Aktion, ohne Nummer (keine Pass-/Laufwegfolgen)
  const auftakt = (Array.isArray(raw.auftakt) ? raw.auftakt : raw.auftakt ? [raw.auftakt] : []).slice(0, 1);
  for (const a of auftakt) {
    const wer = idOf(a.wer ?? a.von), von = pos.get(wer); if (!von) continue;
    const z = idOf(a.zu); let tx, ty;
    if (pos.has(z)) ({ x: tx, y: ty } = pos.get(z));
    else if (a.ziel) { tx = X(lx(a.ziel.x, von.x - x0)); ty = Y(ly(a.ziel.y, von.y - y0 - 8)); }
    else continue;
    const art = key(a.art), lauf = art === 'lauf' || art === 'dribbling';
    if (Math.hypot(tx - von.x, ty - von.y) < 2) continue;
    items.push({ t: 'line', x1: von.x, y1: von.y, x2: f1(tx), y2: f1(ty), c: von.c === 'white' ? 'white' : 'pink', d: lauf, a: true });
    if (!ballBei && !lauf) ballBei = wer;
  }
  if (!ballBei) { const a1 = ps.find((p) => p.c === 'pink' && !p.tw); if (a1) ballBei = a1.id; }
  const bp = ballBei && pos.get(ballBei);
  if (bp) { const l = items.find((i) => i.t === 'line' && !i.art && i.x1 === bp.x && i.y1 === bp.y); const ang = Math.atan2(l ? l.y2 - l.y1 : -1, l ? l.x2 - l.x1 : 0) + 0.6; items.push({ t: 'ball', x: f1(bp.x + Math.cos(ang) * 1.8), y: f1(bp.y + Math.sin(ang) * 1.8) }); }
  return { items, hinweise, feld: { breite: B, laenge: L } };
}

export const BAUSTEINE_HINT = `ZEICHNUNG – FELD ZUERST, keine Ablaufpfeile. Gezeigt wird der AUFBAU der Form (Feld, Tore, Linien, Zonen, Startpositionen), NICHT eine Pass- oder Laufwegfolge.
1. "feld": {"breite":m,"laenge":m} = das tatsächliche Spielfeld der Form in Metern. Angriffsrichtung ist OBEN. Richtwerte: 2v1/3v2 Kleingruppe 15–20 × 20–30 m; Spielausschnitt 4v4 bis 6v6 (+TW) 35–45 × 30–40 m; Rondo 4v1/5v2 10–14 × 10–14 m; Fläche je Feldspieler meist 50–150 m². Im Torerzielungsdrittel mit großem Tor oben steht das Feld an der Torlinie.
2. ALLE Orte in FELDMETERN: "x" = Meter ab linker Seitenlinie des Feldes (0 bis breite), "y" = Meter ab OBERER Grundlinie (0 bis laenge). Statt Zahl auch "links|halblinks|mitte|halbrechts|rechts" (x) bzw. "oben|mitte|unten" (y).
3. Methodische Elemente (das Wichtigste der Zeichnung):
- "tore": [{"art":"gross|klein|mini","seite":"oben|unten|links|rechts","x":m (Lage entlang der Seite; bei links/rechts "y"),"fuer":"off|def","tw":true wenn ein TW drinsteht}]. Tore oben ("fuer":"off") = Ziel der Angreifer, Tore unten ("fuer":"def") = Kontertore der Verteidiger. NIE ein Minitor neben das große Tor.
- "linien": [{"art":"verteidigerlinie|durchbruchlinie|startlinie","y":m,"x_von":m,"x_bis":m,"fuer":"DEF1" (nur Verteidigerlinie: wer darauf bleiben muss)}] – Verteidigerlinie = Linie, auf der GENAU dieser Verteidiger bleiben muss (zwei Verteidiger auf zwei Linien = zwei Einträge mit je eigenem "fuer"); Durchbruchlinie = Ziel der Angreifer (statt Tor); Startlinie nur, wenn die Regel sie nutzt. Darf ein Verteidiger in dieser Stufe frei verteidigen, zeichne KEINE Linie für ihn.
- "zonen": [{"art":"verteidigerzone|tabuzone|anspielzone|zone","y_von":m,"y_bis":m,"x_von":m,"x_bis":m}] – Verteidigerzone = Raum, den ein Verteidiger nicht verlassen darf (meist 6–8 m tief); Tabuzone = darf niemand betreten.
- "material": [{"t":"cone|dummy|pole","x":m,"y":m}] nur, wenn wirklich nötig.
4. "spieler": jede Person GENAU EINMAL {"id":"OFF1","team":"off|def|neutral","tw":false,"x":m,"y":m,"ball":true nur beim Startspieler,"auf":"verteidigerlinie|verteidigerzone" wenn er dort gebunden ist}. IDs GENAU wie im Text der Form: OFF1, OFF2 … Angreifer, DEF1, DEF2 … Verteidiger, N1 … Neutrale/Anspieler, TW … Torhüter (TW ohne x/y steht automatisch im Tor mit "tw":true). Die Nummer steht in der Zeichnung im Kreis, jeder im Text genannte Spieler muss vorkommen.
   Optional "aufbau": {"sit":"seitlich|davor|dahinter|frontal","x":m,"y":m} = Ort des Ballführers OFF1; dann setzt die App OFF1, OFF2, DEF1 (bei dahinter auch DEF2) nach dem Peters-Grundaufbau – diese Spieler OHNE x/y aufführen.
5. "auftakt": höchstens EINE Startaktion {"wer":"N1","art":"pass|dribbling","zu":"OFF1"} – danach entscheiden die Spieler, keine weiteren Pfeile, keine Nummern.
REALISTISCHE ABSTÄNDE wie im Spiel: Mitspieler 8–15 m auseinander, Verteidiger 3–8 m vor dem Ballführer, eng gedeckter Spieler 1–2 m vor seinem Gegner, Anhänger 6–10 m diagonal dahinter, Neutrale an den Feldrändern. Niemand außerhalb des Feldes außer Neutralen an der Linie.
STIMMIGKEIT: Zeichne GENAU die Elemente aus METHODIK und REGELN dieser Stufe – nicht mehr (keine Linien aus früheren Stufen) und nicht weniger (jede genannte Linie, Zone und jedes Tor).
WENIG AUFBAU: ein Feld, so wenig Hütchen/Zonen wie möglich, lieber Tore und eine Linie als Stationen.`;

/* ---------- 11.12.: Prüfung Zeichnung gegen Beschreibung (App, ohne KI) ----------
 * text = Beschreibung der Form, items = Zeichnung in Rahmeneinheiten (u = Einheiten je Meter).
 * Gibt eine Liste von Widersprüchen zurück (leer = passt). */
export function zeichnungPasst(text = '', items = [], u = 88 / 68) {
  const t = String(text || '').toLowerCase().replace(/ß/g, 'ss');
  const m = [];
  const ps = items.filter((i) => i.t === 'p' && i.s !== 3);
  const vl = items.filter((i) => i.t === 'line' && i.art === 'vlinie'), dl = items.filter((i) => i.t === 'line' && i.art === 'dlinie');
  const tore = items.filter((i) => ['goal', 'small', 'mini'].includes(i.t));
  const minis = tore.filter((i) => i.t === 'mini');
  // Linien mit Meterangabe (nicht die Lage eines Tores wie „Minitore an der 30-m-Linie“)
  const zahlen = new Set();
  for (const x of t.matchAll(/(\d+(?:[.,]\d+)?)\s*-?\s*m\s*-?\s*linie/g)) { const vor = t.slice(Math.max(0, x.index - 28), x.index); if (!/tor/.test(vor)) zahlen.add(x[1]); }
  const nText = Math.max(zahlen.size, /verteidigerlinie|auf (seiner|ihrer|ihren|einer) linie/.test(t) ? 1 : 0, /zwei (verteidiger)?linien|auf ihren linien/.test(t) ? 2 : 0);
  if (nText > vl.length + dl.length) m.push(`Text nennt ${nText} Linie${nText > 1 ? 'n' : ''}${zahlen.size ? ` (${[...zahlen].join(', ')} m)` : ''}, Zeichnung zeigt ${vl.length + dl.length}`);
  // Verteidiger auf den Linien: nicht zwei auf einer, wenn es mehrere Linien gibt
  const auf = vl.map((l) => ps.filter((p) => p.c === 'white' && Math.abs(p.y - l.y1) <= 1.6 * u && p.x >= Math.min(l.x1, l.x2) - u && p.x <= Math.max(l.x1, l.x2) + u).length);
  if (vl.length >= 2 && auf.some((n) => n >= 2) && auf.some((n) => n === 0)) m.push('Zwei Verteidiger stehen auf einer Linie, die andere Linie ist leer');
  if (vl.some((l, k) => auf[k] === 0)) m.push('Verteidigerlinie ohne Verteidiger');
  // Tore
  if (/minitor/.test(t) && !minis.length) m.push('Text nennt Minitore, Zeichnung hat keine');
  if (/(zwei|2|beide)\s+(konter-?)?minitor/.test(t) && minis.length < 2) m.push(`Text nennt zwei Minitore, Zeichnung hat ${minis.length}`);
  if (/konter/.test(t) && !tore.some((g) => Math.abs((g.r || 0) - 180) < 1) && !dl.length) m.push('Text nennt Konter, Zeichnung hat kein Kontertor unten');
  if (/grosse[sn]? tor|grosstor|torwart|\btw\b/.test(t) && !tore.some((g) => g.t === 'goal' || g.t === 'small')) m.push('Text nennt ein Tor mit Torwart, Zeichnung hat keins');
  const gOben = tore.filter((g) => g.t === 'goal' && !(g.r || 0));
  if (gOben.length && minis.some((g) => !(g.r || 0) && gOben.some((G) => Math.abs(G.y - g.y) < 3 * u))) m.push('Minitor neben dem großen Tor');
  // Kennungen: jeder im Text genannte Spieler (OFF2, DEF1, N1, TW) muss in der Zeichnung erkennbar sein
  if (ps.some((p) => p.lab)) {
    const team = { OFF: 'pink', A: 'pink', DEF: 'white', V: 'white', N: 'amber' }, fehlt = new Set();
    for (const x of String(text || '').matchAll(/\b(OFF|DEF|N)\s?(\d{1,2})\b/g)) if (!ps.some((p) => p.c === team[x[1]] && String(p.lab) === x[2])) fehlt.add(`${x[1]}${x[2]}`);
    if (/\bTW\d?\b/.test(String(text || '')) && !items.some((i) => i.t === 'p' && i.s === 3)) fehlt.add('TW');
    if (fehlt.size) m.push(`Im Text genannt, in der Zeichnung nicht zu finden: ${[...fehlt].join(', ')}`);
  }
  // Umgekehrt: nichts in der Zeichnung, was der Text nicht kennt
  if (dl.some((l) => /start/i.test(l.txt || '')) && !/startlinie|start(punkt)? an der linie|von der (start)?linie/.test(t)) m.push('Zeichnung zeigt eine Startlinie, die im Text nicht vorkommt');
  if (dl.some((l) => !/start/i.test(l.txt || '')) && !/durchbruch|linie/.test(t)) m.push('Zeichnung zeigt eine Durchbruchlinie, die im Text nicht vorkommt');
  if (vl.length && !/linie/.test(t)) m.push('Zeichnung zeigt eine Verteidigerlinie, die im Text nicht vorkommt');
  if (items.some((i) => i.t === 'zone' && i.art === 'vzone') && !/zone/.test(t)) m.push('Zeichnung zeigt eine Verteidigerzone, die im Text nicht vorkommt');
  if (minis.length && !/minitor|kleine[ns]? tor|konter/.test(t)) m.push('Zeichnung zeigt Minitore, die im Text nicht vorkommen');
  // Zonen
  if (/verteidigerzone|in der zone|\d+\s*m tiefe[nr]? zone/.test(t) && !items.some((i) => i.t === 'zone' && i.art !== 'feld')) m.push('Text nennt eine Zone, Zeichnung hat keine');
  return m;
}
