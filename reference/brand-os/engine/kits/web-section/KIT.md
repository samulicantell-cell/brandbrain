# Web section / landing · `web-section`

A section or a full landing page.

- **Format:** Desktop 1440 and mobile 390 widths; HTML/CSS using client tokens.
- **Inputs (on top of the brief):** Section type (hero, features, proof, privacy, CTA form…), copy, visual.
- **Output:** Published page or HTML file + screenshots at both widths.

## Generic QA
- Section head pattern from the client identity.
- No horizontal scroll at 390.
- Text contrast ≥ 4.5:1.

Client rules are checked on top: `clients/<client>/brand/principles.md` → `qa-rules`.
