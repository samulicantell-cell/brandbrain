# Add a brain to Claude (custom connector) — manual test

The MCP server is read-only, stateless and needs no sign-in. Every published brain has one URL:

```
https://<your-brandbrain-host>/mcp/<brain-id>
```

`<brain-id>` is the unguessable id shown on the brand book page under **Take it with you → Add to Claude**.

## Steps (Claude.ai, Pro/Team/Enterprise)

1. Open Claude → **Settings → Connectors → Add custom connector**.
2. Name: the brand (for example *Halla brand brain*). Remote MCP server URL: the `/mcp/<brain-id>` URL. Leave OAuth off.
3. Save. Claude lists six tools: `get_brand`, `get_tokens`, `get_voice`, `get_examples`, `get_facts`, `check_text`. There is no write tool.
4. Start a chat with the connector enabled and ask: *"Write an Instagram caption for the winter collection in Finnish and check it."* Claude should call `get_brand`, `get_voice` and `check_text`.
5. Unverified brains answer every tool with `"status": "unverified"`; the badge is also on the brand book page.

## What to capture for the record

- Screenshot of the connector settings with the URL and the tool list.
- Screenshot of a chat turn where `check_text` findings are visible.
- Save both under `docs/screenshots/mcp-claude-*.png` (not committed by the agent; a human takes them against a deployed host).

## Automated coverage

`pnpm -F mcp test conformance` drives the server with the official MCP SDK client over Streamable HTTP (initialize,
tools/list, every tool, bad input, unknown brain, rate limit). `pnpm -F mcp test load` runs 100 concurrent
`get_brand` calls and asserts p95 < 300 ms from the per-version cache. The same handler is mounted in the web app at
`/mcp/[id]` (`apps/web/app/mcp/[id]/route.ts`) and runs standalone with `pnpm -F mcp start`.

## Claude Code

The Skill zip (**Take it with you → Skill zip**) unzips to `<brain>-brand/SKILL.md` + `references/` + `assets/`.
Drop the folder into `.claude/skills/` (project) or `~/.claude/skills/` (user) and run `/skills` in Claude Code: the
skill appears as `<brain>-brand`. The folder passes `scripts/lint-skill.ts`.
