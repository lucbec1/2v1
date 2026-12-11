// Sprint 4 Schritt 2 (W36, W34, W37): Prüfschritt. Reine Logik ohne DOM, testbar in Node.
// Zwei Sorten Prüfpunkte (Konzept Sprint 4, Abschnitt 4.2a, Luca 8.12.):
//  - pflicht: Mangel → einmal nachbessern, sonst Nacharbeit
//  - leitlinie: ✗ ist nur ein Hinweis, wird einmal nachgebessert, führt nie zu Nacharbeit
import { STAGES } from './konst.js';
import { geruestText } from './reihe.js';
import { raumText } from './vorschlaege.js';
import { zeichnungPasst } from './bausteine.js';
import { U } from './pitchdraw.js';
import { benchmarkPruefung, BENCH_NAMEN, MASSSTAB_KURZ } from './benchmark.js';

const gleich = (a = [], b = []) => a.length === b.length && a.every((x) => b.includes(x));
export const PUNKTE = {
  spieler: { art: 'pflicht', name: 'Spielerzahl' },
  raum: { art: 'pflicht', name: 'Raum' },
  coaching: { art: 'pflicht', name: 'Coachingpunkte' },
  stufe: { art: 'pflicht', name: 'Stufe' },
  belastung: { art: 'pflicht', name: 'Belastung' },
  '2v1': { art: 'pflicht', name: 'Erkennbares 2v1' },
  stufeki: { art: 'pflicht', name: 'Stufe stimmt' },
  reihe: { art: 'pflicht', name: 'Gleiche Grundidee' },
  zeichnung: { art: 'pflicht', name: 'Zeichnung passt zum Text' },
  benchmark: { art: 'pflicht', name: 'Benchmark (Buchformen)' },
  ...Object.fromEntries(Object.entries(BENCH_NAMEN).map(([id, name]) => [id, { art: 'leitlinie', name }])),
  qualitaet: { art: 'leitlinie', name: 'Peters-Qualitätsmerkmale' },
  zehn: { art: 'leitlinie', name: 'Zehn-Sekunden-Check' },
  regel: { art: 'leitlinie', name: 'Favoriten-Regel' },
};
const punkt = (id, ok, text = '') => ({ id, art: (PUNKTE[id] || { art: id.startsWith('stil:') || id.startsWith('bench:') ? 'leitlinie' : 'pflicht' }).art, ok: !!ok, text });

