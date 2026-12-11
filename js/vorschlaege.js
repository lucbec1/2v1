// Lesart (Schritt 2) und drei Vorschläge (Schritt 3): Prompts, Normalisierung, Umrechnung in Schema 2.
// Reine Logik ohne DOM, damit sie sich in Node testen lässt (tools/test_logic.mjs).
import { SPUREN, DRITTEL, SITUATIONEN, BEZUG, SCHEMA_VERSION, validateForm } from './schema.js';
import { loesungenFor, ALLE_LOESUNGEN, LOESUNGEN } from '../data/loesungen.js';
import { U, W2, normDrittel, playerR, BALL_R } from './pitchdraw.js';
import { STAGES, DEF, ELEM, PHASEN, GOALS, LOAD_OF_GOAL, TASKS, FOCUS_OF_STUFE, METH, TEILE, LOADS, bandOf, heightOf } from './konst.js';

const PADU = 6;
const f2 = (v) => Math.round(v * 100) / 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
const GID = GOALS.map((g) => g[0]);

/* ---------- Lesart ---------- */
export function lesartPrompt({ text, kb, marks }) {
  return `Du bist Experte für die 2vs1-Methodik (Peters/Schumacher). Lies die Fußballszene auf den Screenshots (in zeitlicher Reihenfolge)${text ? ' und die Beschreibung: ' + text : ''}.
${kb}
${marks ? '\n' + marks + '\n' : ''}
Bestimme:
1. RAUM, in dem die Szene spielt, anhand der Feldmarkierungen im Bild (Seitenlinie, Strafraum, Torraum, Mittellinie, Mittelkreis). Referenzsystem: 5 vertikale Spuren (Flügel links, Halbraum links, Zentrum, Halbraum rechts, Flügel rechts; Angriffsrichtung nach oben, links/rechts aus Sicht des Angreifers) und 3 Drittel (Aufbaudrittel unten, Übergangsdrittel, Torerzielungsdrittel oben). Mehrere Spuren und Drittel sind möglich. Ist der Raum aus dem Bild NICHT sicher erkennbar (keine Linien sichtbar, Ausschnitt zu eng), setze "sicher": false und rate nicht.
2. Die 2v1-Grundsituation(en) der entscheidenden Aktion (seitlich, davor, dahinter, frontal), je mit Ebenen (1 oder 2), und den 2v1-Bezug (direkt = Kern ist ein 2v1, indirekt = Überzahl entsteht nebenbei, keiner = passt nicht zu 2v1).
3. Spielphase und Spielelement. Begründe knapp mit sichtbaren Merkmalen (Positionen, Abstände, Körperstellung).
Passt die Szene nicht zu 2v1, zwinge sie nicht hinein: bezug "keiner", grundsituationen [].
Antworte NUR mit JSON: {"kurz":"ein Satz, was passiert","raum":{"spuren":["fluegel-l|halbraum-l|zentrum|halbraum-r|fluegel-r"],"drittel":["aufbau|uebergang|tor"],"sicher":true},"grundsituationen":[{"sit":"seitlich|davor|dahinter|frontal","ebenen":1}],"bezug":"direkt|indirekt|keiner","phase":"${PHASEN.join('|')}","element":"${ELEM.join('|')}","begruendung":"2-3 Sätze"}`;
}

