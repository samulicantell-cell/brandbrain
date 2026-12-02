# 03 · Studio

Reference UI: `reference/ui/Studio.dc.html` (layout, tone, components). Build it with shadcn/ui; the accent is `#5646DF`; the border beam (`border-beam` npm, MIT) marks the card an agent is working on right now and nothing else.

## Flow
1. Pick brain (own, or import a folder as zip).
2. Pick template and format.
3. Paste text, URL or a one-line brief. Language FI/SV/EN.
4. Generate: Writer fills slots (brain core + voice module for the channel/language in context), Designer picks variant and image. Output: three variants.
5. Checker report beside the work: pass / warn / block. Block disables export.
6. Limited edits: text within slot limits, image swap and crop, variant switch. No free dragging.
7. Export PNG/PDF.
8. Decision to log: approve / edit / discard with reason → `decisions` table and `learnings/` candidate.

## Out of scope
Payments, teams, roles, own template editor, video, scheduling, publishing to channels, image generation. PPTX and MJML templates are v1.1.

## Acceptance
- Playwright e2e: login (magic link stub) → pick halla → social-post 4:5 → brief → 3 variants → one block fixed by edit → export PNG → decision logged. Runs green in CI.
- Same input + same brain version → same layout (snapshot test).
- All controls keyboard-reachable; axe: 0 serious violations.
