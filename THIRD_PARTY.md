# Third-party dependencies

Append a row for every dependency before using it. Licences verified 2026-12-02 unless noted.

| Package | Use | Licence | Note |
|---|---|---|---|
| shadcn/ui | UI base | MIT | code copied into repo |
| border-beam (Libraries.dev) | "agent working here" effect | MIT | npm `border-beam`, zero runtime deps |
| thinking-orbs (Libraries.dev) | waiting indicator | MIT | npm `thinking-orbs` |
| distortion-waves (Libraries.dev) | URL submit effect | VERIFY | not confirmed MIT; use CSS ripple from reference if unclear |
| Animate UI | small state transitions | MIT | |
| affectUI (free items) | approval card, review patterns | MIT (75 free items) | Pro items are paid — do not install |
| Magic UI border-beam | fallback if custom colour needed | VERIFY on GitHub | |
| Playwright | rendering, e2e | Apache-2.0 | chromium-headless-shell |
| Next.js, React, Tailwind | app | MIT | |
| PptxGenJS | v1.1 only | MIT | |
| Voikko (libvoikko) | FI spell/hyphenation candidate | GPL/MPL | VERIFY before linking; prefer running as a separate process |
| @electric-sql/pglite, pglite-socket | dev storage (embedded Postgres + wire protocol for the worker) | Apache-2.0 | |
| pg | prod Postgres client | MIT | |
| @aws-sdk/client-s3, client-bedrock-runtime | prod blobs; Bedrock EU model route | Apache-2.0 | |
| @anthropic-ai/sdk | Anthropic API | Apache-2.0 | 1.16.0 |
| ajv | JSON Schema validation | MIT | |
| zod | runtime schemas | MIT | |
| culori | colour math (contrast, roles) | MIT | |
| sharp | image processing in renderer/extractor | Apache-2.0 | prebuilt binaries |
| pixelmatch, pngjs | pixel diff for determinism tests | ISC, MIT | |
| @modelcontextprotocol/sdk | MCP server | MIT | |
| hono, @hono/node-server | HTTP for MCP server | MIT | |
| vitest | tests | MIT | |
| @biomejs/biome | lint + format | MIT OR Apache-2.0 | |
| TypeScript | typecheck | Apache-2.0 | 5.9 |
| Fonts: Inter, Fraunces, DM Sans, Antonio, Instrument Serif | brand fonts pinned in the worker | SIL OFL 1.1 | accepted (DECISIONS.md, 2026-12-03) |
| fflate | zip/unzip of brain bundles | MIT | deterministic zips |
| border-beam 1.4.1 | the one "agent works here" effect | MIT | no custom accent colour; `ocean` variant used |
| thinking-orbs 0.3.2 | waiting indicator | MIT | |
| axe-core, @axe-core/playwright | accessibility gate (dev only) | MPL-2.0 | dev dependency only, named by the spec; accepted (DECISIONS.md, 2026-12-03) |
| @playwright/test | e2e | Apache-2.0 | 1.63.0, matches the pre-installed browser |
| cheerio | HTML parsing in the extractor | MIT | |
| pdfjs-dist | guideline PDF text and font names | Apache-2.0 | legacy build, no worker |
| @lhci/cli (Lighthouse CI) | performance budgets | Apache-2.0 | dev only; uses the pre-installed Chromium |
| @tailwindcss/postcss | Tailwind 4 build plugin | MIT | |
| (unused) distortion-waves, Magic UI border-beam, Voikko | listed in the kit as candidates; not installed. The URL submit uses the CSS ripple from the reference. | — | not in the dependency tree |