export function normalizeLesart(r = {}, { hasShots = false } = {}) {
  const sp = SPUREN.filter((s) => (r.raum?.spuren || []).includes(s));
  const dr = DRITTEL.filter((d) => (r.raum?.drittel || []).includes(d));
  const sits = [];
  for (const g of r.grundsituationen || r.sits || []) {
    const sit = typeof g === 'string' ? g : g?.sit;
    if (SITUATIONEN.includes(sit) && !sits.some((x) => x.sit === sit)) sits.push({ sit, ebenen: Number(g?.ebenen) === 2 ? 2 : 1 });
  }
  const bezug2v1 = BEZUG.includes(r.bezug) ? r.bezug : sits.length ? 'direkt' : 'keiner';
  const sicher = r.raum?.sicher === true && sp.length > 0 && dr.length > 0;
  return {
    kurz: String(r.kurz || ''), begruendung: String(r.begruendung || ''),
    raum: { spuren: sp, drittel: dr, sicher },
    grundsituationen: bezug2v1 === 'keiner' ? [] : sits, bezug2v1,
    phase: PHASEN.includes(r.phase) ? r.phase : '', element: ELEM.includes(r.element) ? r.element : '',
    hasShots,
  };
}
/** Pflichtfall (Anforderungen v2, präzisiert): Screenshot-Szene und ausdrücklich 2v1. Dann muss der Raum feststehen. */
export const raumIstPflicht = (lesart) => !!lesart && lesart.hasShots && lesart.bezug2v1 === 'direkt';
export const raumFehlt = (lesart) => raumIstPflicht(lesart) && !(lesart.raum.spuren.length && lesart.raum.drittel.length && lesart.raum.sicher);

/* ---------- Umrechnung Meter → Raster ---------- */
export const mX = (m) => f2(PADU + m * U);
export const mY = (m) => f2(PADU + m * U);
const GOAL_T = { goal: 'goal', small: 'small', mini: 'mini' };
const ART_OK = ['feld', 'vzone', 'anspiel', 'tabu', 'zone', 'vlinie', 'dlinie'];
/** Items in Metern (x 0–68, y 0–105, Tor oben) → Rahmeneinheiten von pitchdraw.js (Schema v2). Positionen werden aufs Feld begrenzt. */
export function metersToRaster(items = []) {
  const out = [];
  let n = 0;
  const X = (v) => mX(clamp(num(v, 34), 0, 68)), Y = (v) => mY(clamp(num(v, 52), 0, 105));
  for (const o of items) {
    const t = o?.t;
    if (t === 'p') out.push({ t: 'p', x: X(o.x), y: Y(o.y), c: ['pink', 'white', 'amber'].includes(o.c) ? o.c : 'pink', s: o.tw ? 3 : 2, n: ++n, ...(o.lab && !o.tw ? { lab: String(o.lab).slice(0, 2) } : {}) });
    else if (t === 'cone') out.push({ t: 'cone', x: X(o.x), y: Y(o.y), c: ['pink', 'white', 'amber'].includes(o.c) ? o.c : 'amber' });
    else if (t === 'dummy' || t === 'pole') out.push({ t, x: X(o.x), y: Y(o.y), ...(t === 'dummy' ? { r: num(o.r, 0) } : {}) });
    else if (GOAL_T[t]) out.push({ t, x: X(o.x), y: Y(o.y), r: num(o.r, 0) });
    else if (t === 'ball') out.push({ t: 'ball', x: X(o.x), y: Y(o.y) });
    else if (t === 'line') out.push({ t: 'line', x1: X(o.x1), y1: Y(o.y1), x2: X(o.x2), y2: Y(o.y2), c: ['pink', 'white', 'amber'].includes(o.c) ? o.c : 'pink', d: !!o.d, a: o.a !== false, ...(Number.isInteger(+o.k) && +o.k > 0 ? { k: +o.k } : {}), ...(ART_OK.includes(o.art) ? { art: o.art, a: false, ...(o.txt ? { txt: String(o.txt).slice(0, 14) } : {}) } : {}) });
    else if (t === 'zone') {
      const x1 = clamp(num(o.x, 0), 0, 68), y1 = clamp(num(o.y, 0), 0, 105);
      const x2 = clamp(x1 + num(o.w, 5), 0, 68), y2 = clamp(y1 + num(o.h, 5), 0, 105);
      out.push({ t: 'zone', x: mX(x1), y: mY(y1), w: f2((x2 - x1) * U), h: f2((y2 - y1) * U), c: ['pink', 'white', 'amber'].includes(o.c) ? o.c : 'white', ...(o.hatch ? { hatch: true } : {}), ...(ART_OK.includes(o.art) ? { art: o.art } : {}) });
    }
  }
  return mitBall(out);
}
/** W26: Genau ein Ball, beim Spieler, bei dem die Aktion startet. Fehlt er, setzt die App ihn an den Start von Aktion 1
 *  (sonst der ersten durchgezogenen Linie = Pass), sonst neben den ersten Angreifer. Ablaufnummern werden lückenlos 1, 2, 3 … */
