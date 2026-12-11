# CLAUDE.md – Regeln für die 2v1 Werkstatt

Sprache: Deutsch. Nutzer: Luca (Trainer). App = Claude-Artefakt `0a3e850e-a696-4754-ab57-448d77c4e71a`, Code-Quelle = dieses Repo.

## Arbeitsweise

- **Immer im Repo arbeiten.** Keine Kopien in Projektordnern als Arbeitsstand; Code-Änderungen gehören auf einen Branch und dann nach `main`.
- **Nur aus `main` veröffentlichen**, nur geänderte Dateien, `publish_files` mit `mode: patch`. Ablauf: [docs/deploy.md](docs/deploy.md). Nach jedem Deploy die Versions-ID als Zeile in `LIVE` committen (Tags lassen sich nicht pushen).
- Vor dem Deploy Live-Stand mit `scripts/vergleich.sh` prüfen; weicht Live vom letzten Tag ab, erst ins Repo holen.
- Mehrere Threads arbeiten parallel: eigener Branch je Thread, vor dem Merge `main` frisch holen, Konflikte im Repo lösen – nicht durch Überschreiben auf dem Artefakt.
- Luca hat stehend erlaubt: selbstständig fortsetzen, ohne Freigaben sofort veröffentlichen, nicht auf manuelle Tests warten. Wo möglich parallelisieren; sonst Review-Schleifen (Nutzbarkeit, Funktion, Design) einbauen.
- **Keine Kosten.** Keine externen APIs, keine Schlüssel, keine bezahlten Dienste. KI nur über `sample` des Artefakts (`js/ki.js`), Daten nur über die Artefakt-DB.
- **DB-Daten nie ins Repo** (keine Formen, Sicherungen, Exporte). Schema: [docs/datenmodell.md](docs/datenmodell.md).
- **PC zuerst.** Die App wird hauptsächlich am PC genutzt; Mobile ist nachrangig.
- Kein Build-Schritt, reine ES-Module. Bestehende Exporte, die andere Module importieren, nicht entfernen (z. B. `mdHtml` in `bauen.js` wird von `variieren.js` genutzt).

## Fachliche Leitplanken

- **Leitziel:** mit möglichst wenig Aufbau möglichst spielnahe Formen.
- **Lucas Stil:** Spieler schnell in Entscheidungen, wenig stumpfe Wiederholung. Warm-up intensitätsreduziert, Entscheidungen durch teilaktive/Störspieler. Hauptteil: kleine Überzahl (2v1) und Spielausschnitt in realistischem Zahlenverhältnis („das Spiel spielen“). Stufe 1 nie ohne Entscheidung (teilaktiver Gegner).
- **Benchmark:** Lucas Buchformen. Maßstäbe in [docs/Massstaebe.md](docs/Massstaebe.md) (V-Linie 11–14 m je DEF, Linien 8–12 m auseinander, Zone 6–8 m tief, Großtor + TW als Ziel, ab Spielphasenform Kontertore, 50–200 m² je Feldspieler; Text Aufbau / Ablauf / Variationen). Umgesetzt in `js/benchmark.js`.
- Stilprofil: Leitsätze in DB `stil/profil`, nur Richtung, ✗ = Hinweis. Beim nächsten Update die Sammlung `verworfen` einlesen.

## Zeichnungen

- **Immer alle 5 Spuren zeigen**, kein seitlicher Zoom (nur oben/unten). Mini-Feld zeigt die Lage.
- Methodische Elemente vor Ablauf: Verteidigerlinien/-zonen, Mini-/Großtore wichtiger als Pass-/Aktionsfolgen. Realistische Abstände.
- V-Linie/V-Zone blau `#2F5FC4`, Durchbruchlinie orange `#C0601F` gestrichelt (`METHOD_COLORS` in `pitchdraw.js`). Je DEF eigene V-Linie (`fuer`), Linien nur mit Zweck, Minitor nie neben Großtor, Kontertore unten.
- Spieler tragen `lab` (OFF1/DEF1 → Nummer); was der Text nennt, muss in der Zeichnung erkennbar sein (`zeichnungPasst` in `bausteine.js` = Pflichtpunkt in `pruefung.js`).
- TW in Ocker, ein Ball zeigt den Start, Anspieler bleiben N, kein Trainer-Symbol.

## Bauen

- Modi: „Szene nachzeichnen“ | „Selbst bauen“. „Mit KI bauen“ ist raus; die KI baut **nicht** aus Screenshots. Screenshots gehen immer in „Szene nachzeichnen“; die App liest die Zeichnung, nicht das Bild. Bilder nie an die KI schicken.
- Peters-Reihe: Lesart → Grundidee → Stufen (Rollen statt Koordinaten) → Zeichnen (Feld-Modell, `bausteine.js`) → Prüfen (App-Checks + eine KI-Prüfung, einmal nachbessern, Rest → Nacharbeit).

## Technische Fallstricke

- `index.html` ist vom Artefakt doppelt umhüllt; die App-Stylesheets stehen im `body`. Per JS in den `head` gehängtes CSS liegt VOR `app.css` und verliert bei gleicher Spezifität → neue CSS-Dateien ans Ende von `body` hängen (so machen es `pitchdraw.css`, `szene.css`, `review.css`).
- `app.css` stylt generisch `nav` → in Reitern kein `<nav>` verwenden. Hauptnavigation ist `#nav`.
- `fetch` auf `data:`-URLs ist im Artefakt gesperrt (CSP) → `dataBlob()` in `szene.js` (atob) benutzen.
- Bilder im Artefakt: `assetUrl(id)` → `/_blob/<id>`.
- Emulator (`artifact-emulator --caps db`): Klicks/Ziehen im unteren Fensterbereich kommen nicht an → DOM-`click` per `evaluate`; Daten per `window.claude.use('db')` im Frame bzw. `localStorage` einsetzen.

## Außerhalb des Repos

- Konzept, Backlog, Entscheidungen, Sprint-Log liegen in Lucas Ordner `Trainingsapp` (Mac). Backlog-Anpassungen ohne Rückfrage.
- Der Account-Skill „tag“ legt Formen an und muss Datenmodell-Änderungen kennen (offen: Feld-Modell, Benchmark/Variationen). Änderungen nur per Skill-Vorschlag.

## Abnahme (Luca, 11.12.)

- **Nichts von der KI gilt als fertig, bevor Luca es abgenommen hat.** Jede automatisch erzeugte Form (Bauen, Szene, Variieren, Tag-Skill) wird mit `abnahme.stand: 'offen'` gespeichert (`saveForms` setzt das, `js/abnahme.js`). Freigabe nur durch Luca in der Bibliothek.
- Zeichnung nicht sicher aus der Quelle ableitbar oder Prüfung „Zeichnung passt“ nicht bestanden → `abnahme.zeichnung: 'offen'`, nichts erfinden. Im Zweifel keine Form anlegen, sondern Luca fragen.
