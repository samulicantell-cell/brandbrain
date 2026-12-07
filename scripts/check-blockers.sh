#!/usr/bin/env bash
# BLOCKERS.md may be empty or contain only items a human must decide: every "## " section needs a "**Needs:**" line
# naming the human decision, and no section may be tagged [agent].
set -uo pipefail
cd "$(dirname "$0")/.."
if [[ ! -s BLOCKERS.md ]] || ! grep -q '^## ' BLOCKERS.md; then echo "✓ BLOCKERS.md has no open items"; exit 0; fi
fail=0
section=""; needs=0
check() { if [[ -n "$section" && $needs -eq 0 ]]; then echo "✗ section without a human decision (**Needs:** line): $section"; fail=1; fi; }
while IFS= read -r line; do
  if [[ "$line" =~ ^##\  ]]; then check; section="${line#\#\# }"; needs=0; [[ "$line" == *"[agent]"* ]] && { echo "✗ agent-owned item in BLOCKERS.md: $section"; fail=1; }
  elif [[ "$line" == *"**Needs:**"* ]]; then needs=1; fi
done < BLOCKERS.md
check
n=$(grep -c '^## ' BLOCKERS.md)
[[ $fail -eq 0 ]] && echo "✓ BLOCKERS.md: $n item(s), each with a human decision"
exit $fail
