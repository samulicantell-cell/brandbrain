# 08 · Polish

- Accessibility: axe 0 serious across landing, build view, brand book, Studio; keyboard flows documented.
- Performance: Lighthouse CI budgets (LCP ≤ 2.5 s, CLS ≤ 0.1, TBT ≤ 200 ms) on landing and brand book.
- Motion: one signature effect per view (border beam = an agent works here). Durations 110–400 ms from motion tokens; `prefers-reduced-motion` gives static fallbacks. No glow, gradient or fade-up on every card (treated as defects in review).
- Visual regression suite for 5 reference brains, 6 templates, 3 formats.
- `docs/`: how to run, how to add a template, how to add a checker rule, how the learning loop promotes a rule.
- Telemetry report: `scripts/report.ts` prints first-pass approval rate, cost per brain, time per phase.

## Acceptance
- Full `scripts/validate.sh` exits 0 with every phase `passes: true`.
- `BLOCKERS.md` is empty or contains only items a human must decide.
