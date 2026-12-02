# How to add a checker rule

Rules are code in `packages/engine/src/checker/rules/*.ts`. A rule is a function `(ctx) => Finding[]`:

```ts
export const myRule: Rule = (ctx) => {
  const out: Finding[] = [];
  for (const [slot, text] of Object.entries(ctx.texts)) {
    if (/…/.test(text)) out.push({ id: "terms.my-rule", severity: "warn", location: slot, message: "…" });
  }
  return out;
};
```

- `severity`: `block` (export disabled), `warn` (human decides), `autofix` (carry `fix` and an `apply(text)` transform
  so fixes compose).
- Text rules go into `TEXT_RULES` (also served by MCP `check_text`); rules that need the rendered layout
  (`ctx.layout`, from the renderer's measurement script) go into `VISUAL_RULES`.
- Deterministic first: if the rule can be code, it is code. A model may propose candidates (claims), the rule decides.
- Add fault cases to the seeded suite (`tests/checker/faults/` or `packages/engine/test/fixtures/faults/`):
  `{ id, lang, texts, expect: ["rule.id"], layout? }` and at least one clean case. `pnpm -F engine test checker`
  measures recall (≥ 95 %) and false positives (≤ 5 %).
- Finnish/Swedish typography lives in `rules/locale.ts`; legal reminders in `rules/legal.ts` are warn-only.
