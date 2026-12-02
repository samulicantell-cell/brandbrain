# Start here

Open this repo in Claude Code and send one message:

> Read CLAUDE.md and build BrandBrain phase by phase until every phase in manifest.json passes. Do not stop to ask; write blockers to BLOCKERS.md.

If the session ends, send the same message again: it continues from the first phase with `passes: false`.
Check `BLOCKERS.md` and `git log` when you come back. Humans edit only `DECISIONS.md`, `specs/`, `tests/golden/` and `SPEC.md`.
