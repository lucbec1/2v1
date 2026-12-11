# Veröffentlichen (Deploy)

Ziel: Artefakt `0a3e850e-a696-4754-ab57-448d77c4e71a` (https://claude.ai/artifact/2GNTcthnBWEemfsHw4P9xd).
Veröffentlicht wird **nur aus `main`** und **nur die geänderten Dateien** (`publish_files`, `mode: patch`).
Mehrere Threads arbeiten parallel; ein Patch lässt alle anderen Dateien unberührt.

## Checkliste

1. `git checkout main && git pull` – die Änderung ist auf `main` gemergt.
2. Live-Stand prüfen: `list_files` auf das Artefakt aufrufen, Ergebnis als JSON speichern (z. B. `/tmp/live.json`) und
   `scripts/vergleich.sh /tmp/live.json` laufen lassen.
   - Zeigt es Dateien, die live anders sind als im letzten Live-Tag, hat jemand am Repo vorbei veröffentlicht:
     erst diesen Stand ins Repo holen (`read_file` → committen), dann weiter.
3. `scripts/geaendert.sh` nennt die App-Dateien, die sich seit dem letzten Tag `live/*` geändert haben.
4. Diese Dateien mit `publish_files` veröffentlichen:
   `slug` = Artefakt, `base_version` = aktuelle Version aus `list_files`, `mode: "patch"`,
   je Datei `as` = Pfad im Repo (z. B. `js/bauen.js`), `path` = absoluter Pfad im Checkout.
   Gelöschte Dateien in `remove` aufführen.
5. Neue Versions-ID aus der Antwort als Tag setzen und pushen:
   `git tag -a live/<version> -m "<was> (Rückweg <alte-version>)" && git push origin live/<version>`
6. Im Thread und im Projekt-Memory Version + Rückweg nennen.

## Rückweg

- Schnell: Dateien aus dem alten Tag holen und erneut patchen:
  `git checkout live/<alte-version> -- js/datei.js` → Schritt 4–5.
- Danach den Revert auch auf `main` committen, damit Repo und Live gleich bleiben.

## Was nicht ins Artefakt gehört

`README.md`, `CLAUDE.md`, `docs/`, `scripts/`, `.gitignore` – nur App-Dateien (`index.html`, `css/`, `js/`, `data/`) veröffentlichen.
`scripts/geaendert.sh` filtert das bereits.
