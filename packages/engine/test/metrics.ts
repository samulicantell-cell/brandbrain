import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const METRICS_DIR = resolve(import.meta.dirname, "../../../out/metrics");

/** Merge measured values into out/metrics/phase-<n>.json; scripts/check-thresholds.ts compares them with manifest.json. */
export function writeMetrics(phase: number, values: Record<string, number | string | boolean>) {
  mkdirSync(METRICS_DIR, { recursive: true });
  const file = join(METRICS_DIR, `phase-${phase}.json`);
  const prev = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>) : {};
  writeFileSync(file, `${JSON.stringify({ ...prev, ...values, measured_at: new Date().toISOString() }, null, 2)}\n`);
}
