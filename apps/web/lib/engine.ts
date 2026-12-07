/**
 * The engine is loaded at runtime by Node (TypeScript source, type stripping), never bundled by Next.js:
 * it owns native drivers (PGlite, pg, Playwright, sharp) that must stay out of the webpack graph.
 */
export type Engine = typeof import("engine");

let cached: Promise<Engine> | undefined;
export function loadEngine(): Promise<Engine> {
  if (!cached) cached = import(/* webpackIgnore: true */ "engine") as Promise<Engine>;
  return cached;
}
