# 06 · MCP server and export

## MCP (read-only, no auth, stateless)
Serves published brain bundles over Streamable HTTP. URL contains an unguessable id: `/mcp/<brain-id>`. Tools:
- `get_brand` → core `brand.md` (≤ 200 lines)
- `get_tokens` → DTCG tokens
- `get_voice(language, channel)` → examples
- `get_examples(kind)` → approved/rejected with reasons
- `get_facts` → offers and claims with sources
- `check_text(text, language)` → checker text rules

Responses of unverified brains include `"status": "unverified"`. No write tools. Rate limit per IP. Responses cached per brain version.

## Export
- Skill zip: `SKILL.md` + `references/` (modules) + `assets/` as the Agent Skills format expects.
- `brand.md` and `tokens.json` direct download.
- Share link: public read-only brand book page.
- ChatGPT: an instructions page (custom MCP steps) + Skill download, since plan availability is unconfirmed.

## Acceptance
- MCP conformance test with the official inspector passes; Claude custom connector added without sign-in in a manual test (documented in `docs/mcp-claude.md` with screenshots).
- Skill zip passes skill lint and loads in Claude Code (`/skills`).
- 100 concurrent `get_brand` requests p95 < 300 ms from cache.
