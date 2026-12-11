// Daten der Formen: Teile, Methodik, Ziele, Belastung, Spielerzahl. (Aus dem alten Bibliotheks-Modul übernommen, 29.11.2026.)

export const TF_PARTS = [
  { id: 'warmup', label: 'Warm Up', path: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.3-4.8.2 1.8 1 2.8 2 3.3C11 9 11 6 12 3z"/>' },
  { id: 'hinfuehrung', label: 'Hinführung', path: '<path d="M4 12h13"/><path d="M13 7l5 5-5 5"/><path d="M4 7v10"/>' },
  { id: 'main', label: 'Hauptteil', path: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>' },
  { id: 'cooldown', label: 'Cool-down', path: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>' },
];
export const TF_METHODS = [
  { id: '2v1', label: '2v1' },
  { id: 'spielausschnitt', label: 'Spielausschnitt' },
  { id: 'rondo', label: 'Rondo / Beziehungsspiel' },
  { id: 'differentiell', label: 'Differenziell' },
];
export const TF_GOALS = [
  { id: 'problem', grp: 'a', label: 'Problem nachstellen', tip: 'Situation aus dem eigenen letzten Spiel wieder herstellen', path: '<path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v4h4"/>' },
  { id: 'gegner', grp: 'a', label: 'Gegnerbezogen', tip: 'Erwarteten Vorteil gegen den nächsten Gegner herstellen', path: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>' },
  { id: 'entscheidungen', grp: 'a', label: 'Entscheidungen', tip: 'Viele Entscheidungen unter echtem Gegnerdruck', path: '<path d="M13 3L5 13h6l-1 8 8-10h-6z"/>' },
  { id: 'verbindungen', grp: 'a', label: 'Verbindungen', tip: 'Dynamik vorbereiten: kurze Pässe, Ballkontrolle, Mitspieler nach Stärken anspielen', path: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="12" r="2.5"/><path d="M8.5 12h7"/>' },
  { id: 'intentionen', grp: 'a', label: 'Intentionen teilen', tip: 'Dynamik vorbereiten und ausspielen: zielgerichtet, progressiv', path: '<circle cx="5" cy="17" r="2"/><circle cx="11" cy="8" r="2"/><path d="M6.3 15.3l3.4-5.4"/><path d="M14 8h6M17 5l3 3-3 3"/>' },
  { id: 'kontakte-qual', grp: 'b', label: 'Kontakte qualitativ', tip: 'Ballaktionen mit Entscheidung und Druck', path: '<path d="M12 3l7 9-7 9-7-9z"/>' },
  { id: 'kontakte-quant', grp: 'b', label: 'Kontakte quantitativ', tip: 'Möglichst viele Ballaktionen pro Spieler', path: '<circle cx="6" cy="8" r="1.6"/><circle cx="12" cy="8" r="1.6"/><circle cx="18" cy="8" r="1.6"/><circle cx="6" cy="16" r="1.6"/><circle cx="12" cy="16" r="1.6"/><circle cx="18" cy="16" r="1.6"/>' },
  { id: 'kognitiv', grp: 'b', label: 'Kognitive Reize', tip: 'Wahrnehmung und Anpassung durch Variation', path: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>' },
  { id: 'regeneration', grp: 'c', label: 'Regeneration', tip: 'Erholung mit Ball (MD+1)', path: '<path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14z"/><path d="M5 19l8-8"/>' },
  { id: 'teambuilding', grp: 'c', label: 'Teambuilding', tip: 'Kultur, Zusammenhalt, Spaß miteinander', path: '<circle cx="12" cy="6" r="2"/><circle cx="6" cy="16" r="2"/><circle cx="18" cy="16" r="2"/><path d="M12 9v3M8 15l3-2M16 15l-3-2"/>' },
  { id: 'primen', grp: 'c', label: 'Primen', tip: 'Spannung und Schärfe vor dem Spiel (MD-1)', path: '<path d="M12 3l8 16H4z"/><path d="M12 10v4"/>' },
  { id: 'fitness', grp: 'c', label: 'Fußballfitness', tip: 'Belastung über Fußballaktionen (MD-4/-3)', path: '<path d="M3 12h4l2-5 4 10 2-5h6"/>' },
  { id: 'cooldown', grp: 'c', label: 'Cool-down', tip: 'Runterkommen ohne Gegnerdruck – immer differenziell', path: '<path d="M19 14.5A8 8 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z"/>' },
];
export const TF_LOADS = [
  { id: 'gering', label: 'gering', tip: 'Gering: Regeneration, Cool-down, Teambuilding.\nWenig Gegnerdruck, viel Pause, kleine Räume ohne Sprints (MD+1, MD+2).', goals: ['regeneration', 'cooldown', 'teambuilding'] },
  { id: 'mittel', label: 'mittel', tip: 'Mittel: Primen, Verbindungen, kognitive Reize, viele Kontakte.\nKurze scharfe Reize mit voller Erholung, wenig Volumen (MD-1, Warm-up, Hinführung).', goals: ['primen', 'verbindungen', 'kognitiv', 'kontakte-quant'] },
  { id: 'hoch', label: 'hoch', tip: 'Hoch: Fußballfitness, Entscheidungen unter Druck, spielnahe Hauptteile.\nWettkampftempo, große Räume oder hohe Dichte (MD-4 bis MD-2).', goals: ['fitness', 'entscheidungen', 'kontakte-qual', 'intentionen', 'problem', 'gegner'] },
];
/** { id, guess } – gespeichert (load) oder aus Teil/Ziel abgeleitet. */
export function loadOf(d) {
  if (TF_LOADS.some((l) => l.id === d?.load)) return { id: d.load, guess: false };
  if (d?.part === 'cooldown') return { id: 'gering', guess: true };
  const g = (d?.goals || [])[0];
  const l = TF_LOADS.find((x) => x.goals.includes(g));
  return l ? { id: l.id, guess: true } : null;
}

/** Erprobt = kein Entwurf und (Freigabe, Markierung oder mindestens ein 👍 im Rückblick). */
export const triedOf = (d) => !d?.draft && !!(d?.tried || d?.releasedAt || (d?.feedback || []).some((f) => f.vote === 'up'));

export const TF_PLAYERS = [
  { id: 'le10', label: '≤ 10' },
  { id: 'le15', label: '≤ 15' },
  { id: 'le20', label: '≤ 20' },
  { id: 'gt20', label: '20+' },
];