export function mitBall(items) {
  const balls = items.filter((i) => i.t === 'ball');
  let out = balls.length > 1 ? items.filter((i) => i.t !== 'ball' || i === balls[0]) : items.slice();
  const lines = out.filter((i) => i.t === 'line' && i.k).sort((a, b) => a.k - b.k);
  lines.forEach((l, j) => { l.k = j + 1; });
  if (!balls.length) {
    const start = lines[0] || out.find((i) => i.t === 'line' && !i.d && i.c !== 'white');
    const players = out.filter((i) => i.t === 'p' && i.s !== 3);
    let p = null;
    if (start) p = players.slice().sort((a, b) => Math.hypot(a.x - start.x1, a.y - start.y1) - Math.hypot(b.x - start.x1, b.y - start.y1))[0];
    if (!p) p = players.find((i) => i.c === 'pink') || players[0];
    if (p) {
      // Ball an den Rand des Spielers, Richtung Aktion (oder Richtung Tor = oben)
      const tx = start ? start.x2 - start.x1 : 0, ty = start ? start.y2 - start.y1 : -1, L = Math.hypot(tx, ty) || 1, r = 2.4 + 1.6;
      const ang = Math.atan2(ty, tx) + 0.6;
      out.push({ t: 'ball', x: f2(p.x + Math.cos(ang) * r), y: f2(p.y + Math.sin(ang) * r) });
    }
  }
  return out;
}
/* ---------- Aufräumen (W25) ---------- */
/** Räumt eine KI-Zeichnung auf: keine überlappenden Spieler, Pfeile beginnen/enden am Kreisrand, Torhüter vor seiner Linie,
 *  Ball neben dem Startspieler. Gibt { diagram, gruende } zurück; gruende = Texte für die Nacharbeit (z. B. Spielerzahl). */
