# How to add a template

A template is a folder in `packages/engine/templates/<id>/`:

```
template.json   id, name, export (png|pdf), formats [{id, width, height, unit?, pages?, safe_zone}], slots [...]
layout.html     the markup; {{slot}} escaped, {{{logo}}} / {{{image}}} raw, {{#if}} {{#each}} blocks
layout.css      only --bb-* token variables for colours and fonts; sizes in vw so every format scales
variants/a.css  b.css c.css   three layout variants (b = inverted ground, c = accent ground, by convention)
fixtures/       fi.json sv.json en.json long-compound.json empty-optionals.json long-names.json
```

Rules the tests enforce (`pnpm -F engine test templates`):

- `template.json` validates against `packages/engine/schemas/template.schema.json`.
- Every slot element carries `data-slot="<id>"` and `data-kind="headline|body|meta|cta|logo"`; text boxes set a
  `max-height` for `max_lines` so overflow is measurable.
- CSS contains no hex/rgb colours and no font names: everything comes from `--bb-color-role-*`,
  `--bb-color-derived-on-accent`, `--bb-typography-*`, `--bb-radius-*`, `--bb-safe-*`.
- All six fixtures render for halla, kulps and brandbrain in every format and variant with 0 overflow and 0 blocks.
- Brand-specific variants live in the brain's `templates/<id>/variants/*.css` and are loaded as `brand-<name>`.

Multi-page PDFs (carousel, one-pager) render one `.bb-sheet` per page; the renderer screenshots each sheet and
prints the PDF with `@page { size }` from the format.
