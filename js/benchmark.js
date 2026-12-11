// 11.12. (Luca): Lucas digitalisierte Buchformen (2v1-Buch Peters/Schumacher, Ordner „2vs1“) sind die BENCHMARK
// für alles, was die Werkstatt baut. Hier stehen die daraus abgeleiteten Maßstäbe (Prompt-Text), kompakte
// Vorbild-Formen (werden je nach Lesart mitgegeben, kein Extra-Aufruf, keine Kosten) und App-Prüfungen
// gegen die Maßstäbe (ohne KI). Reine Logik ohne DOM (in Node testbar).

/** Maßstäbe aus 43 Buchformen + Methodik (S. 17–247). Gilt für Inhalt UND Zeichnung. */
export const MASSSTAB = `BENCHMARK (Lucas Buchformen nach Peters/Schumacher – so sehen gute Formen aus, daran wird jede Form gemessen):
AUFBAU
- Die Form steht im ECHTEN Großfeld und nutzt dessen Marken: Spuren (Außen-, Halb-, Zentrumsspur), Strafraum(linie), Strafraum-Teilkreis, Drittellinie, Mittellinie, Mittelkreis. Organisation nennt Maße und Lage dazu („Korridor 12 × 35 m in der Zentrumsspur“, „Linie 4 m vor dem Strafraum“).
- Ein Feld, ein Ziel: Angriff auf ein Großtor mit TW (Wettkampftor). Ab Spielphasenform fast immer 2 Minitore (oder ein Großtor) als KONTERTOR für die Verteidiger nach Ballgewinn – auf Höhe des Starts bzw. hinter den Angreifern, seitlich der Spur, NIE neben dem großen Tor.
- Methodik steckt im Aufbau: Verteidigerlinien (je Linie ein, selten zwei Verteidiger), 6–8 m tiefe Verteidigerzonen oder Taburäume hinter einer Linie, Abseitslinie, Wenn-dann-Zuschaltung (Durchbruch → nächster Verteidiger/Angreifer kommt dazu). Kaum Hütchen, keine Stationen.
- Steigerung des Verteidigers: Linie → Zone (6–8 m) → nachsetzen (z. B. 6–7 m Richtung Tor) → vollaktiv. Steigerung der Zahl: 2v1 → 3v2 → 4v3/5v4 in zwei Ebenen (Nachstarten in die nächste Ebene).
- Spieler: so wenige wie möglich, so viele wie nötig. 2v1-Grundform 4–7 Spieler; Spielphasenform 5v4 bzw. 4–7 Angreifer gegen 2–5 Verteidiger + TW; Spielform 5v5 bis 8v8 plus 1–3 Neutrale beim Ballbesitz. Anspieler/Trainer mit Bällen am Startpunkt.
MASSE
- Verteidigerlinie 11–14 m breit (Halbspurbreite), Abstand zwischen zwei Linien 8–12 m; Korridor 11–14 m breit, 25–35 m lang.
- Verteidigerzone/Taburaum 6–8 m tief; seitlicher Taburaum ca. 6 m breit.
- Linienverteidiger steht 2–3 m vor dem Ballführer (Situationsform) bzw. die Linie liegt 20–25 m vor dem Tor, an der Strafraumlinie oder 4–5 m davor.
- Anspieler 8–15 m vor der ersten Linie. Spielformen: halbes Feld in Strafraumbreite (ca. 40 × 50 m) oder doppelter Strafraum (ca. 40 × 33 m); Fläche je Feldspieler etwa 50–200 m².
TEXT
- Drei Blöcke: „Aufbau und Organisation“ (wo, wie groß, welche Linien/Zonen/Tore, wer steht wo), „Ablauf und Ziele“ (Start, Ziel, Entscheidung, Umschalten nach Ballgewinn), „Variationen“ (2–4 Stellschrauben).
- Je Block 2–5 Stichpunkte, je EIN klarer Satz, Fachsprache, konkrete Zahlen in Metern, keine Füllwörter, kein Coaching-Prosa im Ablauf.
- Ablauf: 1. Satz = Start („Trainer passt auf OFF1 …“), dann das Ziel („Ziel: Linie 1 im 2v1 überwinden und abschließen“), dann was die Spieler entscheiden, zuletzt „Ballgewinn → Konter auf die Minitore“ und Neustart („Trainer bringt sofort den nächsten Ball“, „im Wechsel rechts und links“).
- Linien heißen „Linie 1, Linie 2“ von den Angreifern zum Tor; Spieler einheitlich OFF1, DEF1, N1, TW – genau wie in der Zeichnung.
REGELN & VARIATIONEN (typisch)
- Regeln: Verteidiger nur auf ihrer Linie/Zone; nur ein Angreifer darf in die nächste Ebene nachstarten; mit Abseits(linie); Ballgewinn → Konter auf Minitore; Tor zählt nur nach Durchbruch.
- Variationen: Verteidigerverhalten steigern (Linie → Zone → nachsetzen → vollaktiv), weiterer Angreifer + Verteidiger (3v2 → 4v3), nur flach, Wettbewerb (fünf erfolgreiche Versuche je Seite, auf Zeit), Startposition/Spur wechseln, Abseitslinie verschieben.
COACHING
- Kurze Imperative zur Entscheidung, nicht zur Technik: „Zuerst den direkten Weg zum Tor prüfen“, „Anhänger diagonal hinter dem Ball“, „nach dem Pass sofort in die nächste Ebene nachstarten“, „ballferner Spieler bietet sich gegensätzlich an“.`;