export function aufraeumen(dg, { feld = null, tw = null } = {}) {
  const items = dg.items.map((i) => ({ ...i }));
  const field = dg.field;
  const fr = field === 'neutral' ? { x0: 6, y0: 6, x1: 94, y1: 74 } : { x0: PADU, y0: PADU, x1: W2 - PADU, y1: PADU + 105 * U };
  const players = items.filter((i) => i.t === 'p');
  const R = (p) => playerR(p, field);
  const orig = new Map(players.map((p) => [p, { x: p.x, y: p.y }]));
  const clampP = (p) => { const r = R(p); p.x = clamp(p.x, fr.x0 + r, fr.x1 - r); p.y = clamp(p.y, fr.y0 - 3, fr.y1 - r); };
  // 1. Torhüter vor die Linie seines Tores
  const goals = items.filter((i) => i.t === 'goal' || i.t === 'small');
  for (const p of players.filter((q) => q.s === 3)) {
    const g = goals.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!g || Math.hypot(g.x - p.x, g.y - p.y) > 15) continue;
    const dir = Math.abs(((g.r || 0) % 360) - 180) < 1 ? -1 : 1; // Tor oben (r 0): Feld liegt unten
    p.y = f2(g.y + dir * (R(p) + 0.7));
    p.x = f2(clamp(p.x, g.x - 3, g.x + 3));
  }
  // 2. Überlappungen auflösen (Torhüter bleibt stehen)
  for (let round = 0; round < 40; round++) {
    let moved = false;
    for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      const need = R(a) + R(b) + 0.8;
      if (d >= need) continue;
      if (d < 0.01) { dx = 0.3; dy = 1; d = Math.hypot(dx, dy); }
      const push = (need - d) / d, fa = a.s === 3 ? 0 : b.s === 3 ? 1 : 0.5;
      a.x -= dx * push * fa; a.y -= dy * push * fa; b.x += dx * push * (1 - fa); b.y += dy * push * (1 - fa);
      clampP(a); clampP(b); moved = true;
    }
    if (!moved) break;
  }
  players.forEach((p) => { p.x = f2(p.x); p.y = f2(p.y); });
  // 3. Linien: Enden, die an einem Spieler hängen, mitziehen und an den Kreisrand setzen
  const near = (x, y, slack) => {
    let best = null;
    for (const p of players) { const o = orig.get(p); const d = Math.hypot(o.x - x, o.y - y); if (d <= R(p) + slack && (!best || d < best.d)) best = { p, d }; }
    return best && best.p;
  };
  for (const l of items.filter((i) => i.t === 'line' && !i.art)) {
    const ps = near(l.x1, l.y1, 2.5), pe = l.d ? null : near(l.x2, l.y2, 1.2); // nur Pässe (durchgezogen) enden am Mitspieler
    if (ps) { const o = orig.get(ps); l.x1 += ps.x - o.x; l.y1 += ps.y - o.y; }
    if (pe && pe !== ps) { const o = orig.get(pe); l.x2 += pe.x - o.x; l.y2 += pe.y - o.y; }
    const L = Math.hypot(l.x2 - l.x1, l.y2 - l.y1) || 1, ux = (l.x2 - l.x1) / L, uy = (l.y2 - l.y1) / L;
    if (ps) { l.x1 = ps.x + ux * (R(ps) + 0.35); l.y1 = ps.y + uy * (R(ps) + 0.35); }
    if (pe && pe !== ps) { l.x2 = pe.x - ux * (R(pe) + 0.45); l.y2 = pe.y - uy * (R(pe) + 0.45); }
    for (const k of ['x1', 'y1', 'x2', 'y2']) l[k] = f2(l[k]);
  }
  // 4. Ball: neben dem nächsten Spieler, ohne Überlappung
  const ball = items.find((i) => i.t === 'ball');
  if (ball && players.length) {
    const p = players.slice().sort((a, b) => Math.hypot(orig.get(a).x - ball.x, orig.get(a).y - ball.y) - Math.hypot(orig.get(b).x - ball.x, orig.get(b).y - ball.y))[0];
    const o = orig.get(p); let ang = Math.atan2(ball.y - o.y, ball.x - o.x); if (!Number.isFinite(ang)) ang = -Math.PI / 4;
    const r = R(p) + BALL_R + 0.25;
    const free = (a) => players.every((q) => q === p || Math.hypot(p.x + Math.cos(a) * r - q.x, p.y + Math.sin(a) * r - q.y) > R(q) + BALL_R + 0.3);
    const tries = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI].map((d) => ang + d);
    const a = tries.find(free) ?? ang;
    ball.x = f2(p.x + Math.cos(a) * r); ball.y = f2(p.y + Math.sin(a) * r);
  }
  // 5. Spielerzahl prüfen (Anspieler/Trainer = N dürfen zusätzlich sein)
  const gruende = [];
  if (feld != null) {
    const fp = players.filter((p) => p.s !== 3), ohneN = fp.filter((p) => p.c !== 'amber').length, twN = players.length - fp.length;
    if (ohneN !== feld && fp.length !== feld) gruende.push(`Spielerzahl: Zeichnung ${ohneN} Feldspieler${fp.length !== ohneN ? ` (+${fp.length - ohneN} N)` : ''}, Vorgabe ${feld}`);
    if (tw != null && twN !== tw) gruende.push(`Torhüter: Zeichnung ${twN}, Vorgabe ${tw}`);
  }
  return { diagram: { ...dg, items }, gruende };
}

