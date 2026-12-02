# 02 · Templates, renderer, checker

## Templates (6 in v1)
| Template | Formats | Slots | Export |
|---|---|---|---|
| social-post | 1:1, 4:5, 9:16 | keyword, headline, image, cta | PNG |
| linkedin-carousel | 4:5, 5–8 pages | cover, claim pages, closing | PDF |
| quote-card | 1:1, 4:5 | quote or number, source, logo | PNG |
| ad-set | 1:1, 4:5, 9:16, 1.91:1 | headline, support, cta, image | PNG |
| event-card | 1:1, 4:5, 9:16 | type, name, time, place, logos | PNG |
| one-pager | A4 | title, lead, three benefits, contact | PDF |

A template is a folder: `template.json` (slot schema: type, max chars, max lines, required), `layout.html` + `layout.css` (uses only token variables `--bb-*`), `variants/`, `fixtures/` (FI/SV/EN, long compound words, empty optionals, long names). Brand-specific variants live in the brain's `templates/`, never in the engine.

## Renderer
- Playwright `chromium-headless-shell`, pinned fonts in the worker image, `lang` attribute set per output so hyphenation works. Deterministic: same input + same brain version → identical PNG (pixel diff 0).
- PNG exact pixel size per format; PDF with embedded fonts.

## Checker (rules as code, `packages/engine/src/checker`)
Each rule returns `{id, severity: block|warn|autofix, location, message, fix?}`.
- colours: only token values; contrast WCAG AA (4.5:1 text, 3:1 large)
- typography: brand fonts only, scale sizes only, line-height range, no orphans in headlines
- layout: overflow, line counts, margins, per-format safe zones
- logo: clear space, minimum size, correct version for background, no stretching
- locale FI/SV/EN (autofix): quotes ”…”, en dash, non-breaking space before %, "17 %", dates, thousands separators, hyphenation hints
- terms: banned words, product-name spelling and inflection, AI-isms (EN list sourced; FI list marked as our inference)
- claims: every number and superlative must match `claims.json` (model extracts candidates, rule compares) → block
- legal FI (warn only): ad labelling, 30-day lowest price for discounts, B2B email required fields, AI-content labelling
- accessibility: alt texts, reading order, WCAG 2.2 AA for web and PDF
- voice (warn only, model): does the text match brand examples. Never a block.

`check_text(text, brain)` exposes the text rules for MCP.

## Acceptance
- 6 templates × 3 brains (halla, kulps, brandbrain) × 3 languages render with 0 overflow and 0 blocks on fixtures.
- Determinism test: 10 renders, pixel diff 0.
- Checker: seeded-fault suite (`tests/checker/faults/`, ≥ 60 cases) → recall ≥ 95 %, false positives ≤ 5 %.
- Brief → 3 variants ≤ 60 s in 9 of 10 runs (local, Sonnet).
