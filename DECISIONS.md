# Decisions (human-owned)

The agent reads this file; only a human edits it. Defaults from `SPEC.md` apply until changed here.

| Decision | Value | Date |
|---|---|---|
| Product name | BrandBrain (working name) | 2026-12-02 |
| Accent colour | #5646DF | 2026-12-02 |
| UI language | English; brains FI/SV/EN | 2026-12-02 |
| Model route | Anthropic API direct; `LLM_PROVIDER=bedrock-eu` available | 2026-12-02 |
| Studio price | shown as [PRICE]; no payments in v1 | 2026-12-02 |
| Free limits | 1 brain per email, 3 samples, 10 Studio generations | 2026-12-02 |
| Template import (PPTX/DOCX/Figma → locked template) | v1.1 | 2026-12-02 |
| Friends service tooling | not in v1; data model only | 2026-12-02 |
| Checker fault suite | `packages/engine/test/fixtures/faults/` (agent-drafted) is canonical; move to `tests/checker/faults/` when convenient | 2026-12-03 |
| axe-core (MPL-2.0) | accepted as a dev dependency | 2026-12-03 |
| Bundled fonts (OFL) | accepted | 2026-12-03 |
| Golden-set truth.json | drafted by the agent from the public guideline PDFs (`scripts/draft-truth.ts` → `packages/engine/test/fixtures/golden-truth/`); a human verifies and moves to `tests/golden/sites/<domain>/truth.json` | 2026-12-03 |
