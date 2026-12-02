#!/usr/bin/env node
/**
 * Lighthouse CI gate: node scripts/lhci.ts brandbook | all
 * Builds the app, starts `next start` on its own port with the seeded brains, collects Lighthouse runs with the
 * pre-installed Chromium and asserts the budgets: LCP ≤ 2.5 s (all views), CLS ≤ 0.1 and TBT ≤ 200 ms (phase 8 "all").
 * Writes lcp_seconds (and cls, tbt_ms) to out/metrics/phase-5.json and phase-8.json.
 */
import { execSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const target = process.argv[2] ?? "all";
const PORT = Number(process.env.LHCI_PORT ?? 3141);
const BASE = `http://127.0.0.1:${PORT}`;
const CHROME = process.env.CHROME_PATH ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const ROOT = resolve(process.cwd(), "../..");
const dataDir = `${process.cwd()}/.data/lhci`;
const env = { ...process.env, PORT: String(PORT), BB_STORAGE: "dev", BB_DATA_DIR: dataDir, PG_SOCKET_PORT: String(PORT + 2000), LLM_PROVIDER: "fixture", NODE_ENV: "production" };

if (process.env.LHCI_SKIP_BUILD !== "1") {
  console.log("building…");
  execSync("pnpm build", { stdio: "inherit", env: { ...process.env, NODE_ENV: "production" } });
}
rmSync(dataDir, { recursive: true, force: true });
const server = spawn("pnpm", ["start"], { env, stdio: ["ignore", "ignore", "inherit"], detached: true });
const stop = () => { try { process.kill(-server.pid!, "SIGTERM"); } catch {} };
process.on("exit", stop);
for (let i = 0; i < 120; i++) {
  try { if ((await fetch(`${BASE}/healthz`)).ok) break; } catch {}
  await new Promise((r) => setTimeout(r, 1000));
}
const brains = (await (await fetch(`${BASE}/api/brains`)).json()) as { id: string; slug: string }[];
const halla = brains.find((b) => b.slug === "halla")?.id ?? "";
const VIEWS: Record<string, string[]> = { brandbook: [`${BASE}/b/${halla}`], landing: [`${BASE}/`], all: [`${BASE}/`, `${BASE}/b/${halla}`] };
const urls = VIEWS[target];
if (!urls) { console.error(`unknown target ${target}`); process.exit(2); }
// warm the pages once so the measured run sees a compiled, cached server
for (const u of urls) await fetch(u);

const outDir = join(process.cwd(), ".lighthouseci");
rmSync(outDir, { recursive: true, force: true });
const collect = spawnSync("pnpm", ["exec", "lhci", "collect", ...urls.map((u) => `--url=${u}`), "--numberOfRuns=3", "--settings.preset=desktop", "--settings.onlyCategories=performance", "--settings.chromeFlags=--headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage", `--settings.formFactor=desktop`], { stdio: "inherit", env: { ...process.env, CHROME_PATH: CHROME } });
stop();
if (collect.status !== 0) process.exit(collect.status ?? 1);

const reports = readdirSync(outDir).filter((f) => f.startsWith("lhr-") && f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(outDir, f), "utf8")) as { finalDisplayedUrl: string; audits: Record<string, { numericValue?: number }> });
const byUrl = new Map<string, { lcp: number[]; cls: number[]; tbt: number[] }>();
for (const r of reports) {
  const key = r.finalDisplayedUrl;
  const e = byUrl.get(key) ?? { lcp: [], cls: [], tbt: [] };
  e.lcp.push((r.audits["largest-contentful-paint"]?.numericValue ?? 0) / 1000);
  e.cls.push(r.audits["cumulative-layout-shift"]?.numericValue ?? 0);
  e.tbt.push(r.audits["total-blocking-time"]?.numericValue ?? 0);
  byUrl.set(key, e);
}
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
let failed = 0;
let worstLcp = 0, worstCls = 0, worstTbt = 0;
for (const [u, e] of byUrl) {
  const lcp = median(e.lcp), cls = median(e.cls), tbt = median(e.tbt);
  worstLcp = Math.max(worstLcp, lcp); worstCls = Math.max(worstCls, cls); worstTbt = Math.max(worstTbt, tbt);
  const ok = lcp <= 2.5 && (target !== "all" || (cls <= 0.1 && tbt <= 200));
  console.log(`${ok ? "✓" : "✗"} ${new URL(u).pathname}: LCP ${lcp.toFixed(2)} s · CLS ${cls.toFixed(3)} · TBT ${tbt.toFixed(0)} ms (median of ${e.lcp.length})`);
  if (!ok) failed++;
}
const metricsDir = join(ROOT, "out/metrics");
mkdirSync(metricsDir, { recursive: true });
for (const phase of target === "all" ? [5, 8] : [5]) {
  const file = join(metricsDir, `phase-${phase}.json`);
  const prev = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>) : {};
  writeFileSync(file, `${JSON.stringify({ ...prev, lcp_seconds: Number(worstLcp.toFixed(2)), cls: Number(worstCls.toFixed(3)), tbt_ms: Math.round(worstTbt), lighthouse_views: [...byUrl.keys()].map((u) => new URL(u).pathname), measured_at: new Date().toISOString() }, null, 2)}\n`);
}
process.exit(failed ? 1 : 0);
