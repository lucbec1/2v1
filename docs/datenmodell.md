# Datenmodell (Artefakt-Datenbank)

Die Daten liegen ausschließlich in der Datenbank des Artefakts. Sie gehören **nicht** ins Repo (keine Exporte, keine Sicherungen committen). Die Sicherung macht Luca über den Knopf „Sicherung“ in der App bzw. den Monat-Skill.

Struktur der Form: `js/schema.js` (Schema 2, `validateForm`). Hier nur die Übersicht.

| Sammlung | Inhalt |
|---|---|
| `drills` | Trainingsformen (Schema 2) |
| `rules` | Regelbaukasten (mit `fav`) |
| `reihen` | Peters-Reihen (Feld `idee`) |
| `einheiten` | geplante Einheiten |
| `knowledge` | Werkstatt-Wissen |
| `stil` | Dokument `profil`: Stilprofil (Leitsätze `{id, satz, pruefen}`), gespiegelt aus der Notiz Stilprofil.md |
| `verworfen` | Gründe beim Verwerfen `{grund, was, titel, stufe, teil, idee, at}` → ins nächste Stilprofil-Update |

## Wichtige Felder an `drills`

- `title`, `schema: 2`, `status` (`entwurf` · `erprobt` · `nacharbeit`), `part` (`warmup` · `hinfuehrung` · `main` · `cooldown`), `load`, `bezug2v1`, `stufe` 1–4, `def` 1–4
- `raum {bezug, drittel, spuren}`, `grundsituationen [{sit, ebenen}]`
- `coaching [{id, gewaehlt, warum}]` – 2–3 gewählte Lösungen aus `data/loesungen.js`
- `diagram` – Zeichnung (Items in Metern; Feld-Modell mit `zone.art` feld|vzone|anspiel|tabu, `line.art` vlinie|dlinie, Linien mit `fuer`, Spieler mit `lab`, Item `{t:'ball'}`, Ablaufnummer `k`)
- `abnahme {stand, durch, zeichnung, at, freigegebenAm}` – Abnahme durch Luca (11.12., `js/abnahme.js`): `stand` `offen`|`ok`; `durch` `ki-bauen`|`ki-szene`|`ki-variieren`|`tag`|`alt`; `zeichnung` `ki` (ungeprüft) | `offen` (nicht sicher ableitbar/falsch → Luca zeichnet) | `luca` | null. Alles, was nicht `herkunft:'selbst'` ist, wird mit `stand:'offen'` angelegt; ohne Feld gilt: selbst = ok, sonst offen (Altbestand). Die Bibliothek filtert danach (Abnahme: zu prüfen / Zeichnung offen / abgenommen).
- `fav`, `herkunft:'selbst'`, `vorlage {id,title}`, `ausgangsform {id,title,art,vorher,nachher}` (Variieren)
- `grundidee {satz, aenderung}`, `pruefung {punkte, nachgebessert}`, `stilCheck`
- `szene {bild, text, lesart}` / `szene.shots`
- `diagram_alt` bzw. `diagram_alt_datei` – Rückweg der W41-Umstellung
