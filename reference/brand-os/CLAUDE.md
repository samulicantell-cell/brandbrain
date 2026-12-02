# Brand OS

A brand operating system: one engine, one folder per client. Read this, then the client's `CLAUDE.md`, every session.
Goal: **one brief → one finished piece** (screen, slide, post, email, page, doc), built only from the client's rules, tokens and components.

Clients: **adalyon** (Nexus) → `clients/adalyon/CLAUDE.md`. Default `CLIENT=adalyon`.

## Engine vs client
| | `engine/` (Tanssiva Karhu) | `clients/<client>/` (the client's brand) |
|---|---|---|
| What | Machinery: token build, logo build, Mark Lab, render pipeline, QA, kit specs, brief schema | Content: rules, tokens, logo inputs, fonts, photos, components, screens, design-system and glance templates |
| Rule | Client-agnostic. No brand values, names or copy. | No machinery copied in. Fork a template here when a client needs its own. |

## Commands
```
npm run tokens            # clients/<c>/tokens/tokens.json → tokens.css / .ts / .js
npm run logo              # mark.params.json → mark.json → logo SVG set
npm run render -- <id>    # screen data → out/<c>/screens/<id>.png + -phone.png   (--all, --ref)
npm run qa -- <id>        # client qa-rules on a screen
npm run field -- '{…}' [seed] [palette]   # one Signal Field still (headless WebGL); screens render theirs from data.field
npm run ds                # → out/<c>/design-system/project (Design System artifact)
npm run glance            # → out/<c>/glance (front door + downloads)
npm run build             # all of the above
node clients/adalyon/proto/build.mjs   # clickable animated proto with the live Signal Field → out/<c>/proto/index.html (after npm run ds)
```

## Kits
`engine/kits/README.md` — every request is a **brief** (`engine/kits/brief.schema.json`) for one **kit**: mobile-screen · slide · social · newsletter · web-section · doc. Spec in `engine/kits/<kit>/KIT.md`, client template and status in `clients/<c>/kits/`.

## Status markers
Every decision carries **locked** (agreed) · **working** (in use, not signed off) · **open** (needs a decision). In JSON: `"$status"`.
**Never resolve an `open` item yourself.** Use the current working value, keep it marked, and ask.

## Map
```
engine/
  tokens/build.mjs       render/{render,qa}.mjs  logo/{mark-lab.html, mark.mjs, build.py}
  kits/{README.md, brief.schema.json, <kit>/KIT.md}
clients/adalyon/
  CLAUDE.md              brand/{principles, identity, copy-bank, audiences}.md
  brand/logo/            logo.config.json, mark.params.json → mark.json, svg/
  brand/fonts/  brand/photography/
  tokens/tokens.json     components/ (React+SVG)   screens/{recipes,data}/   render-entry.jsx   qa.checks.mjs
  design-system/         build.mjs, glance.mjs, brand-book.md, cover.html …
  kits/README.md         reference/ (frozen originals)
.claude/skills/          new-screen, qa-screen
out/<client>/            build output (gitignored)
```

## Published
- Front door: **Nexus at a Glance** — https://claude.ai/artifact/WV9y6WLRifJwfTXHNPufju (`npm run glance`, publish `out/adalyon/glance`)
- Reference: **Nexus Brand Brain** design system — https://claude.ai/artifact/BzV32FBeaxk4vZX7aiVFwC (`npm run ds`)
- **Nexus Mark Lab** — https://claude.ai/artifact/PVX2pYfqm6hwoBovHMG5jk (`engine/logo/mark-lab.html`)
- **Nexus proto** — https://claude.ai/artifact/LzV6pxe6vpkkE9JHE2foaP (`clients/adalyon/proto/`, publish `out/adalyon/proto/index.html`)

## Don't
- Invent design decisions. If something is undefined, mark it `open` and ask.
- Put brand values in `engine/`, or hard-code a colour or size in a component or recipe.
- Copy a rule into a skill or kit — link to the client's `principles.md`.