/** Vorbild-Formen (gekürzt aus dem Buch, Lucas Notiz in Klammern). tags: sit = Grundsituationen, el = Spielelement-Stichwörter, st = Stufe. */
export const BEISPIELE = [
  { id: 'pendel', st: 2, sit: ['frontal', 'davor'], el: ['zentrum', 'korridor', 'aufwaermen', 'linie'], titel: '2v1 – Pendel (regelmäßig machen)',
    text: `Aufbau: Korridor 12 × 35 m, drei Verteidigerlinien im Abstand von 8–12 m; je ein DEF auf jeder Linie, zwischen den Linien je ein OFF, an beiden Enden je zwei OFF.
Ablauf: Start auf einer Seite; Ziel: alle drei Linien im 2v1 flüssig überwinden. Nur ein OFF darf über die Linie in die nächste Ebene nachstarten. Linie 1 und 2 mit dem vertikalen Mitspieler, die letzte Linie frontal. Am Ende sofort Rückweg nach demselben Prinzip.
Variationen: Korridor in Halbspur oder diagonal; DEF der mittleren Linie darf nach vorne verteidigen; Teamwettbewerb 3 × 3; mit Toren und TW an beiden Enden.` },
  { id: 'zentrum-3v2', st: 3, sit: ['dahinter', 'davor'], el: ['zentrum', 'zwei ebenen', 'vertikal'], titel: '3v2 in zwei Ebenen (sehr gut machbar)',
    text: `Aufbau: Zentrumsspur von Mittel- bis Grundlinie, zwei Verteidigerlinien (Höhe Strafraum-Teilkreis und Drittellinie), je ein DEF. Zwei OFF im Anstoßkreis, zwei OFF den Linien zugeordnet. Tor mit TW, zwei Minitore neben der Zentrumsspur als Kontertore.
Ablauf: Die zwei OFF im Anstoßkreis spielen ein, zwei Direktpässe, dann vertikal auf einen vorderen OFF; Passgeber startet nach. Wahl: sichern, abdrehen, Dribbling oder 2v1 per Pass. Ballgewinn DEF → sofort Pass auf die Minitore.
Variationen: Erster OFF startet hinter dem DEF; DEF aktiv nach vorne, aber außerhalb eines 6–8 m Taburaums; Form schräg zum Tor.` },
  { id: 'strafraum-2v1-3v2', st: 3, sit: ['seitlich'], el: ['strafraum', 'aussen', 'fluegel', 'eindringen'], titel: 'Vom 2v1 zum 3v2 – Strafraum (gut + einfach)',
    text: `Aufbau: Am seitlichen Strafraumrand ein 6 m breiter Taburaum für die zentralen DEF. Tor mit TW, zwei Minitore auf Höhe Strafraum-Teilkreis. Außen je ein OFF auf Strafraumlinienhöhe, je ein DEF auf der seitlichen Strafraumlinie, im Strafraum 2 DEF + 1 OFF, vor dem Strafraum je ein Anspieler.
Ablauf: Pass auf den Außenspieler → 2v1 mit dem Passgeber gegen den DEF auf der Linie; Ziel: mit Abseits eindringen und das 3v2 bis zum Abschluss ausspielen. Ballgewinn → Konter auf die Minitore; im Wechsel rechts und links.
Variationen: Seitlicher DEF darf nach vorne/in den Taburaum nachsetzen; weiterer Stürmer + DEF → 4v3; nur flach, fünf erfolgreiche Versuche je Seite.` },
  { id: 'phasenform-5v4', st: 3, sit: ['seitlich', 'frontal'], el: ['halbraum', 'aussen', 'zwei ebenen', 'nachstarten'], titel: 'Spielphasenform 5v4 über zwei Linien',
    text: `Aufbau: Tor mit TW, zwei Minitore. Linie 1 (ca. 12 m breit) über der Grenze rechte Halbspur/Außenspur, 8 m dahinter (4 m vor dem Strafraum) eine breitere Linie 2. 5 OFF, 4 DEF.
Ablauf: Anspieler eröffnet auf seinen Nebenspieler; der startet mit einem Mitspieler ins 2v1 gegen DEF1 auf Linie 1. Durch Nachstarten 3v2 gegen zwei DEF auf Linie 2. Danach kommt der zentrale OFF dazu, der zentrale DEF verteidigt das Tor.
Variationen: Anspieler startet zur 5v4 nach; Eröffnung variabel auf einen von drei Mitspielern; DEF dürfen 6–7 m Richtung Strafraum nachsetzen.` },
  { id: 'situationsform', st: 2, sit: ['seitlich', 'frontal'], el: ['aussen', 'fluegel', 'position'], titel: 'Spielsituationsform – Positionstraining Außen',
    text: `Aufbau: Rechter Außenstürmer im vorderen Drittel an der Seitenlinie, offen zum Tor; sein DEF verteidigt eine Linie 2–3 m vor ihm. Zentraler MF unterstützt zum 2v1. Zwei Minitore vor und im Strafraum.
Ablauf: Zuspiel diagonal von schräg hinten; Ziel: Linie am DEF vorbei überwinden, Aktion abhängig von Mit- und Gegenspieler; Abschluss mit Pass ins Minitor.
Variationen: DEF verteidigt im ganzen Raum; DEF attackiert nach vorne bis zum Abschluss; Zuspiele schärfer, andere Länge/Winkel.` },
  { id: 'farbenspiel', st: 2, sit: ['seitlich', 'dahinter', 'davor', 'frontal'], el: ['zentrum', 'aufwaermen', 'signal', 'reaktion'], titel: '2v1 – Farbenspiel (gut machbar)',
    text: `Aufbau: Korridor ca. 22 × 28 m vor dem Strafraum, Verteidigerlinie ca. 25 m vor dem Tor mit DEF zentral, davor ein OFF. Paare (je 1 OFF + 1 DEF) an Hütchen in drei Farben. Trainer mit Bällen vor dem Mittelkreis. Tor mit TW, zwei Kontertore seitlich.
Ablauf: Trainer passt auf den OFF an der Linie und ruft eine Farbe; dieses Paar schaltet sich ein → spontanes 2v1. Ziel: freie Räume Richtung Tor erkennen und abschließen.
Variationen: Erst offensive Farbe, defensive verzögert; Anspiel auf einen OFF bestimmt den mitspielenden DEF.` },
  { id: 'torschuss', st: 3, sit: ['davor', 'frontal'], el: ['tore', 'abschluss', 'strafraum', 'torschuss'], titel: 'Torschuss 2v1 mit Gegnerdruck',
    text: `Aufbau: In den Strafraumecken und mittig auf der Strafraumlinie je eine 12 m breite Verteidigerlinie, innen je ein OFF, dazwischen je ein DEF; 15 m davor Anspieler mit Bällen. Tor mit TW, zwei Minitore auf Anspielerhöhe.
Ablauf: Anspieler passt auf einen OFF, der direkt prallen lässt; mit dem zweiten Zuspiel darf der DEF voll attackieren. OFF schließt im Zweikampf ab oder passt (Abseits) auf den zweiten, max. zwei Kontakte. Beide setzen nach.
Variationen: Abstand und Linienbreite variieren; nur Direktabschluss; wer verfehlt, wird DEF.` },
  { id: 'konter-3v2', st: 3, sit: ['frontal'], el: ['konter', 'umschalten'], titel: '3v2 Konter mit Nachsetzer (gute Einstimmung)',
    text: `Aufbau: Rechteck ca. 9 × 18 m in der Zentrumsspur an der Drittellinie, davor zwei Neutrale; Fläche bis zum Torraum; Tor mit TW.
Ablauf: Vier Spieler spielen im Rechteck ein Fangspiel; auf Signal eröffnet ein Neutraler links oder rechts den Konter – das gerufene Team greift an, der andere Neutrale setzt als DEF nach. Ziel: unvorhersehbares 3v2 schnell lösen.
Variationen: Rechteck verschieben (andere Konterwinkel); 4v2 oder 4v3.` },
  { id: 'seitenverlagerung', st: 3, sit: ['seitlich'], el: ['verlagerung', 'seitenverlagerung', 'korridor'], titel: 'Aus dem 6v5 ins 2v1 in drei Korridoren (super sinnvoll)',
    text: `Aufbau: Hälfte in Strafraumbreite, im mittleren Drittel drei Längskorridore. Tore mit TW auf Grund- und Mittellinie, zwei Minitore in den Halbspuren vor dem Mittelkreis. OFF: außen je zwei, zentral eine Spitze; DEF: drei auf der Linie (je Korridor einer, kein Wechsel) plus ein vorderer DEF, der einmal den Korridor wechseln darf.
Ablauf: TW eröffnet in einen Außenkorridor. OFF erkennen: 2v1 bis in den Strafraum oder füllt der zentrale DEF zum 2v2 auf → Spurwechsel/Verlagerung. Nach Durchbruch rücken vier OFF und drei DEF nach.
Variationen: Nach Auflösen über den Anhänger 3v2 über die andere Seite; zusätzlicher Neutraler vor dem TW.` },
  { id: 'spielform-5v5', st: 4, sit: [], el: ['pressing', 'aufbau', 'eroeffnung', 'spielform'], titel: 'Spielform 5v5 plus ein Neutraler',
    text: `Aufbau: Spielfeldhälfte in Strafraumbreite, drei Querzonen; Tore mit TW auf Grund- und Mittellinie.
Ablauf: 5v5 inkl. TW plus Neutraler beim Ballbesitz; Abseitslinie ist die vordere Drittellinie. Das Defensivteam presst in einem der vorderen Drittel und schaltet nach Ballgewinn aufs Tor um.
Variationen: Fläche verkleinern; acht Pässe im eigenen/mittleren Drittel zählen als Tor; Ballgewinn im vordersten Drittel zählt dreifach.` },
  { id: 'spielform-7v7-halbspur', st: 4, sit: ['seitlich', 'dahinter'], el: ['halbraum', 'halbspur', 'spielform'], titel: 'Spielform 7v7 mit zwei Neutralen (sehr gut)',
    text: `Aufbau: Halbes Feld in Strafraumbreite, zwei Großtore mit TW. Zentrumsspur 4v4; in beiden Halbspuren eine Zone mit 1v1 plus Neutralem beim Ballbesitz.
Ablauf: Freies Spiel mit ständigem Umschalten, Abseits nur im Strafraum. Aus der Gleichzahl im Zentrum in die 2v1-Überzahl der Halbspur wechseln und ausspielen.
Variationen: Je ein OFF und DEF dürfen zusätzlich in die Halbspur (3v2); zusätzlicher defensiver Neutraler im Zentrum.` },
  { id: 'gassen', st: 4, sit: ['seitlich', 'frontal'], el: ['tore', 'spielform', 'ueberzahl'], titel: 'Spielform 5v5 mit drei Neutralen – Gassen (super Regel)',
    text: `Aufbau: Feld ca. 30 m breit im 45°-Winkel zum Tor, drei Hütchengassen je ca. 8 m breit, Ende 10–12 m vor den Toren; an den Stirnseiten Großtore mit TW.
Ablauf: 5v5 plus drei Neutrale beim Ballbesitz, mit Abseits. Kernregel: Wer mit Ball in einer Gasse ist, muss dort Überzahl herstellen und bis zum Abschluss durchspielen – kein Gassenwechsel; geht die Dynamik verloren, nach hinten neu aufbauen.
Variationen: Mit einem oder zwei Neutralen; nur flach.` },
];

