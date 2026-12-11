// Feste Inhalte der Werkstatt (Peters-Reihe, Teile, Belastung, Methodik …). Eine Quelle für Bauen und Bibliothek.
import { TF_PARTS, TF_METHODS, TF_PLAYERS } from './formdaten.js';

export const STAGES = [
  { n: 1, name: 'Spielaktionsform', short: 'Aktion', idea: 'Ohne Gegnerstörung, Positionstechnik im typischen Raum. Ziel: Bewegungsfluss.' },
  { n: 2, name: 'Spielsituationsform', short: 'Situation', idea: 'Mehrere Aktionen in Folge mit Mit- und Gegenspieler. Ziel: Entscheidungsverhalten.' },
  { n: 3, name: 'Spielphasenform', short: 'Phase', idea: 'Ein Spielelement verdichtet, Entscheidungen in hoher Wiederholung im Wettkampftempo.' },
  { n: 4, name: 'Spielform', short: 'Spiel', idea: 'Spiel mit Regeln, die das Thema immer wieder provozieren.' },
];
export const DEF = [
  { n: 1, name: 'Linie', idea: 'nur auf einer Linie' },
  { n: 2, name: 'Zone', idea: 'in 6–8 m tiefem Raum' },
  { n: 3, name: 'Nachsetzen', idea: 'darf nachsetzen' },
  { n: 4, name: 'Vollaktiv', idea: 'im ganzen Raum' },
];
/** Welche drei Stufen der Peters-Reihe zu welchem Teil der Einheit angeboten werden. */
export const STUFEN_JE_TEIL = { warmup: [1, 2, 3], hinfuehrung: [1, 2, 3], main: [2, 3, 4], cooldown: [1, 2, 3] };

export const TEILE = [
  { id: 'warmup', name: 'Warm-up', tip: 'Aufwärmen mit 2v1-Kern, Belastung passend wählen' },
  { id: 'hinfuehrung', name: 'Hinführung', tip: 'Führt zum Thema des Hauptteils hin' },
  { id: 'main', name: 'Hauptteil', tip: 'Spielnah, Wettkampftempo' },
  { id: 'cooldown', name: 'Abschluss', tip: 'Runterkommen ohne Gegnerdruck, immer differenziell' },
];
export const LOADS = [
  { id: 'gering', name: 'gering', tip: 'Gering: Regeneration, Cool-down, Teambuilding. Wenig Druck, viel Pause.' },
  { id: 'mittel', name: 'mittel', tip: 'Mittel: Primen, Verbindungen, kognitive Reize. Kurze scharfe Reize, volle Erholung.' },
  { id: 'hoch', name: 'hoch', tip: 'Hoch: Fußballfitness, Entscheidungen unter Druck. Wettkampftempo, große Räume.' },
];
export const LOAD_OF_GOAL = { regeneration: 'gering', cooldown: 'gering', teambuilding: 'gering', primen: 'mittel', verbindungen: 'mittel', kognitiv: 'mittel', 'kontakte-quant': 'mittel', fitness: 'hoch', entscheidungen: 'hoch', 'kontakte-qual': 'hoch', intentionen: 'hoch', problem: 'hoch', gegner: 'hoch' };
export const GOALS = [['problem', 'Problem nachstellen'], ['gegner', 'Gegnerbezogen'], ['entscheidungen', 'Entscheidungen'], ['verbindungen', 'Verbindungen'], ['intentionen', 'Intentionen teilen'], ['kontakte-qual', 'Kontakte qualitativ'], ['kontakte-quant', 'Kontakte quantitativ'], ['kognitiv', 'Kognitive Reize'], ['regeneration', 'Regeneration'], ['teambuilding', 'Teambuilding'], ['primen', 'Primen'], ['fitness', 'Fußballfitness'], ['cooldown', 'Cool-down']];
export const ELEM = ['Spiel gegen Pressing', 'Spiel durch das Zentrum', 'Spiel in der Halbspur', 'Spiel über außen', 'Seitenverlagerung', 'Strafraumverhalten', 'Tore erzielen', 'Konter'];
export const PHASEN = ['Ballbesitz', 'Gegen den Ball', 'Umschalten nach Ballgewinn', 'Umschalten nach Ballverlust', 'Standard'];
export const TASKS = ['aufbauen', 'tore-erzielen', 'aufbau-stoeren', 'tore-verhindern'];
export const FOCUS_OF_STUFE = { 1: 'ausfuehren', 2: 'entscheiden', 3: 'entscheiden', 4: 'kommunizieren' };
export const METH = TF_METHODS.map((m) => ({ id: m.id, name: m.id === 'rondo' ? 'Rondo' : m.label }));
export const SIT_NAMEN = { seitlich: 'Seitlich', davor: 'Davor', dahinter: 'Dahinter', frontal: 'Frontal' };
export { TF_PARTS, TF_PLAYERS };

export const bandOf = (n) => (n <= 10 ? 'le10' : n <= 15 ? 'le15' : n <= 20 ? 'le20' : 'gt20');
/** Raum → altes Höhen-Feld, damit Altfilter und Skills weiterlaufen. */
export function heightOf(drittel) {
  const d = drittel || [];
  if (d.length >= 2) return 'feld';
  return { aufbau: 'aufbau', uebergang: 'uebergang', tor: 'letztes-drittel' }[d[0]] || null;
}
export const partName = (id) => (TEILE.find((t) => t.id === id) || {}).name || '';
