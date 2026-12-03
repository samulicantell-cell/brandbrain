# Blockers (agent writes, human decides)

Every item below needs a human decision; the agent has done everything it could around it.

## Phases 2, 4, 5 · Model-dependent thresholds still measured without a live model
`ANTHROPIC_API_KEY` is set as an environment variable on the Default environment, but neither this session nor a
fresh child session started on 2026-12-03 saw it (`env` shows only `ANTHROPIC_BASE_URL`), so `LLM_PROVIDER=anthropic`
falls back to the fixture provider: all four extraction roles are skipped on the 28 golden sites, claims are 0, cost is
0, brief→variants p90 (0.6 s) and checker voice come from the stub writer. Everything deterministic is measured.
**Needs:** make the key reach a session (check the variable name on the environment, or add it in the environment's
settings and start a new session), then run `LLM_PROVIDER=anthropic node scripts/run-golden.ts && node scripts/check-thresholds.ts 4`
and `pnpm -F engine test renderer`.

## Phase 4 · Golden-set truth is drafted, not verified; accuracy is below 0.9 against the drafts
`scripts/draft-truth.ts` drafted `truth.json` for 9 group A sites from their public guideline PDFs
(`packages/engine/test/fixtures/golden-truth/`, `verified: false`, PDF URL kept as source; ilves.com's PDF is not
reachable; 19 snapshots link no guideline PDF). `scripts/run-golden.ts` reads a draft when `tests/golden/sites/<domain>/truth.json`
is absent. `logo_colour_font_accuracy` counts verified truths only (today: the 8 synthetic fixture sites, 1.0); the drafts are
reported separately as `draft_truth_accuracy` (0.524 on 2026-12-03). The deterministic pass agrees with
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
