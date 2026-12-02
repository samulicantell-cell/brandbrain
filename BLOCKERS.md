# Blockers (agent writes, human decides)

## Phase 0 · Golden snapshots need network access to the brand sites
The cloud session's network policy allows only package registries, so `scripts/snapshot-site.ts` cannot reach
granlund.fi, pinja.com, ilves.com … (`CONNECT tunnel failed, response 403`). A personal cloud environment
**brandbrain** was created with 20 golden-set hosts allowed, but this running session could not be moved onto it.
To unblock: start a new session on the **brandbrain** environment (add the remaining group A hosts there; the
allowlist cap per call was 20), then run `pnpm snapshot:golden`. Until then `scripts/check-snapshots.sh 25` is red
and phase 0 stays `passes: false` although every other phase 0 check is green.

## Phases 2, 4, 5 · No Anthropic API key in this environment
Network secrets cannot be saved for api.anthropic.com. Add `ANTHROPIC_API_KEY` as an environment variable on the
**brandbrain** cloud environment (visible to every session on it) and start a new session. Until then the LLM
gateway runs with `LLM_PROVIDER=fixture` (recorded responses in `packages/engine/fixtures/llm/`). Model-dependent
thresholds (brief→variants ≤ 60 s with Sonnet, extraction accuracy/cost) are therefore measured against the fixture
provider, not a live model, and must be re-run with a key before they count.

## Fonts · OFL licence
Brand fonts (Inter, Fraunces, DM Sans, Antonio, Instrument Serif) are SIL OFL 1.1, not MIT/Apache/BSD/ISC.
OFL permits bundling and embedding; it is listed in THIRD_PARTY.md. Confirm this is acceptable (no alternative exists:
the fonts are the brands' own choices).

## Phase 2 · `tests/checker/faults/` is human-owned and empty
The spec puts the seeded-fault suite (≥ 60 cases) under `tests/checker/faults/`, which the hook marks read-only for the
agent. The agent's seeded suite lives in `packages/engine/test/fixtures/faults/` (62 fault cases + 20 clean cases); the
checker test reads both folders, the human-owned one first. Move or copy the agent suite with
`git mv packages/engine/test/fixtures/faults tests/checker/faults` if it should become the canonical one.
Recall / false-positive thresholds are currently measured against the agent's own suite.

## Phase 3 · axe-core is MPL-2.0
The spec requires "axe: 0 serious violations". axe-core and @axe-core/playwright are MPL-2.0 (weak copyleft), not in the
MIT/Apache/BSD/ISC list. They are dev dependencies only (never shipped). Confirm, or name an alternative engine.

## Phase 4 · Golden-set thresholds are measured on synthetic sites and without a model
`tests/golden/sites/` is empty (network policy, see phase 0) and there is no model key, so `scripts/run-golden.ts`
measures accuracy, timing and cost on the 8 synthetic fixture sites in `packages/engine/test/fixtures/sites/` with the
model roles skipped (claims therefore come only from the "model pass filters" test, which proves the 100 % source rule
with a fixture model). Once the **brandbrain** environment has network access and `ANTHROPIC_API_KEY`: run
`pnpm snapshot:golden`, add `truth.json` (logo file, primary hex, heading/body fonts) next to each snapshot, then
`LLM_PROVIDER=anthropic node scripts/run-golden.ts && scripts/check-thresholds.ts 4` to re-measure against group A.

## Phase 6 · Manual Claude connector test needs a deployed host
`docs/mcp-claude.md` describes the manual test (custom connector added without sign-in, screenshots). The agent cannot
deploy or sign in to claude.ai; a human runs it against a deployed BrandBrain host and saves the screenshots under
`docs/screenshots/`. The automated conformance and load tests cover everything the server does.

## Phase 7 · Magic-link e-mail in production
Links are sent through Resend only when `NODE_ENV=production` and `RESEND_FROM` is set (the key comes from
`RESEND_API_KEY` or the deployment proxy). Outside production the link is returned by the API (used by the e2e).
Choose the sender address and confirm the Resend domain before the first deploy.