export function rasterDiagram(items, { raum, drittel } = {}) {
  if (raum && raum.bezug === 'keiner') {
    // neutrales Feld 100 × 80 (11.12.): GLEICHER Maßstab in beide Richtungen (früher wurde die Länge auf zwei Drittel gestaucht).
    // Mittelpunkt des Inhalts (Spielfeld, sonst alle Elemente) in die Mitte; nur wenn es nicht passt, wird verkleinert (k < 1).
    const m0 = metersToRaster(items);
    const feld = m0.find((i) => i.t === 'zone' && i.art === 'feld');
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    const box = (x, y) => { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); };
    if (feld) { box(feld.x, feld.y); box(feld.x + feld.w, feld.y + feld.h); }
    else m0.forEach((i) => { if ('x1' in i) { box(i.x1, i.y1); box(i.x2, i.y2); } else if ('x' in i) { box(i.x, i.y); if (i.t === 'zone') box(i.x + i.w, i.y + i.h); } });
    if (!Number.isFinite(a)) { a = 50; b = 50; c = 40; d = 40; }
    const k = Math.min(1, 84 / Math.max(1, b - a), 64 / Math.max(1, d - c)), cx = (a + b) / 2, cy = (c + d) / 2;
    const px = (x) => f2(50 + (x - cx) * k), py = (y) => f2(40 + (y - cy) * k);
    const m = m0.map((it) => {
      const r = { ...it };
      if ('x' in r) { r.x = px(it.x); r.y = py(it.y); }
      if ('x1' in r) { r.x1 = px(it.x1); r.y1 = py(it.y1); r.x2 = px(it.x2); r.y2 = py(it.y2); }
      if (it.t === 'zone') { r.w = f2(it.w * k); r.h = f2(it.h * k); }
      return r;
    });
    return { v: 2, field: 'neutral', numbers: false, seq: m.filter((i) => i.t === 'p').length, items: m, ...(k < 1 ? { mpe: f2(U * k) } : {}) };
  }
  const items2 = metersToRaster(items);
  return { v: 2, field: 'raster', drittel: normDrittel(drittel), numbers: false, seq: items2.filter((i) => i.t === 'p').length, items: items2 };
}

/* ---------- Vorschläge ---------- */
export const DIAG_HINT = `ZEICHNUNG "items": Koordinaten in METERN auf dem echten Großfeld (x 0–68 von links nach rechts, y 0–105 von oben nach unten, angegriffenes Tor OBEN bei y=0; Spuren: Flügel 0–13,8 / Halbraum 13,8–24,8 / Zentrum 24,8–43,2 / Halbraum 43,2–54,2 / Flügel 54,2–68; Drittel: Torerzielung y 0–35, Übergang 35–70, Aufbau 70–105). Die Form steht im RAUM der Szene (siehe RAUM). Item-Typen: {"t":"p","c":"pink|white|amber","x":..,"y":..,"tw":false} (pink = OFF/Angriff, white = DEF/Verteidiger, amber = N/neutral; tw:true für Torhüter), {"t":"ball","x":..,"y":..} (GENAU EIN Ball, direkt neben dem Spieler, bei dem die Aktion startet, ca. 1,5 m vom Spieler), {"t":"cone","c":"amber","x":..,"y":..}, {"t":"dummy","x":..,"y":..}, {"t":"pole","x":..,"y":..}, {"t":"goal|small|mini","x":..,"y":..,"r":0|180} (groß 7,32 m, klein 5 m, mini), {"t":"line","x1":..,"y1":..,"x2":..,"y2":..,"c":"pink|white","d":true,"a":true} (d = gestrichelt für Laufwege/Dribbling, durchgezogen für Pässe; a = Pfeilspitze; Verteidigerlinien gestrichelt; "k":1,2,3 … = Ablaufnummer in der Reihenfolge des Ablaufs, nur an den Aktionen des Ablaufs, gleichzeitige Aktionen bekommen die nächste Nummer), {"t":"zone","x":..,"y":..,"w":..,"h":..,"c":"pink|white|amber","hatch":true} (Rechteck; hatch = Tabuzone schraffiert). Offensivteam IMMER pink. Spielerzahl wie vorgegeben (Feldspieler + TW).`;

export function raumText(raum) {
  if (!raum) return 'kein Raumbezug (neutrales Feld)';
  const sp = SPUREN.filter((s) => (raum.spuren || []).includes(s));
  const dr = ['aufbau', 'uebergang', 'tor'].filter((d) => (raum.drittel || []).includes(d));
  return `Spuren: ${sp.join(', ') || 'offen'}; Drittel: ${dr.join(', ') || 'offen'}`;
}