const norm = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');

/** Wählt n Vorbild-Formen passend zu Lesart/Stufe/Teil. */
export function waehleBeispiele({ lesart = null, stufe = null, teil = null, text = '' } = {}, n = 2) {
  const sits = new Set(((lesart && lesart.grundsituationen) || []).map((g) => norm(g.sit)));
  const hay = norm([lesart && lesart.kurz, lesart && lesart.element, lesart && lesart.phase, ...((lesart && lesart.raum && lesart.raum.spuren) || []), text].join(' '));
  const punkte = (b) => {
    let p = 0;
    for (const s of b.sit) if (sits.has(s)) p += 2;
    for (const e of b.el) if (hay.includes(e)) p += 2;
    if (stufe && b.st === stufe) p += 3; else if (stufe && Math.abs(b.st - stufe) === 1) p += 1;
    if ((teil === 'warmup' || teil === 'hinfuehrung') && b.el.includes('aufwaermen')) p += 2;
    if (teil === 'main' && b.st >= 3) p += 1;
    return p;
  };
  return BEISPIELE.map((b, i) => ({ b, p: punkte(b), i })).sort((a, b) => b.p - a.p || a.i - b.i).slice(0, n).map((x) => x.b);
}

/** Prompt-Block: Maßstäbe + passende Vorbilder. */
export function benchmarkText(ctx = {}, n = 2) {
  const bs = waehleBeispiele(ctx, n);
  return `${MASSSTAB}${bs.length ? `\nVORBILDER AUS DEM BUCH (Stil, Maße und Aufbau übernehmen, Inhalt NICHT kopieren):\n${bs.map((b) => `== ${b.titel} (Stufe ${b.st})\n${b.text}`).join('\n')}` : ''}`;
}

