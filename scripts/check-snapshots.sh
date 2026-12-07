#!/usr/bin/env bash
# Passes when at least N golden-site snapshots exist (each with index.html and manifest.json).
set -uo pipefail
cd "$(dirname "$0")/.."
N="${1:-25}"
count=0
for d in tests/golden/sites/*/; do
  [[ -f "$d/index.html" && -f "$d/manifest.json" ]] && count=$((count+1))
done
echo "golden snapshots: $count (need $N)"
[[ "$count" -ge "$N" ]]
