#!/usr/bin/env bash
# Autonomous build loop. Each iteration is a fresh Claude Code session that reads CLAUDE.md and continues
# from the first phase in manifest.json with passes:false. Stops when all phases pass, the budget is spent,
# or the iteration cap is reached.
#
# Usage: ./loop.sh [--max-iterations 40] [--max-budget-usd 300] [--max-turns 200]
# Requires: claude CLI logged in, ANTHROPIC_API_KEY with a spend cap set in the Console.
# Check `claude --help` first: flag names below follow the documented CLI as of mid-2026.
set -euo pipefail
cd "$(dirname "$0")"

MAX_ITER=40; BUDGET=300; TURNS=200
while [[ $# -gt 0 ]]; do case "$1" in
  --max-iterations) MAX_ITER=$2; shift 2;; --max-budget-usd) BUDGET=$2; shift 2;; --max-turns) TURNS=$2; shift 2;; *) shift;; esac; done

PER_ITER_BUDGET=$(awk -v b="$BUDGET" -v n="$MAX_ITER" 'BEGIN{printf "%.2f", b/n*2}')
mkdir -p logs
for i in $(seq 1 "$MAX_ITER"); do
  remaining=$(jq '[.phases[] | select(.passes==false)] | length' manifest.json)
  if [[ "$remaining" -eq 0 ]]; then echo "All phases pass. Done."; exit 0; fi
  phase=$(jq -r '[.phases[] | select(.passes==false)][0].name' manifest.json)
  echo "=== iteration $i · phase: $phase · $(date -Is)" | tee -a logs/loop.log

  claude -p "Continue building BrandBrain. Current phase: $phase. Follow CLAUDE.md. Work until scripts/validate.sh --phase <current> is green, then set passes:true, commit, and continue to the next phase. If blocked, write BLOCKERS.md and move on." \
    --max-turns "$TURNS" --max-budget-usd "$PER_ITER_BUDGET" \
    --output-format text 2>&1 | tee "logs/iter-$i.log" || true

  git add -A && git commit -qm "loop: iteration $i ($phase)" || true

  if [[ -s BLOCKERS.md ]] && [[ "$(jq '[.phases[] | select(.passes==false)] | length' manifest.json)" -eq "$remaining" ]]; then
    echo "No progress and blockers present. Stopping for a human." | tee -a logs/loop.log; cat BLOCKERS.md; exit 3
  fi
done
echo "Iteration cap reached." ; exit 2