/** Kurzfassung für Prüf-Prompts. */
export const MASSSTAB_KURZ = 'Großtor mit TW als Ziel; ab Stufe 3 Kontertor(e) für die Verteidiger, nie neben dem großen Tor; Verteidigerlinie 11–14 m breit, Linien 8–12 m auseinander, Zonen/Taburäume 6–8 m tief; Feld an echten Marken (Spur, Strafraum, Drittellinie) mit Maßen; Text in „Aufbau und Organisation“, „Ablauf und Ziele“ (Start → Ziel → Entscheidung → Ballgewinn/Konter → Neustart), „Variationen“; je 2–5 knappe Stichpunkte mit Zahlen; Kennungen OFF1/DEF1 wie in der Zeichnung';

/* ---------- App-Prüfung gegen die Maßstäbe (ohne KI). items in Rastereinheiten, u = Einheiten je Meter. ---------- */
export function benchmarkPruefung(doc, { u = 88 / 68, stufe = null } = {}) {
  const items = doc.diagram?.items || [];
  const st = stufe ?? doc.stufe ?? null;
  const m = (v) => v / u;
  const out = [];
  // 1) Fläche je Feldspieler (Spielfeld-Zone)
  const feld = items.find((i) => i.t === 'zone' && i.art === 'feld');
  const nFeld = items.filter((i) => i.t === 'p' && i.s !== 3 && !i.tw).length;
  if (feld && nFeld) {
    const a = (m(feld.w) * m(feld.h)) / nFeld;
    out.push({ id: 'bench:feld', ok: a >= 40 && a <= 250, text: a < 40 ? `Feld eng: ${Math.round(a)} m² je Spieler (Buch 50–200)` : a > 250 ? `Feld weit: ${Math.round(a)} m² je Spieler (Buch 50–200)` : '' });
  }
  // 2) Verteidigerlinien: Breite 8–16 m, Abstand 6–14 m
  const defs = items.filter((i) => i.t === 'p' && i.c === 'white' && i.s !== 3 && !i.tw);
  const vl = items.filter((i) => i.t === 'line' && i.art === 'vlinie').map((l) => ({ y: m((l.y1 + l.y2) / 2), b: m(Math.hypot(l.x2 - l.x1, l.y2 - l.y1)),
    n: defs.filter((p) => Math.abs(p.y - (l.y1 + l.y2) / 2) <= 1.6 * u && p.x >= Math.min(l.x1, l.x2) - u && p.x <= Math.max(l.x1, l.x2) + u).length }));
  if (vl.length) {
    // je Verteidiger auf der Linie bis ca. 16 m (Buch: 11–14 m für einen, „breitere Linie“ für zwei); Linie über die ganze Feldbreite ist Abseitslinie
    const breitFalsch = vl.filter((l) => l.b < 8 || (l.b > 16 * Math.max(1, l.n) + 2 && l.b < 60));
    const ys = [...new Set(vl.map((l) => Math.round(l.y)))].sort((a, b) => a - b);
    const abst = ys.slice(1).map((y, k) => y - ys[k]).filter((d) => d > 1);
    const abFalsch = abst.filter((d) => d < 5 || d > 16);
    const t = [];
    if (breitFalsch.length) t.push(`Linie ${breitFalsch.map((l) => Math.round(l.b) + ' m').join(', ')} breit (Buch 11–14 m)`);
    if (abFalsch.length) t.push(`Linien ${abFalsch.map((d) => Math.round(d) + ' m').join(', ')} auseinander (Buch 8–12 m)`);
    out.push({ id: 'bench:linie', ok: !t.length, text: t.join('; ') });
  }
  // 3) Zonen/Taburäume: 6–8 m tief (Toleranz 4–10)
  const zs = items.filter((i) => i.t === 'zone' && (i.art === 'vzone' || i.art === 'tabu'));
  if (zs.length) {
    const falsch = zs.map((z) => Math.min(m(z.w), m(z.h))).filter((d) => d < 4 || d > 10);
    out.push({ id: 'bench:zone', ok: !falsch.length, text: falsch.length ? `Zone ${falsch.map((d) => Math.round(d) + ' m').join(', ')} tief (Buch 6–8 m)` : '' });
  }
  // 4) Ziel und Kontertor: Spielrichtung auf ein Tor; ab Stufe 3 Kontertor für die Verteidiger
  const tore = items.filter((i) => ['goal', 'small', 'mini'].includes(i.t));
  const dl = items.filter((i) => i.t === 'line' && i.art === 'dlinie');
  if (st && st >= 2) out.push({ id: 'bench:ziel', ok: tore.length > 0 || dl.length > 0, text: tore.length || dl.length ? '' : 'Kein Ziel (Tor oder Durchbruchlinie) gezeichnet' });
  if (st && st >= 3 && tore.length) {
    const ziel = tore.filter((g) => !(g.r || 0));
    const konter = tore.filter((g) => (g.r || 0) !== 0);
    out.push({ id: 'bench:konter', ok: konter.length > 0 || ziel.length > 1 && ziel.some((g) => g.t === 'mini'), text: konter.length ? '' : 'Kein Kontertor für die Verteidiger (im Buch ab Spielphasenform Standard)' });
  }
  // 5) Wenig Aufbau: Hütchen/Stangen/Dummys zählen (Feldbegrenzung zeichnet die App selbst)
  const mat = items.filter((i) => ['cone', 'pole', 'dummy'].includes(i.t)).length;
  const zonen = items.filter((i) => i.t === 'zone' && i.art !== 'feld').length;
  out.push({ id: 'bench:aufbau', ok: mat <= 8 && zonen <= 3, text: mat > 8 ? `${mat} Hütchen/Stangen – mehr Aufbau als im Buch üblich` : zonen > 3 ? `${zonen} Zonen – mehr Aufbau als im Buch üblich` : '' });
  // 6) Text: Maße und Feldmarken in der Organisation, Variationen vorhanden
  const d = norm(doc.description);
  const org = (d.split('## organisation')[1] || '').split('\n## ')[0];
  const t = [];
  if (org && !/\d+\s*(,\d+)?\s*(×|x)?\s*\d*\s*m\b/.test(org)) t.push('Organisation ohne Maße in Metern');
  if (org && !/(spur|strafraum|drittel|mittellinie|mittelkreis|grundlinie|teilkreis|torraum)/.test(org)) t.push('Organisation ohne Feldmarke (Spur, Strafraum, Drittellinie …)');
  if (!/## variationen/.test(d)) t.push('Variationen fehlen');
  out.push({ id: 'bench:text', ok: !t.length, text: t.join('; ') });
  return out;
}

export const BENCH_NAMEN = { 'bench:feld': 'Benchmark: Feldgröße', 'bench:linie': 'Benchmark: Verteidigerlinien', 'bench:zone': 'Benchmark: Zonentiefe', 'bench:ziel': 'Benchmark: Ziel', 'bench:konter': 'Benchmark: Kontertor', 'bench:aufbau': 'Benchmark: wenig Aufbau', 'bench:text': 'Benchmark: Text' };
