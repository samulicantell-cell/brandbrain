# Mobile app screen · `mobile-screen`

One phone screen of the client's app, rendered from screen data with the client's components.

- **Format:** 390 × 844 pt canvas (iPhone 15 Pro logical), PNG @3x + phone composite.
- **Inputs (on top of the brief):** `data` = a screen-data object (client schema, e.g. `screens/data/*.json`); recipe in `screens/recipes/<id>.md`.
- **Output:** PNG @3x, phone composite PNG, recipe + data committed.

## Generic QA
- Screen is data + recipe; the drawing is never edited.
- Every text fits its box (no overflow).
- Client rules pass (`npm run qa`).

Client rules are checked on top: `clients/<client>/brand/principles.md` → `qa-rules`.
