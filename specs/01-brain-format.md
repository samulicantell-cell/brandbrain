# 01 · Brain format and store

## Folder (one per brand)
```
brand/
  brand.md             core: who, for whom, promise, voice on one page, 10–20 hard rules
  tokens.json          DTCG 2025.10: color (by role), typography, spacing, radius, motion
  voice/fi.md sv.md en.md   3–5 "we say / never say" examples per channel and language
  voice/terms.json     glossary, banned words, spellings
  facts/offers.md      products, services, public prices
  facts/claims.json    [{claim, source_url, retrieved_at, confidence}]
  facts/names.json     canonical names and Finnish inflections
  assets/              logos (SVG preferred), fonts or substitutes, images
  templates/           brand-specific template variants
  examples/approved/ rejected/   work + reason
  learnings/           one file per observation, append only
  meta.json            sources, confidence per field, status, version
  CHANGELOG.md
  SKILL.md AGENTS.md   generated, never hand-edited
```

## Rules
- JSON Schemas for `tokens.json`, `claims.json`, `names.json`, `meta.json`, `templates/*/template.json` in `packages/engine/schemas/`. Validation runs on every write.
- `brand.md` ≤ 200 lines, hard rules 10–20. Validator fails otherwise.
- Confidence per field: `confirmed | high | medium | low`. `low` fields never render in the brand book body; they go to "Open points".
- States: `draft`, `published`. Publishing creates an immutable version (zip in object storage + row in `brain_versions`). MCP and Studio read only published versions. Rollback = re-publish an older version.
- Learning: a correction is written to `learnings/` as a candidate. It becomes a rule (edit to `brand.md` or `terms.json`) only when the same observation occurs a second time AND the regression suite still passes. Never rewrite `brand.md` wholesale; apply line edits and log them in `CHANGELOG.md`.
- Import: `brainctl import <folder>` accepts a hand-written brain (Markdown + optional tokens). It proposes which values move to `tokens.json` and `voice/`, writes `meta.json` with `confidence: confirmed` for everything the human wrote, and generates `SKILL.md` and `AGENTS.md`.
- `SKILL.md` generation follows the Agent Skills format (frontmatter name/description, progressive disclosure: core inline, modules referenced by path).

## Acceptance
- `brainctl import brains/halla` and `brainctl import brains/kulps` succeed; both publish as v1.
- Schema tests: 20 fixtures (valid + invalid) pass.
- Round trip: publish → export zip → import into a fresh store → byte-identical core.
- `SKILL.md` for halla passes the skill lint (`scripts/lint-skill.ts`).
