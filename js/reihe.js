// Sprint 4 Schritt 1 (W35): echte Peters-Reihe. Erst die Grundidee der Reihe, dann je Stufe ausformulieren, dann zeichnen.
// Reine Logik ohne DOM (Prompts + Normalisierung), damit sie sich in Node testen lässt.
// Konzept: „Konzept Sprint 4 – Peters-Reihe und Prüfschritt.md“ im Ordner Trainingsapp.
import { STAGES, DEF, ELEM, GOALS, TASKS, METH, TEILE } from './konst.js';
import { loesungenFor } from '../data/loesungen.js';
import { raumText } from './vorschlaege.js';
import { benchmarkText } from './benchmark.js';
import { BAUSTEINE_HINT, bausteineZuItems, tiefenBereich } from './bausteine.js';

const GID = GOALS.map((g) => g[0]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const txt = (v, n = 400) => String(v == null ? '' : v).trim().slice(0, n);
const liste = (a, n = 6) => (Array.isArray(a) ? a.map((x) => txt(x, 300)).filter(Boolean).slice(0, n) : []);

/** Was sich je Stufe ändert (Luca 8.12.): keine Stufe ohne Entscheidung, Stufe 4 im Hauptteil = Spielausschnitt mit realistischem Zahlenverhältnis. */
export function stufenPlan(stufe, teil) {
  const main = teil === 'main';
  return ({
    1: { def: 1, gegner: 'ein teilaktiver Gegner oder Störspieler (z. B. nur auf einer Linie, nur Passweg zustellen, halbaktiv) – nie ganz ohne Gegner, die Angreifer müssen trotzdem entscheiden', folge: 'Abschluss oder Weiterspielen mit wenig Druck', tempo: 'Entscheiden bei reduzierter Intensität' },
    2: { def: 2, gegner: 'ein Verteidiger, der auf einer Linie oder in einer 6–8 m tiefen Zone verteidigt', folge: 'Durchbruch über eine Linie oder auf ein Minitor', tempo: 'Entscheiden' },
    3: { def: 3, gegner: 'Verteidiger darf nachsetzen, dazu Torwart; bei 2 Ebenen ein zweiter Verteidiger', folge: 'Wettkampftor mit Torwart, Konter-Tor nach Ballgewinn', tempo: 'Wettkampftempo, viele Wiederholungen' },
    4: { def: 4, gegner: main ? 'Spielausschnitt in REALISTISCHEM Zahlenverhältnis (z. B. 4v4+TW, 5v4, Linien wie im 11v11), Verteidiger vollaktiv, keine dauerhafte künstliche Überzahl' : 'Verteidiger vollaktiv im ganzen Raum, kleines Spiel', folge: 'beide Richtungen, Regel provoziert das Thema immer wieder', tempo: 'Spiel' },
  })[stufe] || { def: clamp(stufe, 1, 4), gegner: '', folge: '', tempo: '' };
}

const LEITLINIE = `LUCAS LEITLINIE: Spieler sollen schnell in Entscheidungen kommen, so wenig stumpfe Wiederholung wie möglich. Der Ablauf gibt nur den START vor (Auftaktaktion); danach entscheiden die Spieler – keine festen Laufwege, keine vorgeschriebene Pass-Reihenfolge. Startpositionen und Auftakt variieren (mehrere Starts). Ziel: die Spieler „spielen das Spiel“ statt „die Übung zu beherrschen“.
AUFBAU (Luca 11.12.): mit SO WENIG AUFBAU WIE MÖGLICH eine Form bauen, die SO SPIELNAH WIE MÖGLICH ist. Die Methodik steckt im Aufbau, nicht in vorgeschriebenen Pass- oder Laufwegen: Feldgröße, Verteidigerlinien (Verteidiger bleibt auf einer Linie), Verteidigerzonen, Tabuzonen, Mini- oder Großtore, Kontertore, Zahlenverhältnis. Ein Feld, ein klares Ziel (Tor/Linie), wenig Hütchen, keine Stationen.`;

/* ---------- Schritt B: Grundidee ---------- */
export function grundideePrompt({ stufen, teil, feld, tw, lesart, text, kb, regeln, marks, stil = '', vorbilder = '' }) {
  const t = TEILE.find((x) => x.id === teil);
  const sits = lesart.grundsituationen.map((g) => `${g.sit} (${g.ebenen} Ebene${g.ebenen === 2 ? 'n' : ''})`).join(', ') || 'keine (kein 2v1-Bezug)';
  const ls = lesart.bezug2v1 === 'keiner' ? [] : loesungenFor(lesart.grundsituationen);
  const raumInfo = lesart.raum.spuren.length && lesart.raum.drittel.length ? `RAUM: ${raumText(lesart.raum)}.` : 'RAUM: nicht festgelegt – wähle einen passenden Raum.';
  return `Du bist Trainingsdesigner für Fußball. Lucas Methodik: 2v1 (Peters/Schumacher) ist die Linse.

WISSENSBASIS:
${kb}

LESART DER SZENE (von Luca bestätigt): ${lesart.kurz} ${lesart.begruendung}
Grundsituation(en): ${sits}. 2v1-Bezug: ${lesart.bezug2v1}. Phase: ${lesart.phase || 'offen'}. Spielelement: ${lesart.element || 'offen'}.
${raumInfo}
${text ? 'BESCHREIBUNG VON LUCA: ' + text : ''}${marks ? '\n' + marks : ''}

${stil ? stil + '\n\n' : ''}${vorbilder ? vorbilder + '\n\n' : ''}${LEITLINIE}

${benchmarkText({ lesart, teil, text, stufe: stufen[stufen.length - 1] }, 2)}

AUFGABE: Lege die GRUNDIDEE einer methodischen Reihe nach Peters fest – noch keine fertigen Formen. Aus derselben Grundidee entstehen danach drei Formen auf den Stufen ${stufen.join(', ')}. Teil der Einheit: ${t ? t.name : teil}. Spieler: ${feld} Feldspieler + ${tw} Torhüter.
Das GERÜST bleibt in allen drei Formen GLEICH: Raum, Grundsituation, Kern-Gruppe (Ballführender, Mitspieler, Anhänger, Verteidiger), Auftaktaktion (wie das 2v1 entsteht), Spielrichtung und Ziel, Wiedererkennungsmerkmal aus der Szene, Coachingpunkte.
Von Stufe zu Stufe steigt NUR der Druck (pro Schritt eine, höchstens zwei Stellschrauben):
${stufen.map((s) => { const p = stufenPlan(s, teil), st = STAGES[s - 1]; return `- Stufe ${s} ${st.name}: Gegner: ${p.gegner}. Folgeaktion: ${p.folge}. Tempo: ${p.tempo}.`; }).join('\n')}
${ls.length ? `COACHINGPUNKTE: Wähle aus dieser FESTEN Liste die 2–3 Lösungen, die die ganze Reihe provoziert. Keine anderen, keine neuen.\n${ls.map((l) => `${l.id} | ${l.name}: ${l.text}`).join('\n')}` : 'Kein 2v1-Bezug: keine Coachingpunkte aus der Liste, "coaching": [].'}
REGELBAUKASTEN (id | Titel | Methodik | Wirkung; Favoriten stehen oben): ${regeln}
Wähle je Stufe 0–1 Regel aus dem Baukasten, die dort sinnvoll ist (Favoriten bevorzugt).
Passt die Szene nicht zu 2v1, zwinge sie nicht hinein. Erfinde nichts: Unsicheres kommt in "offen".

Deutsch, knapp. Antworte NUR mit JSON:
{"satz":"die Grundidee in EINEM Satz (Raum, Aktion, Ziel)","auftakt":"wie das 2v1 entsteht, 1 Satz","spielrichtung":"wohin gespielt wird (Tor mit TW, Minitor, Linie)","kern":"Kern-Gruppe und Rollen, 1 Satz","merkmal":"Wiedererkennungsmerkmal aus der Szene, 1 Satz","coaching":["id",".."],"stufen":[${stufen.map((s) => `{"stufe":${s},"aenderung":"was sich gegenüber der vorigen Stufe ändert, 1 kurzer Satz (bei der ersten: womit die Reihe startet)","regel":"id oder leer"}`).join(',')}],"offen":["..."]}`;
}

/** Rohantwort → Grundidee. Coachingpunkte werden auf die feste Liste begrenzt, Stufen auf die vorgegebenen. */
export function normalizeGrundidee(raw = {}, { stufen, lesart, teil, regeln = [] }) {
  const kand = lesart.bezug2v1 === 'keiner' ? [] : loesungenFor(lesart.grundsituationen).map((l) => l.id);
  const coaching = [...new Set((Array.isArray(raw.coaching) ? raw.coaching : []).map((c) => (typeof c === 'string' ? c : c?.id)).filter((id) => kand.includes(id)))].slice(0, 3);
  const rs = Array.isArray(raw.stufen) ? raw.stufen : [];
  return {
    satz: txt(raw.satz, 240) || txt(lesart.kurz, 240),
    auftakt: txt(raw.auftakt, 240), spielrichtung: txt(raw.spielrichtung, 160), kern: txt(raw.kern, 240), merkmal: txt(raw.merkmal, 240),
    coaching,
    stufen: stufen.map((s, i) => {
      const r = rs.find((x) => +x?.stufe === s) || rs[i] || {};
      const regel = regeln.includes(r.regel) ? r.regel : null;
      return { stufe: s, aenderung: txt(r.aenderung, 180), regel, ...stufenPlan(s, teil) };
    }),
    offen: liste(raw.offen, 4),
  };
}

/** Gerüst als Prompt-Text (für Stufen und Zeichnen). */
export function geruestText(idee) {
  return `GRUNDIDEE DER REIHE (gilt für alle drei Formen, NICHT ändern): ${idee.satz}
- Auftakt: ${idee.auftakt || 'offen'}
- Spielrichtung/Ziel: ${idee.spielrichtung || 'offen'}
- Kern-Gruppe: ${idee.kern || 'offen'}
- Wiedererkennungsmerkmal: ${idee.merkmal || 'offen'}`;
}

/* ---------- Schritt C: eine Stufe ausformulieren (ohne Koordinaten) ---------- */
export function stufePrompt({ stufe, teil, feld, tw, lesart, text, idee, regelText = '', stil = '', vorbilder = '' }) {
  const st = STAGES[stufe - 1], t = TEILE.find((x) => x.id === teil);
  const spec = idee.stufen.find((s) => s.stufe === stufe) || { ...stufenPlan(stufe, teil), aenderung: '' };
  const d = DEF[spec.def - 1];
  const ls = loesungenFor(lesart.grundsituationen).filter((l) => idee.coaching.includes(l.id));
  const warm = teil === 'warmup' || teil === 'hinfuehrung'
    ? '\nWARM-UP/HINFÜHRUNG: Intensität reduziert (teilaktive Gegner, Störspieler), Entscheidungen trotzdem gefordert; Rondo-, Verheijen- oder differenzielle Elemente erlaubt, der 2v1-Kern bleibt erkennbar.' : '';
  return `Du bist Trainingsdesigner für Fußball. Lucas Methodik: 2v1 (Peters/Schumacher) ist die Linse.

LESART: ${lesart.kurz} Grundsituation(en): ${lesart.grundsituationen.map((g) => g.sit + ' (' + g.ebenen + ' Ebene' + (g.ebenen === 2 ? 'n' : '') + ')').join(', ') || 'keine'}. RAUM: ${raumText(lesart.raum)}.
${text ? 'BESCHREIBUNG VON LUCA: ' + text + '\n' : ''}
${geruestText(idee)}

${stil ? stil + '\n\n' : ''}${vorbilder ? vorbilder + '\n\n' : ''}${LEITLINIE}

${benchmarkText({ lesart, teil, text, stufe }, 2)}

DEINE FORM: Stufe ${st.n} ${st.name} (${st.idea}). Teil der Einheit: ${t ? t.name : teil}. Spieler: GENAU ${feld} Feldspieler + ${tw} Torhüter.
- Gegner: ${spec.gegner} (Verteidigerverhalten ${d ? d.n + ' ' + d.name + ' = ' + d.idea : spec.def})
- Folgeaktion: ${spec.folge}
- Tempo: ${spec.tempo}
- Änderung zur vorigen Stufe: ${spec.aenderung || '–'}${regelText ? '\n- Eingebaute Regel aus dem Baukasten (sichtbar in Ablauf oder Regeln): ' + regelText : ''}${warm}

AUFGABE: Formuliere GENAU DIESE Form aus. Gerüst nicht ändern, nur die Stellschrauben dieser Stufe. Du schreibst KEINE eigenen Lösungen.
"aufstellung": jede Person mit Rolle und Startort in Worten, bezogen auf Feldmarken (z. B. "DEF1 Verteidiger auf der Linie am Strafraumeck rechts", "OFF1 Ballführender im rechten Halbraum 30 m vor dem Tor, mit Ball"). Genau ${feld} Feldspieler + ${tw} TW. Keine Koordinaten.
KENNUNGEN: Nenne Spieler im GANZEN Text einheitlich OFF1, OFF2 … (Angriff), DEF1, DEF2 … (Verteidigung), N1 … (Neutrale), TW. Jede genannte Kennung kommt in "aufstellung" vor.
"feld": Spielfeld als "Breite × Länge m" (wie im Buch: 2v1-Korridor 11–14 × 25–35 m, 2v1/3v2 mit Tor 20–25 × 25–35 m, Spielphasenform eine Halbspur+Außenspur bzw. Strafraumbreite bis Drittellinie, Spielform halbes Feld in Strafraumbreite ca. 40 × 50 m oder doppelter Strafraum ca. 40 × 33 m).
"organisation": wie „Aufbau und Organisation“ im Buch: Raum mit Feldmarke und Maß, Linien/Zonen/Tore mit Maß und Lage, wer steht wo (mit Kennungen). "ablauf": wie „Ablauf und Ziele“: Start → „Ziel: …“ → Entscheidung der Spieler → Ballgewinn/Konter → Neustart/Wechsel. "variationen": 2–4 Stellschrauben wie im Buch (Verteidigerverhalten steigern, weiterer Angreifer + Verteidiger, nur flach, Wettbewerb, Startposition/Spur, Abseitslinie).
"methodik": die methodischen Elemente des Aufbaus mit Maß und Lage (z. B. "Verteidigerlinie 10 m vor dem Minitor, DEF1 darf sie nicht verlassen", "2 Minitore unten als Kontertore", "großes Tor mit TW oben"). So wenig wie möglich, jedes muss das Thema provozieren.
"auftakt": EIN Satz, wie die Aktion startet (wer hat den Ball, erster Pass). KEINE weiteren Pass- oder Laufwegfolgen – danach entscheiden die Spieler.
${ls.length ? `COACHINGPUNKTE der Reihe (fest): ${ls.map((l) => l.id + ' | ' + l.name).join('; ')}. Schreibe je Lösung EINEN Satz "warum": woran in DIESER Form die Spieler genau diese Lösung brauchen.` : ''}
Passt etwas nicht, zwinge es nicht hinein. Erfinde nichts: Unsicheres kommt in "offen".

Deutsch, knapp, Stichpunkte (je höchstens 5). Antworte NUR mit JSON: {"title":"kurzer Titel","goal":"Trainingsziel in einem Satz","goals":["1-3 IDs aus: ${GID.join(', ')}"],"load":"gering|mittel|hoch","method":"${METH.map((m) => m.id).join('|')}","tasks":["${TASKS.join('|')}"],"element":"${ELEM.join('|')}","scene":"Ausgangsszene/Idee in 1-2 Sätzen","organisation":["..."],"ablauf":["..."],"regeln":["..."],"variationen":["..."],"kriterien":["..."],"offen":["..."],"coaching":[{"id":"..","warum":".."}],"aufstellung":["..."],"feld":"20 × 25 m","methodik":["..."],"auftakt":"..."}`;
}

/* ---------- Schritt D: zeichnen (Sprint 5, W39: über Bausteine, die App setzt die Positionen) ---------- */
const hatRaum = (lesart) => !!(lesart && lesart.raum && lesart.raum.spuren.length && lesart.raum.drittel.length);
export function zeichnenPrompt({ stufe, feld, tw, lesart, inhalt }) {
  const st = STAGES[stufe - 1];
  const [lo, hi] = hatRaum(lesart) ? tiefenBereich(lesart.raum) : [0, 105];
  const raumZeile = hatRaum(lesart)
    ? `RAUM: ${raumText(lesart.raum)} (Tiefe ${lo}–${hi} m ab Torlinie). Die App setzt das Spielfeld in diesen Raum; du gibst nur die Feldgröße und alles in Feldmetern an.`
    : 'RAUM: ohne Raumbezug im Großfeld (Rondo, freies Spielfeld). Das Feld wird für sich gezeichnet.';
  return `Du zeichnest eine fertig beschriebene Fußball-Trainingsform als Grafik wie bei Peters/Schumacher. Du erfindest NICHTS dazu – zeichne genau die Beschreibung.

FORM: ${inhalt.title} (Stufe ${st.n} ${st.name})
${raumZeile}
ORGANISATION: ${(inhalt.organisation || []).join(' | ')}
FELD: ${inhalt.feld || 'aus der Organisation ableiten (realistisch für die Spielerzahl)'}
METHODIK (das Wichtigste der Zeichnung, genau das zeichnen): ${(inhalt.methodik || []).join(' | ') || '–'}
REGELN DIESER STUFE: ${(inhalt.regeln || []).join(' | ') || '–'}
AUFSTELLUNG: ${(inhalt.aufstellung || []).join(' | ')}
AUFTAKT: ${inhalt.auftakt || (inhalt.aktionen || [])[0] || '–'}
SPIELER: GENAU ${feld} Feldspieler + ${tw} Torhüter (Anspieler als neutral zusätzlich nur, wenn die Aufstellung sie nennt).

${BAUSTEINE_HINT}
MASSE WIE IM BUCH (Benchmark): Verteidigerlinie 11–14 m breit, zwei Linien 8–12 m auseinander, Verteidigerzone/Taburaum 6–8 m tief, Anspieler 8–15 m vor der ersten Linie; Linienverteidiger 2–3 m vor dem Ballführer. Großtor mit TW oben als Ziel; Kontertore (2 Minitore) unten auf Höhe des Starts, seitlich versetzt – nie neben dem großen Tor. Kaum Hütchen.

Antworte NUR mit JSON: {"feld":{"breite":..,"laenge":..},"tore":[...],"linien":[...],"zonen":[...],"material":[...],"spieler":[...],"auftakt":{..}}`;
}

/** Zeichnung (Bausteine oder alte Meter-Items) → Items in Metern. */
export function zeichnungItems(zeichnung = {}, lesart = null) {
  return zeichnungErgebnis(zeichnung, lesart).items;
}
function zeichnungErgebnis(zeichnung = {}, lesart = null) {
  if (Array.isArray(zeichnung.spieler)) return bausteineZuItems(zeichnung, { raum: hatRaum(lesart) ? lesart.raum : null });
  return { items: Array.isArray(zeichnung.items) ? zeichnung.items : [], hinweise: [] };
}

/** Stufe + Zeichnung + Grundidee → Rohform für buildVorschlag (alter Weg bleibt so unverändert nutzbar). */
export function zusammenfuehren(inhalt = {}, zeichnung = {}, spec = {}, lesart = null) {
  const z = zeichnungErgebnis(zeichnung, lesart);
  // Feld und methodische Elemente stehen vorn in der Organisation (Lucas Fokus: Aufbau statt Ablauf)
  const feldTxt = z.feld ? `Feld ${Math.round(z.feld.breite)} × ${Math.round(z.feld.laenge)} m` : txt(inhalt.feld, 60) ? `Feld ${txt(inhalt.feld, 60)}` : '';
  const org = [...new Set([feldTxt, ...liste(inhalt.methodik, 4), ...liste(inhalt.organisation, 6)].filter(Boolean))];
  const ablauf = liste(inhalt.ablauf, 6);
  if (txt(inhalt.auftakt) && !ablauf.some((a) => a.includes(txt(inhalt.auftakt).slice(0, 25)))) ablauf.unshift(`Start: ${txt(inhalt.auftakt, 200)}`);
  const offen = [...liste(inhalt.offen, 4), ...z.hinweise.filter((h) => /^Feld sehr/.test(h))];
  return { ...inhalt, organisation: org, ablauf, offen, def: spec.def, items: z.items, regelvorschlaege: spec.regel ? [{ id: spec.regel, wo: 'in Ablauf/Regeln eingebaut' }] : [] };
}
