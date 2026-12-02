#!/usr/bin/env node
/**
 * Compare measured metrics (out/metrics/phase-<n>.json, written by the test suites) with the thresholds in
 * manifest.json. Thresholds are read-only; a missing metric fails. Usage: scripts/check-thresholds.ts <phase>
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const phase = Number(process.argv[2]);
if (!Number.isInteger(phase)) {
  console.error("usage: check-thresholds.ts <phase>");
  process.exit(2);
}
const manifest = JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8")) as { phases: { id: number; thresholds?: Record<string, number> }[] };
const thresholds = manifest.phases.find((p) => p.id === phase)?.thresholds ?? {};
const file = join(ROOT, "out/metrics", `phase-${phase}.json`);
if (!existsSync(file)) {
  console.error(`✗ no metrics at ${file}; run the phase ${phase} test suites first`);
  process.exit(1);
}
const metrics = JSON.parse(readFileSync(file, "utf8")) as Record<string, number | string>;
/** Higher is better for these; everything else is a ceiling. */
const HIGHER_IS_BETTER = /recall|accuracy|claims_with_source|approval|coverage/;
let failed = 0;
for (const [key, limit] of Object.entries(thresholds)) {
  const v = metrics[key];
  if (typeof v !== "number") {
    console.error(`✗ ${key}: not measured (threshold ${limit})`);
    failed++;
    continue;
  }
  const ok = HIGHER_IS_BETTER.test(key) ? v >= limit : v <= limit;
  console.log(`${ok ? "✓" : "✗"} ${key}: ${v} ${HIGHER_IS_BETTER.test(key) ? "≥" : "≤"} ${limit}`);
  if (!ok) failed++;
}
if (metrics.brief_to_variants_writer && String(metrics.brief_to_variants_writer).startsWith("stub")) console.log("! brief_to_variants measured with the stub writer (no model key); see BLOCKERS.md");
process.exit(failed ? 1 : 0);
