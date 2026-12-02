#!/usr/bin/env bash
# Stop hook: the agent may stop only when validate.sh is green for every phase it marked passes:true,
# and either every phase passes or BLOCKERS.md explains why the next phase cannot proceed.
input=$(cat)
# avoid infinite loops: if this stop was already triggered by this hook, let it through
if [[ "$(jq -r '.stop_hook_active // false' <<<"$input")" == "true" ]]; then exit 0; fi

if ! scripts/validate.sh >/tmp/stop-validate.log 2>&1; then
  echo "validate.sh is red. Fix the failing checks before stopping. Log:" >&2
  tail -n 40 /tmp/stop-validate.log >&2
  exit 2
fi

remaining=$(jq '[.phases[] | select(.passes==false)] | length' manifest.json)
if [[ "$remaining" -gt 0 ]]; then
  if [[ -s BLOCKERS.md ]]; then exit 0; fi
  echo "$remaining phase(s) remain and BLOCKERS.md is empty. Continue with the next phase, or write the blocker." >&2
  exit 2
fi
exit 0
