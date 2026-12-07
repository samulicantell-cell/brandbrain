# How the learning loop promotes a rule

1. A correction (brand book "Correct", Studio decision *edit* or *discard* with a reason) writes a candidate to the
   brain's `learnings/<date>-<slug>.json`: `{ observation, kind: rule|term, proposed, count: 1, promoted: false }`.
2. The same observation (normalised text) seen again increments `count` instead of creating a duplicate.
3. `promoteLearnings(brain, regression)` (`packages/engine/src/brain/learning.ts`) promotes candidates with
   `count ≥ 2` only if the regression suite (`regression(brain)`) still passes after the edit:
   - `rule` → one numbered line appended to `## Hard rules` in `brand.md` (never a rewrite; max 20 rules),
   - `term` → one entry in `voice/terms.json` `banned`.
   Every promotion is logged in `CHANGELOG.md`; a failed regression rolls the edit back and keeps the candidate.
4. Publishing the brain afterwards creates the next immutable version; MCP and Studio read only published versions,
   so rollback is re-publishing an older version.

Human corrections on the brand book (`POST /api/brains/<id>/correct`) apply a line edit immediately (the human is the
authority) and still write the learning candidate so the pattern is visible in the next review.
