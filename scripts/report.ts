#!/usr/bin/env node
/**
 * Telemetry report: first-pass approval rate, cost per brain, time per phase.
 *   node scripts/report.ts            (dev store under .data/, or BB_DATA_DIR / DATABASE_URL)
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createStores } from "../packages/engine/src/index.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stores = await createStores();
const db = stores.brains.db;
const n = (v: unknown) => Number(v ?? 0);

const decisions = await db.query<{ decision: string; c: number }>("SELECT decision, COUNT(*) AS c FROM decisions GROUP BY decision");
const total = decisions.reduce((s, d) => s + n(d.c), 0);
const approved = n(decisions.find((d) => d.decision === "approve")?.c);
console.log("# BrandBrain telemetry report\n");
console.log("## First-pass approval");
console.log(total ? `${approved} of ${total} decisions approved without edits (${((100 * approved) / total).toFixed(0)} %)` : "no decisions logged yet");

const cost = await db.query<{ brain_id: string | null; eur: number; calls: number; input: number; output: number }>("SELECT brain_id, SUM(cost_eur) AS eur, COUNT(*) AS calls, SUM(input_tokens) AS input, SUM(output_tokens) AS output FROM telemetry GROUP BY brain_id ORDER BY eur DESC");
console.log("\n## Cost per brain (EUR)");
if (!cost.length) console.log("no model calls logged");
for (const c of cost) console.log(`${(c.brain_id ?? "(no brain)").padEnd(32)} ${n(c.eur).toFixed(4)} €  ${n(c.calls)} calls  ${n(c.input)} in / ${n(c.output)} out tokens`);
const byPurpose = await db.query<{ purpose: string; eur: number; calls: number; ms: number }>("SELECT purpose, SUM(cost_eur) AS eur, COUNT(*) AS calls, AVG(duration_ms) AS ms FROM telemetry GROUP BY purpose ORDER BY eur DESC");
if (byPurpose.length) {
  console.log("\n## Cost per purpose");
  for (const p of byPurpose) console.log(`${p.purpose.padEnd(24)} ${n(p.eur).toFixed(4)} €  ${n(p.calls)} calls  avg ${n(p.ms).toFixed(0)} ms`);
}

console.log("\n## Time per phase (measured metrics)");
const dir = join(ROOT, "out/metrics");
if (existsSync(dir)) {
  for (const f of readdirSync(dir).sort()) {
    const m = JSON.parse(readFileSync(join(dir, f), "utf8")) as Record<string, unknown>;
    const times = Object.entries(m).filter(([k]) => /seconds|_ms$/.test(k)).map(([k, v]) => `${k}=${v}`);
    console.log(`${f.replace(".json", "").padEnd(10)} ${times.join("  ") || "(no timings)"}`);
  }
} else console.log("no metrics yet: run the test suites");

const builds = await db.query<{ c: number }>("SELECT COUNT(*) AS c FROM jobs WHERE kind='build' AND status='done'");
const failed = await db.query<{ c: number }>("SELECT COUNT(*) AS c FROM jobs WHERE kind='build' AND status='failed'");
console.log(`\n## Builds\n${n(builds[0]?.c)} done, ${n(failed[0]?.c)} failed`);
await stores.close();
