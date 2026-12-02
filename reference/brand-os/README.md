# Prior art: Brand OS (samulicantell-cell/adalyon-brand-brain)

An earlier, working engine/client split built for Adalyon: token build, logo build, render pipeline (Playwright), QA rules per client, kit specs with a brief schema, status markers (locked / working / open).

Use it as prior art, not as a dependency:
- Port what fits the v1 spec: the brief schema, kit/KIT.md structure, the QA-rule pattern (`qa.checks.mjs`), the status markers.
- Do not copy brand values into the engine; `brains/adalyon/` is the client content.
- Where Brand OS and `SPEC.md` disagree, `SPEC.md` wins.
