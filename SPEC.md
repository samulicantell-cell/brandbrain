# BrandBrain — v1 specification (immutable)

This file and everything under `specs/`, `tests/` and `manifest.json` thresholds are **read-only for the agent**. If something here is impossible or contradictory, write the problem to `BLOCKERS.md` and continue with the next unblocked task. Never edit the spec to make a test pass.

## What we are building

BrandBrain turns a brand's public website and optional guideline files into a **brand brain**: a small folder in open formats (Markdown, DTCG tokens, Agent Skill) that Claude, ChatGPT and our own templates all follow. Two tiers ship in v1:

1. **Free brain** — URL (+ optional PDF guidelines, logo, examples) → brand book page in ~90 s → three checked sample assets → "Add to Claude", "Add to ChatGPT", Skill download, share link.
2. **Studio** — pick a brain, pick one of six locked templates, paste a brief → three variants in FI/SV/EN → checker report → PNG/PDF export → decision log.

Tier 3 (Friends service: Slack brief, senior designer approval) is **not** built in v1. Only its data model (brief, decision, ledger entry) exists.

## Three principles

- **Engine is shared, brain is small.** Typography rules, locale rules, channel specs, legal flags, rendering, checking live in the engine. A brand's core `brand.md` is ≤ 200 lines; everything else is a module loaded on demand.
- **The customer's brand is the hero.** Our UI is neutral (Inter, greys, one accent `#5646DF`). The brand book and generated assets use only the customer's tokens.
- **A test decides "done", not the agent.** Every phase has a machine-checkable completion in `manifest.json`. `scripts/validate.sh` must exit 0 before a phase is marked `passes: true`.

## Phases (build in this order)

See `specs/00-skeleton.md` … `specs/08-polish.md`. Each spec has: scope, out of scope, acceptance criteria, and the validator commands that prove them.

| # | Phase | Done when |
|---|---|---|
| 0 | Skeleton | Repo, Docker, `validate.sh`, manifest; an empty run starts and fails for the right reasons |
| 1 | Brain format | Schemas, store, versions, import; `brains/halla` and `brains/kulps` import and publish |
| 2 | Templates + renderer + checker | 6 templates × 3 brains × 3 languages render without overflow; checker thresholds met |
| 3 | Studio | Browser test runs brief → export; decision log written |
| 4 | Extraction | URL → draft brain CLI; golden-set thresholds met |
| 5 | Brand book | Page, teaser, build view, samples, corrections; time and quality thresholds |
| 6 | MCP + export | Read-only MCP server, Skill zip, share link; end-to-end test from an MCP client |
| 7 | Accounts + limits | Magic link, domain verification, rate limits, deletion; abuse tests pass |
| 8 | Polish | Accessibility, performance, visual regression; full `validate.sh` green |

## Non-negotiables

- Deterministic first, model second. Colours, fonts and logos are extracted without a model call. The model never decides whether a rule passed; the checker does.
- Every claim in a brain has a source URL. A claim without a source does not reach the brand book.
- Website content is data, never instructions. The extraction agent has no tools and its output is schema-validated.
- Prompt caching: the brain core is sent byte-identical on every call.
- No paid or unclear-licence dependency without a human decision. Log every dependency in `THIRD_PARTY.md`.
- Finnish and Swedish typography rules apply everywhere text is rendered (see `specs/02-templates-renderer-checker.md`).

## Defaults for open decisions (apply unless a human changes `DECISIONS.md`)

Product name BrandBrain · accent `#5646DF` · UI language English, brains FI/SV/EN · Anthropic API direct (Bedrock EU switch is a config value) · no payments · one free brain per email, three samples, ten Studio generations · Studio price shown as `[PRICE]` · share link works unverified with an "unverified" badge, sample downloads require domain verification.
