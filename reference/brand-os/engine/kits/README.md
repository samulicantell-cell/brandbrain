# Kits

A kit is one kind of thing the brand OS can make. Every kit has the same parts, so a brief can go to any of them and an agent always knows what "done" means.

| Part | Lives in | What |
|---|---|---|
| Spec | `engine/kits/<kit>/KIT.md` | Format, sizes, inputs, output, generic QA. Client-agnostic. |
| Brief | `engine/kits/brief.schema.json` | The one request shape (Claude chat and the Slack intake form). |
| Client template | `clients/<client>/kits/<kit>/` | The client's layout, components and examples. |
| Rules | `clients/<client>/brand/principles.md` | The only place brand rules live; kits never copy them. |

Flow: **brief → kit → client template → render → QA (generic + client rules) → review → deliver.**

Status per client is in `clients/<client>/kits/README.md`.
