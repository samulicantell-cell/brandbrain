# Blockers (agent writes, human decides)

Every item below needs a human decision; the agent has done everything it could around it.

## Phases 2, 4, 5 · The Anthropic API key is on the environment but not in this session
`ANTHROPIC_API_KEY` is now an environment variable on the Default environment; variables reach a session only when it
starts, so this session still runs the LLM gateway with
`LLM_PROVIDER=fixture` (recorded responses in `packages/engine/fixtures/llm/`, the deterministic stub writer in
Studio and samples). Model-dependent thresholds (brief→variants ≤ 60 s with Sonnet, extraction accuracy and cost,
page time) are measured against the fixture provider and synthetic sites, not a live model, and must be re-run.
**Needs:** start a new session (the variable is already set); then `LLM_PROVIDER=anthropic node scripts/run-golden.ts && scripts/check-thresholds.ts 4` and
`pnpm -F engine test renderer` to re-measure.

## Phase 2 · `tests/checker/faults/` is human-owned and empty
The seeded-fault suite lives in `packages/engine/test/fixtures/faults/` (63 fault cases + 20 clean cases); the
checker test reads both folders, the human-owned one first. Recall / false-positive thresholds are measured against
the agent's own suite.
**Needs:** decide whether to adopt it as canonical (`git mv packages/engine/test/fixtures/faults tests/checker/faults`)
or supply the human-owned suite.

## Phase 3 · axe-core is MPL-2.0
The spec requires "axe: 0 serious violations". axe-core and @axe-core/playwright are MPL-2.0 (weak copyleft), not in
the MIT/Apache/BSD/ISC list. They are dev dependencies only (never shipped).
**Needs:** confirm MPL-2.0 is acceptable for dev dependencies, or name an alternative engine.

## Fonts · OFL licence
Brand fonts (Inter, Fraunces, DM Sans, Antonio, Instrument Serif) are SIL OFL 1.1, not MIT/Apache/BSD/ISC. OFL permits
bundling and embedding; they are listed in THIRD_PARTY.md. No alternative exists: the fonts are the brands' own choices.
**Needs:** confirm OFL is acceptable for bundled fonts.

## Phase 4 · Golden-set accuracy needs ground truth; model thresholds need a session with the key
`tests/golden/sites/` now holds 28 group A snapshots (taken 2026-12-03; centria.fi, ytn.fi and punainenristi.fi could
not be fetched, tredu.fi served an error page). `scripts/run-golden.ts` runs over them with the deterministic pass:
0 checker blocks on the samples, page p90 2.3 s, but accuracy still comes from the synthetic sites because no
snapshot has a `truth.json` yet, and the model roles are skipped because `ANTHROPIC_API_KEY` reaches a session only
at start (this session was started before the variable was added).
**Needs:** (1) start a new session so the key is present, then `LLM_PROVIDER=anthropic node scripts/run-golden.ts &&
scripts/check-thresholds.ts 4`; (2) add `truth.json` (logo file, primary hex, heading/body fonts from the public
guideline) next to each snapshot so accuracy is measured against group A. Group B (15–20 sites without public
guidelines) is still to be listed in `tests/golden/golden-set.md`.

## Phase 6 · Manual Claude connector test needs a deployed host
`docs/mcp-claude.md` describes the manual test (custom connector added without sign-in, screenshots). The agent cannot
deploy or sign in to claude.ai. The automated conformance and load tests cover everything the server does.
**Needs:** a human runs the manual test against a deployed BrandBrain host and saves the screenshots under
`docs/screenshots/`.

## Phase 7 · Magic-link e-mail in production
Links are sent through Resend only when `NODE_ENV=production` and `RESEND_FROM` is set (the key comes from
`RESEND_API_KEY` or the deployment proxy). Outside production the link is returned by the API (used by the e2e).
**Needs:** choose the sender address and confirm the Resend domain before the first deploy.
