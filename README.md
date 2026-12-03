# BrandBrain build kit

Unpack into an empty git repository. Then:

```bash
chmod +x loop.sh scripts/*.sh .claude/hooks/*.sh
git init && git add -A && git commit -m "build kit"
# brains/kulps/brand.md is the real hand-written pilot brain (import test)
export ANTHROPIC_API_KEY=...        # set a spend cap in the Console first (BB_LLM_API_KEY works as a fallback name)
claude --help | grep -E "max-turns|max-budget" # confirm flag names, adjust loop.sh if they differ
claude                              # first run interactively: ask it to read CLAUDE.md and do phase 0
./loop.sh --max-iterations 40 --max-budget-usd 300   # then let it run
```

Watch the first commit before leaving it overnight. `logs/` has one file per iteration; `BLOCKERS.md` is where the agent asks for a human.

Files a human owns: `SPEC.md`, `specs/`, `manifest.json` thresholds, `tests/golden/`, `DECISIONS.md`, `THIRD_PARTY.md` (agent appends, human approves).
Files the agent owns: everything else.

Group B of the golden set (sites without public guidelines) is still empty in `tests/golden/golden-set.md`; add 15–20 URLs before phase 4.
