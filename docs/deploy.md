# Veröffentlichen (Deploy)

Ziel: Artefakt `0a3e850e-a696-4754-ab57-448d77c4e71a` (https://claude.ai/artifact/2GNTcthnBWEemfsHw4P9xd).
Veröffentlicht wird **nur aus `main`** und **nur die geänderten Dateien** (`publish_files`, `mode: patch`).
Mehrere Threads arbeiten parallel; ein Patch lässt alle anderen Dateien unberührt.

## Checkliste

1. `git checkout main && git pull` – die Änderung ist auf `main` gemergt.
2. Live-Stand prüfen: `list_files` auf das Artefakt aufrufen, Ergebnis als JSON speichern (z. B. `/tmp/live.json`) und
   `scripts/vergleich.sh /tmp/live.json` laufen lassen.
   - Zeigt es Dateien, die live anders sind als im Repo, hat jemand am Repo vorbei veröffentlicht:
     erst diesen Stand ins Repo holen (`read_file` → committen), dann weiter.
3. `scripts/geaendert.sh` nennt die App-Dateien, die sich seit der letzten Veröffentlichung (letzter Commit an `LIVE`) geändert haben.
4. Diese Dateien mit `publish_files` veröffentlichen:
   `slug` = Artefakt, `base_version` = aktuelle Version aus `list_files`, `mode: "patch"`,
   je Datei `as` = Pfad im Repo (z. B. `js/bauen.js`), `path` = absoluter Pfad im Checkout.
   Gelöschte Dateien in `remove` aufführen.
5. Neue Versions-ID als Zeile an `LIVE` anhängen und auf `main` committen + pushen:
   `<version> <datum> <was> | Rückweg <alte-version>`, Commit-Text „Live <version>: <was>“.
   (Tags lassen sich aus den Claude-Sitzungen nicht pushen, darum die Datei.)
6. Im Thread und im Projekt-Memory Version + Rückweg nennen.

## Rückweg

- Commit der alten Version finden: `git log --format='%h %s' -- LIVE`
- Dateien daraus holen und erneut patchen: `git checkout <commit> -- js/datei.js` → Schritt 4–5.
- Danach den Revert auch auf `main` committen, damit Repo und Live gleich bleiben.

## Was nicht ins Artefakt gehört

`README.md`, `CLAUDE.md`, `LIVE`, `docs/`, `scripts/`, `.gitignore` – nur App-Dateien (`index.html`, `css/`, `js/`, `data/`) veröffentlichen.
`scripts/geaendert.sh` filtert das bereits.
