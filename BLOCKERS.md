# Blockers (agent writes, human decides)

Every item below needs a human decision; the agent has done everything it could around it.

## Phase 4 · Golden-set truth is drafted, not verified; accuracy is below 0.9 against the drafts
`scripts/draft-truth.ts` drafted `truth.json` for 9 group A sites from their public guideline PDFs
(`packages/engine/test/fixtures/golden-truth/`, `verified: false`, PDF URL kept as source; ilves.com's PDF is not
reachable; 19 snapshots link no guideline PDF). `scripts/run-golden.ts` reads a draft when `tests/golden/sites/<domain>/truth.json`
is absent. `logo_colour_font_accuracy` counts verified truths only (today: the 8 synthetic fixture sites, 1.0); the drafts are
reported separately as `draft_truth_accuracy` (0.524 on 2026-12-03, unchanged in the real-model run of the same day: logo,
colour and font come from the deterministic pass, not the model). The deterministic pass agrees with
the PDF on logos and on about half of the primary colours; the misses are sites whose website palette differs from
the manual (hel.fi, smamineral.se, vesilahti.fi, granlund.fi), and the drafts themselves need a human eye (a PDF's
first colour is not always the primary). The group A threshold is therefore not yet measured against real brands.
**Needs:** verify each draft (primary hex, heading/body font, logo file), move it to `tests/golden/sites/<domain>/truth.json`
with `verified: true` (tests/golden is human-owned), and list group B in `tests/golden/golden-set.md`.
## Phase 6 · Manual Claude connector test needs a deployed host
`docs/mcp-claude.md` describes the manual test (custom connector added without sign-in, screenshots). The agent cannot
deploy or sign in to claude.ai. The automated conformance and load tests cover everything the server does.
**Needs:** a human runs the manual test against a deployed BrandBrain host and saves the screenshots under
`docs/screenshots/`.

## Phase 7 · Magic-link e-mail in production
Links are sent through Resend only when `NODE_ENV=production` and `RESEND_FROM` is set (the key comes from
`RESEND_API_KEY` or the deployment proxy). Outside production the link is returned by the API (used by the e2e).
**Needs:** choose the sender address and confirm the Resend domain before the first deploy.
