#!/usr/bin/env bash
# Vergleicht den Live-Stand des Artefakts mit einem Git-Stand.
# 1. list_files auf das Artefakt aufrufen, die JSON-Antwort in eine Datei speichern.
# 2. scripts/vergleich.sh /tmp/live.json [ref]   (ref Standard: HEAD)
# Ausgabe: Dateien, die live anders sind, fehlen oder nur live existieren. Leer = gleich.
set -euo pipefail
live="${1:?Pfad zur list_files-JSON fehlt}"
ref="${2:-HEAD}"
cd "$(git rev-parse --show-toplevel)"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
python3 -I - "$live" > "$tmp/live" <<'PY'
import json, sys
d = json.load(open(sys.argv[1]))
for f in d.get("files", []):
    print(f["path"], f.get("sha256", "-"))
PY
git ls-tree -r --name-only "$ref" -- index.html css js data | while read -r p; do
  printf '%s %s\n' "$p" "$(git show "$ref:$p" | sha256sum | cut -d' ' -f1)"
done > "$tmp/repo"
python3 -I - "$tmp/live" "$tmp/repo" <<'PY'
import sys
rd = lambda p: dict(l.split() for l in open(p) if l.strip())
live, repo = rd(sys.argv[1]), rd(sys.argv[2])
ok = True
for p in sorted(set(live) | set(repo)):
    if p not in repo: print("nur live:  ", p); ok = False
    elif p not in live: print("nur repo:  ", p); ok = False
    elif live[p] != repo[p]: print("anders:    ", p); ok = False
print("Live und Repo sind gleich." if ok else "Unterschiede gefunden.", file=sys.stderr)
sys.exit(0 if ok else 1)
PY
