#!/usr/bin/env bash
# Single source of truth for "done". Exit 0 only when every phase marked passes:true is green.
# Usage: scripts/validate.sh [--phase N]
set -uo pipefail
cd "$(dirname "$0")/.."

PHASE_FILTER=""
if [[ "${1:-}" == "--phase" ]]; then PHASE_FILTER="$2"; fi

command -v jq >/dev/null || { echo "jq required"; exit 1; }
export PATH="$PWD/bin:$PWD/node_modules/.bin:$PATH"
export LLM_PROVIDER="${LLM_PROVIDER:-fixture}"

fail=0
printf "%-4s %-28s %-8s %s\n" "#" "phase" "passes" "result"
jq -c '.phases[]' manifest.json | while read -r phase; do
  id=$(jq -r '.id' <<<"$phase"); name=$(jq -r '.name' <<<"$phase"); passes=$(jq -r '.passes' <<<"$phase")
  if [[ -n "$PHASE_FILTER" && "$PHASE_FILTER" != "$id" ]]; then continue; fi
  if [[ "$passes" != "true" && -z "$PHASE_FILTER" ]]; then printf "%-4s %-28s %-8s %s\n" "$id" "$name" "$passes" "not started"; continue; fi
  result="green"
  while read -r check; do
    [[ -z "$check" ]] && continue
    if ! bash -lc "$check" >"/tmp/validate-$id.log" 2>&1; then result="RED: $check (see /tmp/validate-$id.log)"; echo "FAIL phase $id: $check" >>/tmp/validate-failures; break; fi
  done < <(jq -r '.checks[]' <<<"$phase")
  printf "%-4s %-28s %-8s %s\n" "$id" "$name" "$passes" "$result"
done

if [[ -s /tmp/validate-failures ]]; then cat /tmp/validate-failures; rm -f /tmp/validate-failures; exit 1; fi
rm -f /tmp/validate-failures
exit 0
