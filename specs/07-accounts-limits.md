# 07 · Accounts, verification, limits

- Magic-link email login (no passwords). Sessions in Postgres.
- Domain verification: email on the same domain as the brand, or a DNS TXT record `brandbrain-verify=<token>`.
- Limits: one free brain per email, three samples, ten Studio generations; per-IP and per-email rate limits; daily model budget env `LLM_DAILY_BUDGET_EUR`, exceeded → free runs paused with a clear message.
- Deletion request form: removes brain, versions, cache and share links within 24 h; audit row kept without content.
- Secrets only via env; no keys in repo (secret scan in CI).

## Acceptance
- Abuse suite: 50 runs from one IP → throttled after the limit; budget exceeded → runs paused; SSRF attempts (localhost, 10.x, metadata IP) rejected.
- Deletion e2e: brain unreachable via page, MCP and share link after deletion job.
- Secret scan green.
