#!/usr/bin/env bash
# Nennt die App-Dateien, die seit dem letzten Live-Tag (live/*) geändert wurden.
# Aufruf: scripts/geaendert.sh [basis-ref]   (Standard: neuester Tag live/*)
# Ausgabe: "M pfad" (geändert/neu → publish_files) bzw. "D pfad" (gelöscht → remove)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
basis="${1:-$(git tag -l 'live/*' --sort=-creatordate | head -n1)}"
if [ -z "$basis" ]; then echo "Kein Tag live/* gefunden" >&2; exit 1; fi
[ "$(git rev-parse --abbrev-ref HEAD)" = "main" ] || echo "Achtung: nicht auf main – veröffentlicht wird nur aus main." >&2
[ -z "$(git status --porcelain)" ] || echo "Achtung: ungespeicherte Änderungen im Arbeitsbaum." >&2
echo "Basis: $basis" >&2
git diff --name-status --no-renames "$basis" HEAD -- index.html css js data \
  | awk '{ s = ($1 == "D") ? "D" : "M"; print s, $2 }'
