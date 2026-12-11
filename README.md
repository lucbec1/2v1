# 2v1 Werkstatt

Lucas Trainingsapp für Fußball-Trainingsformen rund um die 2v1-Methodik (Peters/Schumacher):
Formen nachzeichnen, selbst bauen, als Peters-Reihe erweitern, in der Bibliothek finden und zu Einheiten zusammenstellen.

Dieses Repo ist die **einzige Quelle für den Code**. Ausgeliefert wird die App weiterhin als Claude-Artefakt:

- Artefakt: https://claude.ai/artifact/2GNTcthnBWEemfsHw4P9xd
- Slug: `0a3e850e-a696-4754-ab57-448d77c4e71a`
- Erster Stand im Repo = Live-Version `1796991869-764e` (11.12.2026)

Warum Artefakt statt GitHub Pages: Die Daten liegen in der Artefakt-Datenbank und die KI-Aufrufe laufen über die Fähigkeit `sample` des Artefakts. Beides kostet nichts. Außerhalb des Artefakts bräuchte die App eine eigene Datenbank und einen API-Schlüssel.

## Aufbau

```
index.html          Einstieg (vom Artefakt doppelt umhüllt gespeichert, App-Stylesheets stehen im body)
css/                tokens.css (Farben, Schrift), components.css, app.css,
                    nachgeladen: pitchdraw.css, wissen.css, selbstbauen.css, szene.css, review.css
data/loesungen.js   Lösungen/Coachingpunkte der 2v1-Methodik
js/app.js           Einstieg der Module, Brücke window.__ws
js/ctx.js, db.js    Zugriff auf die Artefakt-Fähigkeiten (db, sample, assets, downloads)
js/ki.js            KI-Aufrufe über sample (keine Schlüssel, keine Kosten)
js/schema.js        Datenmodell der Form (drills, schema 2) + validateForm
```

Reiter und ihre Module:

| Reiter | Module |
|---|---|
| Bauen | `szene.js` (Szene nachzeichnen), `passpunkte.js`, `bildsetzen.js`, `selbstbauen.js` (Selbst bauen), `bauen.js` + `reihe.js` (Peters-Reihe), `bausteine.js` (Feld-Modell → Zeichnung), `pruefung.js` + `benchmark.js` (Prüfschritt), `vorschlaege.js`, `formspeichern.js`, `stil.js` |
| Bibliothek | `bibliothek.js`, `variieren.js`, `suche.js`, `schnellsuche.js`, `piktos.js`, `formdaten.js` |
| Einheiten | `einheiten.js`, `einheit-logik.js`, `kb-auswahl.js`, `rueckblick.js`, `export.js` |
| Wissen | `wissen.js`, `wissen-daten.js` |
| Überall | `pitchdraw.js` (Zeichnung + Editor), `shell.js`, `tooltip.js`, `sicherung.js`, `konst.js`, `feldschema.js`, `icons.js` |

Datenbank-Sammlungen (liegen NUR im Artefakt, nie im Repo): siehe [docs/datenmodell.md](docs/datenmodell.md).

## Arbeiten und Veröffentlichen

1. Branch von `main` anlegen, dort ändern und committen.
2. Testen (siehe unten), dann per Pull Request oder Merge nach `main`.
3. **Nur aus `main` veröffentlichen.** Ablauf in [docs/deploy.md](docs/deploy.md):
   `scripts/geaendert.sh` nennt die geänderten App-Dateien seit dem letzten Live-Tag, diese mit `publish_files` (`mode: patch`) aufs Artefakt, danach die neue Versions-ID als Tag `live/<version>` setzen.
4. Rückweg: `git checkout live/<alte-version> -- <dateien>` und erneut patchen, oder das Artefakt auf die alte Version zurücksetzen.

## Testen

Kein Build, keine Abhängigkeiten: reine ES-Module. Lokal mit dem Skill `artifact-emulator` (`--caps db`) prüfen; Formen lassen sich im Frame per `window.claude.use('db')` einsetzen. Bekannte Eigenheit des Emulators: Klicks/Ziehen im unteren Fensterbereich kommen nicht an (DOM-`click` per `evaluate` geht), kein App-Fehler.

Regeln für Claude-Sitzungen: [CLAUDE.md](CLAUDE.md).
