#!/usr/bin/env bash
# PreToolUse hook: refuse edits to read-only files. Exit 2 = block the tool call and tell the agent why.
input=$(cat)
path=$(jq -r '.tool_input.file_path // .tool_input.path // empty' <<<"$input")
[[ -z "$path" ]] && exit 0
rel=${path#"$PWD/"}
case "$rel" in
  SPEC.md|specs/*|tests/golden/*|tests/checker/faults/*|.claude/*|CLAUDE.md)
    echo "BLOCKED: $rel is read-only for the agent. Write the problem to BLOCKERS.md instead." >&2; exit 2;;
  manifest.json)
    # allow only passes flips: compare everything except passes
    new=$(jq -r '.tool_input.new_string // .tool_input.content // empty' <<<"$input")
    if grep -Eq '"thresholds"|"checks"|"spec"' <<<"$new"; then
      echo "BLOCKED: only the passes field may change in manifest.json." >&2; exit 2; fi;;
esac
exit 0
