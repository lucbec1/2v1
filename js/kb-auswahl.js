// Relevanz-Auswahl der Wissensnotizen für die Prompts (Anforderungen v2, Abschnitt 17.5).
// Früher wurden alle Notizen alphabetisch angehängt und nach 14.000 Zeichen abgeschnitten; bei 155 Einträgen fiel damit
// fast alles von Verheijen weg. Jetzt: Kern immer dabei, der Rest nach Passung (Teil, Grundsituation, Element, Phase, Freitext).
// Reine Logik ohne DOM. Die Gewichte stehen als Konstanten oben und lassen sich hier ändern.

export const BUDGET = 14000;
export const GEWICHT = { teil: 3, teilWort: 1, sit: 4, sitGrundsituation: 1, element: 3, phase: 2, wortTitel: 2, wortTitelMax: 6, wortIdea: 0.5, wortIdeaMax: 2, kategorie: { Methodik: 0.5, Regel: 0.3, Analyse: -0.5 }, stufeNiedrig: 1, keinBezug2v1: -2 };

/** Methodik-Kern der 2v1-Notizen: bei 2v1-Fällen immer dabei (Titel wie in `knowledge`). */
export const KERN_TITEL = [
  '2vs1 – Stufen der Trainingsform', '2vs1 – Szene in eine Trainingsform übersetzen', '2vs1 – Verteidigerverhalten stufenweise freigeben',
  '2vs1 – Qualitätsmerkmale einer Spielphasenform', '2vs1 – Planungsfilter – vom Spiel zur Trainingsform',
];
const TEIL_THEMEN = { warmup: ['rondo', 'differenzielles-lernen', 'warm-up', 'spielausschnitt'], hinfuehrung: ['rondo', 'differenzielles-lernen', 'warm-up', 'spielausschnitt'], main: ['trainingsgestaltung', 'spielformen', 'uebungsdesign'], cooldown: ['cool-down', 'differenzielles-lernen'] };
const TEIL_WORTE = { warmup: ['rondo', 'spielausschnitt'], hinfuehrung: ['rondo', 'spielausschnitt'], main: [], cooldown: [] };
const ELEMENT_WORTE = { 'Spiel gegen Pressing': ['pressing'], 'Spiel durch das Zentrum': ['zentrum'], 'Spiel in der Halbspur': ['halbspur'], 'Spiel über außen': ['aussen', 'fluegel'], Seitenverlagerung: ['seitenverlagerung', 'verlagerung'], Strafraumverhalten: ['strafraum'], 'Tore erzielen': ['tore erzielen', 'torabschluss'], Konter: ['konter'] };
const PHASE_WORTE = { 'Umschalten nach Ballgewinn': ['umschalten', 'ballgewinn', 'konter'], 'Umschalten nach Ballverlust': ['umschalten', 'ballverlust', 'gegenpressing'], Ballbesitz: ['ballbesitz', 'spielaufbau'], 'Gegen den Ball': ['verteidigen', 'pressing'], Standard: ['standard', 'eckball'] };
const STOP = new Set('dass dies diese dieser einen einem eines eine sich nicht oder aber auch nach beim wird werden wurde sind sein seine ihre ihrer mehr noch nur über unter aus mit und der die das den dem des ein für von vor zum zur auf bei wie als'.split(' '));

export const norm = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const zeile = (k) => `${k.title}: ${k.idea || ''}${k.source ? ' (' + k.source + ')' : ''}`;
const hat = (txt, worte) => worte.some((w) => txt.includes(w));

/** Punkte eines Eintrags für den Fall `ctx` ({ teil, text, lesart: { grundsituationen, element, phase, bezug2v1 }, stufe }). */
export function punkte(k, ctx = {}) {
  const G = GEWICHT, titel = norm(k.title), idea = norm(k.idea), themen = (k.themen || []).map(norm), alles = `${titel} ${themen.join(' ')}`;
  let s = 0;
  const tm = TEIL_THEMEN[ctx.teil] || [];
  if (themen.some((t) => tm.includes(t))) s += G.teil;
  if (hat(`${titel} ${idea}`, TEIL_WORTE[ctx.teil] || [])) s += G.teilWort;
  const l = ctx.lesart || {};
  for (const g of l.grundsituationen || []) {
    const sit = norm(typeof g === 'string' ? g : g.sit);
    if (themen.includes(sit) || titel.includes(`(${sit})`) || titel.includes(`grundsituation ${sit}`)) { s += G.sit; if (titel.includes('grundsituation')) s += G.sitGrundsituation; }
  }
  if (l.element && hat(alles, ELEMENT_WORTE[l.element] || [])) s += G.element;
  if (l.phase && hat(alles, PHASE_WORTE[l.phase] || [])) s += G.phase;
  const woerter = [...new Set(norm(ctx.text).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w)))];
  let wt = 0, wi = 0;
  for (const w of woerter) { if (alles.includes(w)) wt += G.wortTitel; else if (idea.includes(w)) wi += G.wortIdea; }
  s += Math.min(G.wortTitelMax, wt) + Math.min(G.wortIdeaMax, wi);
  s += G.kategorie[k.kategorie] || 0;
  if (ctx.stufe && ctx.stufe <= 2 && /vereinfach/.test(`${titel} ${idea}`)) s += G.stufeNiedrig;
  if (l.bezug2v1 === 'keiner' && (themen.includes('2vs1') || titel.startsWith('2vs1'))) s += G.keinBezug2v1;
  return s;
}

/** Wählt Einträge: Kern (Dossier, bei 2v1 auch Methodik-Kern) immer, dann nach Punkten, bis das Budget voll ist. */
export function kbAuswahl(knowledge, ctx = {}, { budget = BUDGET } = {}) {
  const alle = (Array.isArray(knowledge) ? knowledge : []).filter((k) => k && k.title);
  const zwei = !(ctx.lesart && ctx.lesart.bezug2v1 === 'keiner');
  const kern = alle.filter((k) => k.source === 'Dossier' || (zwei && KERN_TITEL.includes(k.title)));
  const gewaehlt = [], ids = new Set();
  let zeichen = 0;
  const nimm = (k) => { const n = zeile(k).length + 3; if (ids.has(k) || zeichen + n > budget) return false; ids.add(k); gewaehlt.push(k); zeichen += n; return true; };
  kern.sort((a, b) => a.title.localeCompare(b.title, 'de')).forEach(nimm);
  const rest = alle.filter((k) => !ids.has(k)).map((k) => ({ k, p: punkte(k, ctx) })).sort((a, b) => b.p - a.p || a.k.title.localeCompare(b.k.title, 'de'));
  for (const { k, p } of rest) if (p > 0) nimm(k);
  for (const { k, p } of rest) if (p <= 0) nimm(k); // Rest des Budgets mit allgemeinem Wissen füllen
  return { text: gewaehlt.map(zeile).join(' | '), eintraege: gewaehlt, zeichen, verworfen: alle.length - gewaehlt.length };
}