/** W29: feste Lösungsliste der Grundsituation, aus der die KI 2–3 auswählt. */
function coachBlock(lesart) {
  if (lesart.bezug2v1 === 'keiner') return '';
  const ls = loesungenFor(lesart.grundsituationen);
  if (!ls.length) return '';
  return `\nCOACHINGPUNKTE: Wähle aus dieser FESTEN Liste genau die 2–3 Lösungen, die deine Form am stärksten provoziert (Organisation, Regeln, Verteidigerverhalten der Stufe). Keine anderen, keine neuen, Texte nicht umschreiben. Je Lösung ein Satz "warum": woran in DIESER Form die Spieler genau diese Lösung brauchen.\n${ls.map((l) => `${l.id} | ${l.name}: ${l.text}`).join('\n')}\n"coaching": [{"id":"..","warum":".."}] (2–3 Einträge).`;
}

export function vorschlagPrompt({ stufe, teil, feld, tw, lesart, text, kb, regeln, marks, stil = '', vorbilder = '' }) {
  const st = STAGES[stufe - 1], t = TEILE.find((x) => x.id === teil);
  const raumInfo = lesart.raum.spuren.length && lesart.raum.drittel.length
    ? `RAUM: ${raumText(lesart.raum)}. Lege die Form genau dorthin auf das Großfeld.` : 'RAUM: nicht festgelegt. Wähle einen passenden Raum und nenne ihn in "raum".';
  const sits = lesart.grundsituationen.map((g) => `${g.sit} (${g.ebenen} Ebene${g.ebenen === 2 ? 'n' : ''})`).join(', ') || 'keine (kein 2v1-Bezug)';
  const warm = teil === 'warmup' || teil === 'hinfuehrung'
    ? '\nWARM-UP/HINFÜHRUNG: Form mit 2v1-Kern, Belastung passend zum Teil (eher gering bis mittel), angereichert durch eine andere Methodik (Verheijen-Spielausschnitt, Rondo oder differenzielles Lernen). Der 2v1-Kern bleibt erkennbar.' : '';
  return `Du bist Trainingsdesigner für Fußball. Lucas Methodik: 2v1 (Peters/Schumacher) ist die Linse. Er plant auf Vorrat und will saubere, methodisch einwandfreie Formen.

WISSENSBASIS:
${kb}

LESART DER SZENE (von Luca bestätigt): ${lesart.kurz} ${lesart.begruendung}
Grundsituation(en): ${sits}. 2v1-Bezug: ${lesart.bezug2v1}. Phase: ${lesart.phase || 'offen'}. Spielelement: ${lesart.element || 'offen'}.
${raumInfo}
${text ? 'BESCHREIBUNG VON LUCA: ' + text : ''}${marks ? '\n' + marks : ''}

${stil ? stil + '\n\n' : ''}${vorbilder ? vorbilder + '\n\n' : ''}VORGABEN: Teil der Einheit: ${t ? t.name + ' (' + t.tip + ')' : teil}. Spieler: ${feld} Feldspieler + ${tw} Torhüter. Stufe der Peters-Reihe: ${st.n} ${st.name} (${st.idea}) — diese Form unterscheidet sich von den anderen beiden Vorschlägen genau durch diese Stufe (Verteidigerverhalten: ${DEF.map((d) => d.n + ' ' + d.name + ' = ' + d.idea).join('; ')}).${warm}

AUFGABE: Baue aus der Szene EINE Trainingsform auf dieser Stufe. Du schreibst KEINE eigenen Lösungen, sondern nur Organisation, Ablauf, Regeln und Kriterien.${coachBlock(lesart)} Passt etwas nicht zu 2v1, zwinge es nicht hinein. Erfinde nichts: Unsicheres kommt in "offen".
REGELBAUKASTEN (id | Titel | Methodik | Wirkung): ${regeln}
"regelvorschlaege": 0–2 IDs aus dem Baukasten, nur wo sie hier sinnvoll sind.

${DIAG_HINT}

Deutsch, knapp, Stichpunkte (je höchstens 5). Antworte NUR mit JSON: {"title":"kurzer Titel","goal":"Trainingsziel in einem Satz","goals":["1-3 IDs aus: ${GID.join(', ')}"],"load":"gering|mittel|hoch","method":"${METH.map((m) => m.id).join('|')}","tasks":["${TASKS.join('|')}"],"element":"${ELEM.join('|')}","def":1,"raum":{"spuren":[],"drittel":[]},"scene":"Ausgangsszene/Idee in 1-2 Sätzen","organisation":["..."],"ablauf":["..."],"regeln":["..."],"kriterien":["..."],"offen":["..."],"coaching":[{"id":"..","warum":".."}],"regelvorschlaege":[{"id":"..","wo":".."}],"items":[...]}`;
}

