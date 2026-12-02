# Adalyon · Nexus

Client brain for Adalyon (company) and Nexus (product, working name; neckpiece that reads mental readiness from everyday speech). Paths below are relative to `clients/adalyon/`.

## Principles in brief
- **Shows, doesn't promise · Pattern, not verdict · Never diminishes.** Always relative to *your baseline* (Optimize: *your best days*).
- **One accent, one meaning:** `#E7FE55` = *now* and *deviation from you*. Never CTA, verdict, decoration, red/green.
- **Header:** two lines, ≤ 30 chars each — observation + time, then pattern.
- **No** condition words, thresholds, alerts, "see a doctor", export or third-party views.
- **Neckpiece**, never collar/necklace/pendant. **Hear** your mind, never listen.
Full rules: `brand/principles.md`.

## One truth per thing
| Thing | Lives only in | Never in |
|---|---|---|
| Rules (incl. machine-readable QA rules) | `brand/principles.md` | skills, kits, components, recipes |
| Colours, type, radii, gradients, grain, layout boxes | `tokens/tokens.json` | anywhere else — use the generated `tokens.js/ts/css` |
| Visual identity (what things are for) | `brand/identity.md` | |
| Copy | `brand/copy-bank.md` | |
| Audiences | `brand/audiences.md` | |
| Logo | `brand/logo/logo.config.json` + `mark.params.json` | hand-edited SVGs |
| UI building blocks | `components/` | |
| A screen | `screens/recipes/<id>.md` + `screens/data/<id>.json` | images |

## How a screen is made
1. Read `brand/principles.md` and `tokens/tokens.json`.
2. Pick the audience (`brand/audiences.md`) and components (`components/`).
3. Write the recipe (`screens/recipes/<id>.md`) and its data (`screens/data/<id>.json`).
4. Render: `npm run render -- <id>` → `out/adalyon/screens/<id>.png` + `<id>-phone.png`.
5. QA: `npm run qa -- <id>`. Fix until clean.

## Kit status
`kits/README.md`.
