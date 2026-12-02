# 00 · Skeleton

## Scope
- Monorepo: `apps/web` (Next.js 15, TypeScript, Tailwind, shadcn/ui), `packages/engine` (extraction, templates, renderer, checker, brain store), `packages/mcp` (read-only MCP server), `apps/worker` (queue consumer with Playwright + fonts).
- Storage abstraction: `BrainStore` (metadata) and `BlobStore` (versions, renders). Two implementations: **dev** = PGlite (embedded Postgres) + local filesystem under `.data/` (default; works where Docker is unavailable, e.g. Claude Code cloud sessions), **prod** = Postgres 16 + S3-compatible bucket. `docker-compose.yml` (Postgres, MinIO, web, worker) is for production-like runs only; `make dev` must work without Docker.
- `scripts/validate.sh`: runs lint, typecheck, unit tests, and every phase's checks listed in `manifest.json`; prints a table; exits non-zero if any phase marked `passes: true` fails.
- Model gateway in `packages/engine/src/llm`: one interface, providers `anthropic` (default) and `bedrock-eu` chosen by env `LLM_PROVIDER`. Model tiers: `small` (Haiku), `default` (Sonnet), `large` (Opus). Every call logs tokens and cost to the `telemetry` table.
- Golden-set snapshots: `scripts/snapshot-site.ts <url>` saves HTML + CSS + assets of a site into `tests/golden/sites/<domain>/` so tests run offline. Snapshot the group A sites listed in `tests/golden/golden-set.md`.

## Out of scope
UI beyond a health page; any model-driven feature.

## Acceptance
- `make dev` starts web + worker without Docker; `GET /healthz` returns 200. `make dev-docker` does the same with Postgres + MinIO when Docker exists.
- `scripts/validate.sh` runs and reports phase 0 green, phases 1–8 "not started".
- Golden snapshots exist for ≥ 25 sites; snapshot script is idempotent.
- `THIRD_PARTY.md` lists every dependency with licence.
