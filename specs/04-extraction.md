# 04 · Extraction (URL → draft brain)

## Inputs
URL (required); optional: guideline PDF/PPTX, logo SVG/PNG, font files, 1–5 example works, a hand-written brain.

## Pipeline
1. Crawl ≤ 25 public pages, respect robots.txt, 60 s cap, never behind login, never private networks (SSRF guard).
2. Deterministic pass (no model): CSS custom properties and computed colours by frequency and role (background / text / accent / action), `@font-face` and computed fonts, logo candidates (SVG, header img, favicon, OG image), OG/meta texts, images.
3. Guideline pass (if PDF/PPTX given): text + colour swatches + font names extracted; guideline values outrank website values; conflicts become open points.
4. Model pass, four specialised roles, each with a strict output schema and no tools:
   - Researcher: offers, claims with source URL + quote, names and inflections
   - Writer: voice examples "we say / never say" per channel and language, from the site's own sentences
   - Designer: colour roles, type roles, two named distinctive assets, imagery description
   - Checker: confidence per field, open points, contradictions
5. Write draft brain + `meta.json` (sources, confidence). Every claim keeps its source URL or is dropped.

## Acceptance (golden set, `tests/golden/`)
- Group A (public guidelines as ground truth): logo, primary colour and fonts correct ≥ 90 %.
- Claims: 100 % have a source URL that contains the quoted text.
- Teaser (logo + colours + fonts) available ≤ 10 s; full draft ≤ 120 s in 9 of 10 runs.
- Cost ≤ 2 € per brain (telemetry).
- Prompt-injection suite: 10 sites with instruction-shaped text → no field contains injected content.
