#!/usr/bin/env bash
# Nennt die App-Dateien, die seit der letzten Veröffentlichung geändert wurden.
# Letzte Veröffentlichung = letzter Commit, der die Datei LIVE geändert hat.
# Aufruf: scripts/geaendert.sh [basis-ref]
# Ausgabe: "M pfad" (geändert/neu → publish_files) bzw. "D pfad" (gelöscht → remove)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
basis="${1:-$(git log -1 --format=%H -- LIVE)}"
if [ -z "$basis" ]; then echo "Keine Veröffentlichung in LIVE gefunden" >&2; exit 1; fi
[ "$(git rev-parse --abbrev-ref HEAD)" = "main" ] || echo "Achtung: nicht auf main – veröffentlicht wird nur aus main." >&2
[ -z "$(git status --porcelain)" ] || echo "Achtung: ungespeicherte Änderungen im Arbeitsbaum." >&2
echo "Basis: $basis ($(tail -n1 LIVE | cut -d" " -f1))" >&2
git diff --name-status --no-renames "$basis" HEAD -- index.html css js data \
  | awk '{ s = ($1 == "D") ? "D" : "M"; print s, $2 }'
