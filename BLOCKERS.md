# Blockers (agent writes, human decides)

Every item below needs a human decision; the agent has done everything it could around it.

## Phase 0 · Golden snapshots need network access to the brand sites
The cloud session's network policy allows only package registries, so `scripts/snapshot-site.ts` cannot reach
granlund.fi, pinja.com, ilves.com … (`CONNECT tunnel failed, response 403`). A personal cloud environment
**brandbrain** was created with 20 golden-set hosts allowed, but this running session could not be moved onto it.
`scripts/check-snapshots.sh 25` is red and phase 0 stays `passes: false` although every other phase 0 check is green
(`make lint`, `make typecheck`, `make test`, `scripts/check-health.sh`).
**Needs:** start a new session on the **brandbrain** environment (add the remaining group A hosts there; the
allowlist cap per call was 20) and run `pnpm snapshot:golden`, then set phase 0 to `passes: true`.

## Phases 2, 4, 5 · No Anthropic API key in this environment
Network secrets cannot be saved for api.anthropic.com. Until a key exists the LLM gateway runs with
`LLM_PROVIDER=fixture` (recorded responses in `packages/engine/fixtures/llm/`, the deterministic stub writer in
Studio and samples). Model-dependent thresholds (brief→variants ≤ 60 s with Sonnet, extraction accuracy and cost,
page time) are measured against the fixture provider and synthetic sites, not a live model, and must be re-run.
**Needs:** add `ANTHROPIC_API_KEY` as an environment variable on the **brandbrain** cloud environment and start a
new session; then `LLM_PROVIDER=anthropic node scripts/run-golden.ts && scripts/check-thresholds.ts 4` and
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

## Phase 4 · Golden-set thresholds are measured on synthetic sites and without a model
`tests/golden/sites/` is empty (see phase 0) and there is no model key, so `scripts/run-golden.ts` measures accuracy,
timing and cost on the 8 synthetic fixture sites in `packages/engine/test/fixtures/sites/` with the model roles
skipped. The 100 % source rule for claims is proven with a fixture model in the "model pass filters" test.
**Needs:** once the environment has network and a key, run `pnpm snapshot:golden`, add `truth.json` (logo file,
primary hex, heading/body fonts) next to each snapshot, then re-run `scripts/run-golden.ts` and
`scripts/check-thresholds.ts 4` against group A. Group B (15–20 sites without public guidelines) is still to be
listed in `tests/golden/golden-set.md`.

## Phase 6 · Manual Claude connector test needs a deployed host
`docs/mcp-claude.md` describes the manual test (custom connector added without sign-in, screenshots). The agent cannot
deploy or sign in to claude.ai. The automated conformance and load tests cover everything the server does.
**Needs:** a human runs the manual test against a deployed BrandBrain host and saves the screenshots under
`docs/screenshots/`.

## Phase 7 · Magic-link e-mail in production
Links are sent through Resend only when `NODE_ENV=production` and `RESEND_FROM` is set (the key comes from
`RESEND_API_KEY` or the deployment proxy). Outside production the link is returned by the API (used by the e2e).
**Needs:** choose the sender address and confirm the Resend domain before the first deploy.
