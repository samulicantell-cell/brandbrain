# Nexus brand brain — start here (for a new conversation)

The brand brain is a git repository: **github.com/samulicantell-cell/adalyon-brand-brain** (private). It is the only source of truth for Nexus rules, words, tokens, logo, components and screens. Everything else is generated from it.

## In a new conversation
1. **With tools (Claude with code / workspace):** add and clone the repo `samulicantell-cell/adalyon-brand-brain`, then read `CLAUDE.md` and `clients/adalyon/CLAUDE.md`. Skills: `new-screen`, `qa-screen`.
2. **Chat only:** read the project doc `claude/Nexus-brand.md` — the whole brain in one file (brand book, principles incl. QA rules, copy bank, audiences, tokens). It is a snapshot; the repo wins if they differ.

## Published views
- Nexus at a Glance (front door, downloads): https://claude.ai/artifact/WV9y6WLRifJwfTXHNPufju
- Nexus Brand Brain (design system reference): https://claude.ai/artifact/BzV32FBeaxk4vZX7aiVFwC
- Nexus Mark Lab: https://claude.ai/artifact/PVX2pYfqm6hwoBovHMG5jk
- Race morning path · wireframes (UX canvas, 3 Nov 2026): https://claude.ai/artifact/WXxb9pefDxHA1Y7KtiDfgk

## Current UI (3 Nov 2026, working)
Today = Signal Field hero (`layout: hero`: optimize-today-race / -tue / -arrive), open view = the day (`layout: day`: optimize-day-race). Three tabs Today · Over time · You. Open for Riko: through-the-day readings, Total formula / ring source, product name on screen, Act pill colour. Next: Over time and You views, storyboard frames (`slush-storyboard-v3`).

## When UI details change (Slush prototype work)
Write every decision back to the repo, in its one place:
| What changed | Where |
|---|---|
| colour, size, radius, spacing, layout box | `clients/adalyon/tokens/tokens.json` → `npm run tokens` |
| a rule (what accent means, header length, wording rule) | `clients/adalyon/brand/principles.md` (incl. the `qa-rules` block) |
| words, labels, patterns | `clients/adalyon/brand/copy-bank.md` |
| a UI part | `clients/adalyon/components/*.jsx` (values only from tokens) |
| a screen | `clients/adalyon/screens/recipes/<id>.md` + `screens/data/<id>.json` |
| motion (durations, curves, what moves) | `clients/adalyon/brand/motion.md` (values `tokens.field`), rule in `principles.md` §6b |
| a Signal Field state | `data.field.values` in the screen data → rendered by `npm run render` (`engine/render/field.mjs`); a one-off still: `npm run field -- '{…}' 7 .66` |

Mark every decision **locked · working · open** with date and who decided. Then `npm run build`, `npm run qa -- --all`, commit, push, and republish Glance + Design System (`CLAUDE.md` → Published). Refresh the project doc `claude/Nexus-brand.md` from `out/adalyon/glance/downloads/dev/brand.md`.
