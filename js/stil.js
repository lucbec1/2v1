// Stilprofil (W32) und Vorbilder (W33). Das Profil kommt aus der Obsidian-Notiz „Stilprofil“ und liegt gespiegelt
// in der Datenbank (stil/profil); die App liest es nur. Ohne Profil oder Favoriten läuft Bauen wie bisher.
import { subscribe } from './db.js';

let PROFIL = null, DRILLS = [], an = false;
const hoerer = new Set();
export function initStil() {
  if (an) return; an = true;
  subscribe('stil', (l) => { PROFIL = l.find((d) => d.id === 'profil') || null; hoerer.forEach((f) => f()); });
  subscribe('drills', (l) => { DRILLS = l; });
}
export const stilProfil = () => PROFIL;
export const beiStilAenderung = (f) => { hoerer.add(f); return () => hoerer.delete(f); };

/** Prompt-Block: Leitsätze als Richtung, nicht als Pflicht (Luca 8.12.). */
export function stilText(p = PROFIL) {
  const ls = (p && p.leitsaetze) || [];
  if (!ls.length) return '';
  return `LUCAS STIL (Richtung, keine Pflicht – nicht jede Form muss jeden Leitsatz erfüllen, aber deine Form soll seine Idee erkennbar abbilden):
${ls.map((l) => `- ${l.satz} (erkennbar an: ${l.pruefen})`).join('\n')}${(p.bausteine || []).length ? `\nTYPISCHE BAUSTEINE: ${p.bausteine.join(' · ')}` : ''}`;
}

const NAH = { warmup: ['hinfuehrung'], hinfuehrung: ['warmup', 'main'], main: ['hinfuehrung'], cooldown: [] };
/** Wählt bis zu n Favoriten-Formen, die zum Bau passen: gleicher Teil zuerst, dann Grundsituation, Methodik, Stufe. */
export function waehleVorbilder(drills, { teil, lesart, stufe } = {}, n = 3) {
  const sits = new Set(((lesart && lesart.grundsituationen) || []).map((g) => g.sit));
  const meth = lesart && lesart.bezug2v1 === 'direkt' ? '2v1' : null;
  const punkte = (d) => {
    let p = 0;
    if (d.part === teil) p += 4; else if ((NAH[teil] || []).includes(d.part)) p += 1;
    if ((d.grundsituationen || []).some((g) => sits.has(g.sit))) p += 2;
    if (meth && (d.methods || []).includes(meth)) p += 1;
    if (stufe && d.stufe === stufe) p += 1;
    if ((d.description || '').length > 120) p += 0.5;
    return p;
  };
  return drills.filter((d) => d.fav && !d.archived)
    .map((d) => ({ d, p: punkte(d) })).filter((x) => x.p >= 2)
    .sort((a, b) => b.p - a.p || (b.d.updatedAt || 0) - (a.d.updatedAt || 0))
    .slice(0, n).map((x) => x.d);
}
export const vorbilderFuer = (ctx, n = 3) => waehleVorbilder(DRILLS, ctx, n);

/** Prompt-Block mit den Vorbildern (vollständige Beschreibung, mit Stufe, wenn gesetzt). */
export function vorbilderText(liste) {
  if (!liste.length) return '';
  return `VORBILDER: So sehen Formen aus, die Luca besonders mag. Übernimm ihre Handschrift (wie Entscheidungen entstehen, wie Gegner dosiert werden, welche Folgen Aktionen haben), aber kopiere sie nicht – deine Form entsteht aus der Szene.
${liste.map((d, i) => `--- Vorbild ${i + 1}: ${d.title} (Teil: ${d.part || '?'}${d.stufe ? `, Stufe ${d.stufe}` : ''}, Methodik: ${(d.methods || []).join('/') || '?'}, Spieler: ${d.spieler?.feld ?? '?'}${d.spieler?.tw ? ' + ' + d.spieler.tw + ' TW' : ''})
${String(d.description || '').slice(0, 1400)}`).join('\n')}`;
}