/** Rohantwort von Claude → Vorschlag-Dokument (Schema 2) plus Prüfung. */
export function buildVorschlag(raw, ctx) {
  const { stufe, teil, feld, tw, lesart, text, shotIds = [], reiheId = null, pos = 1, regeln = [], now = Date.now() } = ctx;
  const method = METH.some((m) => m.id === raw.method) ? raw.method : lesart.bezug2v1 === 'direkt' ? '2v1' : 'spielausschnitt';
  const goals = (Array.isArray(raw.goals) ? raw.goals : []).filter((g) => GID.includes(g)).slice(0, 3);
  if (!goals.length) goals.push('entscheidungen');
  const load = LOADS.some((l) => l.id === raw.load) ? raw.load : LOAD_OF_GOAL[goals[0]] || 'mittel';
  const raumVonLesart = lesart.raum.spuren.length && lesart.raum.drittel.length;
  const pflichtFall = (shotIds.length > 0 || lesart.hasShots) && lesart.bezug2v1 === 'direkt';
  const rawHatRaum = (raw.raum?.drittel || []).length > 0;
  const raumNeutral = !raumVonLesart && !rawHatRaum && !pflichtFall;
  // Pflichtfall ohne bestätigten Raum: Raum bleibt offen (null) → Nacharbeit „raum-fehlt“, Zeichnung vorläufig im Übergangsdrittel
  const raum = pflichtFall && !raumVonLesart ? null : raumNeutral
    ? { bezug: 'keiner' }
    : { bezug: 'feld', spuren: raumVonLesart ? lesart.raum.spuren : SPUREN.filter((s) => (raw.raum?.spuren || []).includes(s)), drittel: raumVonLesart ? lesart.raum.drittel : DRITTEL.filter((d) => (raw.raum?.drittel || []).includes(d)) };
  if (raum && raum.bezug === 'feld') { if (!raum.spuren.length) raum.spuren = null; if (!raum.drittel.length) raum.drittel = null; }
  const dr = raum && raum.bezug === 'feld' && raum.drittel ? raum.drittel : ['uebergang'];
  const { diagram, gruende: zeichnungGruende } = aufraeumen(rasterDiagram(raw.items, { raum: raumNeutral ? { bezug: 'keiner' } : null, drittel: dr }), { feld, tw });
  const sits = lesart.grundsituationen;
  // W29: alle Lösungen der Grundsituation bleiben an der Form (aufklappbar), die 2–3 gewählten tragen gewaehlt + warum
  const kandidaten = lesart.bezug2v1 === 'keiner' ? [] : loesungenFor(sits);
  const wahl = new Map();
  for (const c of Array.isArray(raw.coaching) ? raw.coaching : []) {
    const id = typeof c === 'string' ? c : c?.id;
    if (kandidaten.some((l) => l.id === id) && !wahl.has(id) && wahl.size < 3) wahl.set(id, String(c?.warum || '').trim().slice(0, 240));
  }
  const coaching = kandidaten.map((l) => (wahl.has(l.id) ? { id: l.id, gewaehlt: true, warum: wahl.get(l.id) } : { id: l.id }));
  const gewaehlt = [...wahl.keys()];
  const def = lesart.bezug2v1 === 'direkt' ? clamp(Math.round(num(raw.def, stufe)), 1, 4) : null;
  const ebenen = sits.some((g) => g.ebenen === 2) ? 'zwei' : sits.length ? 'eine' : null;
  const tot = (feld || 0) + (tw || 0);
  const lst = (a) => (Array.isArray(a) ? a.map(String).filter(Boolean).slice(0, 6) : []);
  const sec = (t, a) => (a.length ? `## ${t}\n${a.map((x) => '- ' + x).join('\n')}\n` : '');
  const org = lst(raw.organisation), abl = lst(raw.ablauf), reg = lst(raw.regeln), vari = lst(raw.variationen), kri = lst(raw.kriterien);
  const loes = (gewaehlt.length ? coaching.filter((c) => c.gewaehlt) : coaching).map((c) => ({ ...ALLE_LOESUNGEN.find((l) => l.id === c.id), warum: c.warum })).filter((l) => l.id);
  const description = [String(raw.goal || ''), raw.scene ? `## Szene\n${raw.scene}\n` : '', sec('Organisation', org), sec('Ablauf', abl), sec('Regeln', reg), sec('Variationen', vari),
    loes.length ? `## Coachingpunkte\n${loes.map((l) => `- **${l.name}**: ${l.warum ? l.warum + ' – ' : ''}${l.text}${l.seite ? ' · ' + l.seite : ''}`).join('\n')}\n` : '', sec('Kriterien', kri)].filter(Boolean).join('\n');
  const rs = (Array.isArray(raw.regelvorschlaege) ? raw.regelvorschlaege : []).filter((x) => x && regeln.includes(x.id)).slice(0, 2).map((x) => ({ id: x.id, wo: String(x.wo || '') }));
  const offen = lst(raw.offen);
  const doc = {
    schema: SCHEMA_VERSION, status: 'entwurf',
    title: String(raw.title || 'Trainingsform').slice(0, 90), author: 'Luca Becker', source: '2v1 Werkstatt', description,
    part: teil, load, goals, tasks: (Array.isArray(raw.tasks) ? raw.tasks : []).filter((x) => TASKS.includes(x)).slice(0, 2),
    focus: FOCUS_OF_STUFE[stufe] || 'entscheiden', height: heightOf(raum && raum.drittel), phase: ({ Ballbesitz: 'attack', 'Gegen den Ball': 'defend' })[lesart.phase] || null,
    methods: [method], element: ELEM.includes(raw.element) ? raw.element : lesart.element || null,
    players: bandOf(tot), spieler: { feld, tw },
    diagram, raum, bezug2v1: lesart.bezug2v1, grundsituationen: sits, stufe, def,
    coaching, coachingFrei: [],
    szene: (shotIds.length || text) ? { shots: shotIds, text: text || '', lesart: { kurz: lesart.kurz, begruendung: lesart.begruendung, phase: lesart.phase, element: lesart.element, raum: lesart.raum, grundsituationen: sits } } : null,
    reihe: reiheId ? { id: reiheId, pos } : null,
    // Zum Weiterlaufen von Tag-Skill (Teil C) und alter Filter, bis die Skills umgestellt sind:
    profile: { bezug: lesart.bezug2v1, sits: sits.map((g) => g.sit), ebenen, stufe: lesart.bezug2v1 === 'direkt' ? stufe : null, def },
    check: false, goalsReview: false, todo: offen.length ? offen.join(' · ') : null, imageId: null,
    regelvorschlaege: rs, createdAt: now, updatedAt: now,
  };
  const pflichtLesart = { ...lesart, hasShots: shotIds.length > 0 || lesart.hasShots };
  const { errors, gruende } = validateForm({ ...doc, szene: shotIds.length ? doc.szene : null });
  const offenGruende = pflichtLesart.hasShots ? gruende : [];
  if (offenGruende.length || zeichnungGruende.length) { doc.status = 'nacharbeit'; doc.nacharbeit = [...offenGruende, ...zeichnungGruende]; }
  const fatal = errors.filter((e) => !/Gründe offen/.test(e));
  return { doc, errors: fatal };
}

export { LOESUNGEN };
