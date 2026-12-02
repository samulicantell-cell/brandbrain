#!/usr/bin/env bash
# Round trip: import+publish into a fresh store → export zip → import into a second fresh store → byte-identical core.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="${1:-brains/halla}"
export PATH="$PWD/bin:$PATH" LLM_PROVIDER=fixture BB_STORAGE=dev
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
BB_DATA_DIR="$T/a" brainctl import "$SRC" --ci --out "$T/import-a" >/dev/null
slug=$(jq -r .name "$T/import-a/meta.json")
BB_DATA_DIR="$T/a" brainctl export "$slug" --to "$T/a.zip" >/dev/null
node scripts/roundtrip-import.ts "$T/a.zip" "$T/b" "$T/import-b" >/dev/null
for f in brand.md tokens.json; do
  if ! cmp -s "$T/import-a/$f" "$T/import-b/$f"; then echo "✗ $f differs after round trip"; diff "$T/import-a/$f" "$T/import-b/$f" | head; exit 1; fi
done
echo "✓ round trip $slug: brand.md and tokens.json byte-identical"
