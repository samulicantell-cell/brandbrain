# 05 · Brand book page (free tier)

Reference UI: `reference/ui/Main.dc.html` (landing) and `reference/ui/HeroWave.dc.html` (the moment after the URL is entered). Use Libraries.dev `border-beam` and `thinking-orbs` (MIT); the distortion wave on URL submit is `distortion-waves` if MIT, otherwise the CSS ripple in the reference.

## Flow
URL (+ optional sources) → teaser in ≤ 10 s → build view: four specialised agents, one line each on what they found, beam on the card being filled → brand book page completes section by section in the customer's own colours and fonts → proof: three sample assets, the same brief without the brain beside them → take it with you: Add to Claude (MCP URL), ChatGPT instructions, Skill zip, `brand.md` + `tokens.json`, share link → every field has a confidence mark and a one-click correction → email asked only on save/correct/connect (magic link); same-domain email or DNS record sets `verified`.

## Brand book sections
One-line brand · Colours (roles, contrast) · Typography (heading/body, scale, substitute if licence blocks) · Logo (versions, clear space, minimum size) · Voice (we say / never say, 3–5 per language) · Offers · Claims with sources · Two distinctive assets · Imagery · Open points.

## Limits
Public data only; unverified brains carry an "unverified" badge; sample downloads need verification; same domain returns the same result for 7 days; owner can request deletion.

## Acceptance
- Teaser ≤ 10 s, page ≤ 120 s (9/10 runs) on golden set.
- Zero checker blocks on page and samples across the golden set.
- Page works at 400 px, WCAG 2.2 AA (axe 0 serious), LCP ≤ 2.5 s (Lighthouse CI).
- Visual regression snapshots stable for 5 reference brains.
