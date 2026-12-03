# How to run

```bash
pnpm install
make dev            # web on :3000 + worker, dev storage (PGlite under .data/, no Docker)
make dev-docker     # Postgres 16 + MinIO + web + worker (needs Docker)
make test           # unit + integration tests of every package
scripts/validate.sh # every phase's checks from manifest.json
```

Environment (see `.env.example`): `BB_STORAGE=dev|prod`, `DATABASE_URL`, `S3_*`, `LLM_PROVIDER=anthropic|bedrock-eu|fixture`,
`ANTHROPIC_API_KEY` (or `BB_LLM_API_KEY`), `LLM_DAILY_BUDGET_EUR`, `RESEND_FROM`, `BB_PUBLIC_URL`.

Without a model key the gateway falls back to the fixture provider: extraction keeps the deterministic pass (colours,
fonts, logo), Studio and samples use the stub writer, and the UI says so.

CLI: `brainctl import <folder> [--ci]`, `brainctl publish <folder>`, `brainctl export <slug>`, `brainctl skill <folder>`,
`brainctl validate <folder>`. Golden set: `pnpm snapshot:golden`, `node scripts/run-golden.ts`,
`scripts/check-thresholds.ts <phase>`. Report: `node scripts/report.ts`.

Gates: `pnpm -F web e2e <suite>`, `pnpm -F web axe <view>`, `pnpm -F web lhci <view>`, `pnpm -F web test visual`
(`UPDATE_SNAPSHOTS=1` rewrites the snapshots on purpose).