/** 4.1: was die App selbst sicher prüfen kann. docs = die Formen der Reihe in Stufen-Reihenfolge. */
export function appPruefung(doc, { feld, tw, lesart, teil, alle = [], favRegeln = [], leitlinien = true }) {
  const out = [];
  const ps = (doc.diagram?.items || []).filter((i) => i.t === 'p');
  const nTw = ps.filter((p) => p.s === 3).length, nFeld = ps.filter((p) => p.s !== 3 && p.c !== 'amber').length;
  out.push(punkt('spieler', nFeld === feld && nTw === tw, nFeld === feld && nTw === tw ? '' : `Zeichnung ${nFeld} Feldspieler + ${nTw} TW, Vorgabe ${feld} + ${tw}`));
  const r = doc.raum, lr = lesart.raum;
  if (lr && lr.spuren.length && lr.drittel.length) out.push(punkt('raum', r && r.bezug === 'feld' && gleich(r.spuren || [], lr.spuren) && gleich(r.drittel || [], lr.drittel), 'Raum weicht von der Lesart ab'));
  if (lesart.bezug2v1 !== 'keiner') {
    const g = (doc.coaching || []).filter((c) => c.gewaehlt);
    out.push(punkt('coaching', g.length >= 2 && g.length <= 3 && g.every((c) => c.warum), g.length < 2 ? 'weniger als 2 Coachingpunkte gewählt' : g.some((c) => !c.warum) ? 'Satz „warum“ fehlt' : ''));
  }
  const i = alle.indexOf(doc), vor = i > 0 ? alle[i - 1] : null;
  if (vor) out.push(punkt('stufe', doc.stufe > vor.stufe && (doc.def == null || vor.def == null || doc.def >= vor.def), 'Stufe oder Verteidigerverhalten steigt nicht'));
  // 11.12. (Luca): Zeichnung und Beschreibung dürfen sich nicht widersprechen (Linien, DEF darauf, Tore, Zonen)
  const widerspruch = zeichnungPasst(String(doc.description || '').replace(/## Variationen\n(?:- .*\n?)*/, ''), doc.diagram?.items || [], doc.diagram?.field === 'neutral' ? (doc.diagram.mpe || U) : U);
  out.push(punkt('zeichnung', !widerspruch.length, widerspruch.join('; ')));
  // 11.12. (Luca): Lucas Buchformen sind die Benchmark – Maße, Ziel/Kontertor, wenig Aufbau, Textform (Hinweise)
  for (const b of benchmarkPruefung(doc, { u: doc.diagram?.field === 'neutral' ? (doc.diagram.mpe || U) : U, stufe: doc.stufe })) out.push(punkt(b.id, b.ok, b.text));
  if (teil === 'warmup' || teil === 'cooldown') out.push(punkt('belastung', doc.load !== 'hoch', 'Belastung „hoch“ passt nicht zum Teil'));
  if (leitlinien && favRegeln.length) {
    const drin = (doc.regelvorschlaege || []).some((x) => favRegeln.includes(x.id));
    out.push(punkt('regel', drin, 'keine Favoriten-Regel eingebaut'));
  }
  return out;
}

/** 4.2: KI-Prüfung über alle Formen der Reihe zusammen (eine Anfrage). */
export function pruefPrompt({ docs, idee, lesart, teil, stil = null, favRegelnText = '', leitlinien = true }) {
  const main = teil === 'main';
  const ls = leitlinien ? ((stil && stil.leitsaetze) || []) : [];
  const ids = ['2v1', 'stufeki', 'reihe', 'qualitaet', 'benchmark', ...(main ? ['zehn'] : []), ...ls.map((l) => 'stil:' + l.id)];
  return `Du prüfst Fußball-Trainingsformen einer methodischen Reihe nach Peters/Schumacher. Sei streng, aber fair: ✗ nur bei einem echten, benennbaren Mangel.

${geruestText(idee)}
LESART: ${lesart.kurz} RAUM: ${raumText(lesart.raum)}. 2v1-Bezug: ${lesart.bezug2v1}.

FORMEN:
${docs.map((d) => `=== Stufe ${d.stufe} ${STAGES[d.stufe - 1]?.name || ''} (Verteidiger ${d.def ?? '-'}) – ${d.title}
${String(d.description || '').slice(0, 2200)}`).join('\n')}

CHECKLISTE je Form (id: Frage):
- 2v1: ${lesart.bezug2v1 === 'direkt' ? 'Ist ein 2v1 erkennbar, mit doppelter Drohung (Dribbling UND Pass glaubwürdig), sodass der Verteidiger sich entscheiden muss?' : 'Kein direkter 2v1-Bezug: ok, wenn die Form nichts in 2v1 umdeutet.'}
- stufeki: Tut die Form, was ihre Stufe verspricht (Stufe 1 teilaktiver Gegner/Störspieler, nie ohne Entscheidung; 2 Linie/Zone; 3 Nachsetzen + Wettkampftor + Folgeaktion; 4 vollaktiv${main ? ', im Hauptteil Spielausschnitt in realistischem Zahlenverhältnis' : ''})?
- reihe: Hält sie das Gerüst der Grundidee (Raum, Grundsituation, Auftakt, Spielrichtung) und dreht gegenüber der vorigen Stufe nur 1–2 Stellschrauben?
- qualitaet: Peters-Qualitätsmerkmale: spezifischer Raum, so wenige Spieler wie möglich, spielnaher Start mit Auftaktaktion, so wenig Aufbau wie möglich (ein Feld, wenig Material) mit methodischer Steuerung über Feldgröße, Verteidigerlinie/-zone und Tore statt vorgeschriebener Pass- oder Laufwege, Spielrichtung auf ein Tor, Anhänger vorhanden, hohe Wiederholungszahl.
- benchmark: Hält die Form den Maßstab aus Lucas Buchformen (${MASSSTAB_KURZ})? ✗ nur, wenn ein Punkt klar verfehlt ist; "mangel" nennt den Punkt und die Buch-Lösung (z. B. „Linie 25 m breit → auf 12 m kürzen“).
${main ? '- zehn: Zehn-Sekunden-Check: Gegner, Spielrichtung, Ziele, Anschlussaktion in die andere Phase vorhanden?\n' : ''}${ls.map((l) => `- stil:${l.id}: Leitsatz „${l.satz}“ (erkennbar an: ${l.pruefen}). Richtung, keine Pflicht.`).join('\n')}
${favRegelnText ? `FAVORITEN-REGELN (falls eine Form keine enthält, schlage in "mangel" die passendste vor): ${favRegelnText}` : ''}

Antworte NUR mit JSON: {"formen":[${docs.map((d) => `{"stufe":${d.stufe},"punkte":[{"id":"${ids[0]}","ok":true,"mangel":""}, …alle ids: ${ids.join(', ')}]}`).join(',')}]}
"mangel": bei ✗ ein kurzer Satz, WAS fehlt und WIE man es behebt; bei ✓ leer.`;
}

/** KI-Antwort → Prüfpunkte je Stufe. Unbekannte ids werden verworfen, fehlende gelten als ✓ (die KI hat nichts gefunden). */
export function normalizePruefung(raw = {}, { stufen, teil, stil = null, leitlinien = true }) {
  const ls = leitlinien ? ((stil && stil.leitsaetze) || []) : [];
  const erlaubt = new Set(['2v1', 'stufeki', 'reihe', 'qualitaet', 'benchmark', ...(teil === 'main' ? ['zehn'] : []), ...ls.map((l) => 'stil:' + l.id)]);
  const fs = Array.isArray(raw.formen) ? raw.formen : [];
  const map = new Map();
  stufen.forEach((s, i) => {
    const f = fs.find((x) => +x?.stufe === s) || fs[i] || {};
    const seen = new Map();
    for (const p of Array.isArray(f.punkte) ? f.punkte : []) if (p && erlaubt.has(p.id) && !seen.has(p.id)) seen.set(p.id, punkt(p.id, p.ok !== false, p.ok === false ? String(p.mangel || '').slice(0, 240) : ''));
    for (const id of erlaubt) if (!seen.has(id)) seen.set(id, punkt(id, true));
    map.set(s, [...seen.values()]);
  });
  return map;
}

/** Nachbessern: eine Form gezielt reparieren. Antwort im Format von stufePrompt plus "geaendert". */
export function nachbesserPrompt({ inhalt, maengel, stufe, feld, tw, idee, regelText = '' }) {
  return `Du verbesserst EINE Fußball-Trainingsform (Stufe ${stufe} ${STAGES[stufe - 1]?.name || ''}) gezielt. Ändere NUR, was für die Mängel nötig ist; Gerüst der Reihe, Spielerzahl (GENAU ${feld} Feldspieler + ${tw} TW) und Coachingpunkte bleiben.

${geruestText(idee)}

FORM BISHER (JSON):
${JSON.stringify(inhalt).slice(0, 6000)}

MÄNGEL:
${maengel.map((m) => `- ${m.id}: ${m.text}`).join('\n')}
${regelText ? `PASSENDE FAVORITEN-REGEL zum Einbauen (sichtbar in Ablauf oder Regeln): ${regelText}` : ''}

Antworte NUR mit JSON: dieselben Felder wie die Form bisher (title, goal, goals, load, method, tasks, element, scene, organisation, ablauf, regeln, variationen, kriterien, offen, coaching, aufstellung, feld, methodik, auftakt)${regelText ? ', dazu "regel":"id der eingebauten Regel"' : ''}, plus "geaendert":[{"id":"Mangel-id","was":"kurz, was du geändert hast","behoben":true}].`;
}

/** Endergebnis einer Form: Prüfbericht + Status. pflichtOffen = Pflichtpunkte, die nach dem Nachbessern noch ✗ sind. */
export function abschluss(doc, punkte, geaendert = []) {
  const beh = new Map(geaendert.filter((g) => g && g.id).map((g) => [g.id, g]));
  const final = punkte.map((p) => (p.ok || !beh.has(p.id) ? p : (beh.get(p.id).behoben === true && p.id !== 'spieler' && p.id !== 'zeichnung' && p.id !== 'raum' && p.id !== 'coaching' && p.id !== 'stufe' && p.id !== 'belastung' && p.id !== 'regel') ? { ...p, ok: true, nachgebessert: true } : p));
  const pflichtOffen = final.filter((p) => p.art === 'pflicht' && !p.ok);
  doc.pruefung = {
    punkte: final.map(({ id, art, ok, text, nachgebessert }) => ({ id, art, ok, ...(text && !ok ? { text } : {}), ...(nachgebessert ? { nachgebessert: true } : {}) })),
    nachgebessert: [...beh.values()].map((g) => ({ id: g.id, was: String(g.was || '').slice(0, 200) })),
    at: Date.now(),
  };
  doc.stilCheck = final.filter((p) => p.id.startsWith('stil:')).map((p) => ({ id: p.id.slice(5), ok: p.ok }));
  if (pflichtOffen.length) {
    doc.status = 'nacharbeit';
    doc.nacharbeit = [...new Set([...(doc.nacharbeit || []), ...pflichtOffen.map((p) => `Prüfung: ${(PUNKTE[p.id] || {}).name || p.id}${p.text ? ' – ' + p.text : ''}`)])];
  }
  return { pflichtOffen };
}
