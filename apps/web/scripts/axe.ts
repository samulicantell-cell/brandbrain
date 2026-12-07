#!/usr/bin/env node
/**
 * Accessibility gate: axe-core (serious + critical = 0) on the given views.
 *   node scripts/axe.ts studio | brandbook | all
 * Starts the dev server on its own port, logs in through the magic-link API and scans each view.
 */
import { spawn } from "node:child_process";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "playwright";

const target = process.argv[2] ?? "all";
const PORT = Number(process.env.AXE_PORT ?? 3123);
const BASE = `http://127.0.0.1:${PORT}`;
if (!process.env.PLAYWRIGHT_BROWSERS_PATH) process.env.PLAYWRIGHT_BROWSERS_PATH = "/opt/pw-browsers";

const VIEWS: Record<string, { path: string; auth?: boolean; setup?: (page: import("playwright").Page) => Promise<void> }[]> = {
  studio: [
    { path: "/login" },
    { path: "/studio", auth: true, setup: async (page) => {
      await page.getByTestId("brain-halla").waitFor();
      await page.getByTestId("brain-halla").click();
      await page.getByTestId("template-social-post").click();
      await page.getByTestId("brief").fill("Talven mallisto on kudottu Posiossa. Villa tulee suomalaisilta lampailta.");
      await page.getByTestId("generate").click();
      await page.getByTestId("variant-v3").waitFor({ state: "visible" });
      await page.getByTestId("editor").waitFor();
      await page.getByTestId("generate").isEnabled();
    } },
  ],
  brandbook: [
    { path: "/" },
    { path: "/b/__halla__" },
    { path: "/b/__halla__/chatgpt" },
  ],
};
VIEWS.build = [{ path: "/build/__build__" }];
const views = target === "all" ? Object.values(VIEWS).flat() : (VIEWS[target] ?? []);
if (!views.length) {
  console.error(`unknown view set ${target}`);
  process.exit(2);
}

const { rmSync } = await import("node:fs");
rmSync(`${process.cwd()}/.data/axe`, { recursive: true, force: true });
const server = spawn("pnpm", ["dev"], { env: { ...process.env, PORT: String(PORT), BB_STORAGE: "dev", BB_DATA_DIR: `${process.cwd()}/.data/axe`, PG_SOCKET_PORT: String(PORT + 2000), LLM_PROVIDER: process.env.LLM_PROVIDER ?? "fixture", BB_ALLOW_LOCALHOST: "1" }, stdio: ["ignore", "ignore", "inherit"], detached: true });
const stop = () => { try { process.kill(-server.pid!, "SIGTERM"); } catch {} };
process.on("exit", stop);
for (let i = 0; i < 120; i++) {
  try {
    const r = await fetch(`${BASE}/healthz`);
    if (r.ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 1000));
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ baseURL: BASE });
const page = await ctx.newPage();
let failed = 0;
const brains = (await (await fetch(`${BASE}/api/brains`)).json()) as { id: string; slug: string }[];
const halla = brains.find((b) => b.slug === "halla")?.id ?? "";
// a build in progress for the build view: a local fixture site is served and crawled (BB_ALLOW_LOCALHOST)
let buildId = "";
if (views.some((v) => v.path.includes("__build__"))) {
  const { createServer } = await import("node:http");
  const { readFileSync, existsSync } = await import("node:fs");
  const { join, resolve } = await import("node:path");
  const SITE = resolve(process.cwd(), "../../packages/engine/test/fixtures/sites/nordic-saas");
  const site = createServer((req, res) => { const p = (req.url ?? "/").split("?")[0]!; const f = join(SITE, p === "/" ? "index.html" : p.slice(1)); if (!existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { "content-type": f.endsWith(".css") ? "text/css" : f.endsWith(".svg") ? "image/svg+xml" : f.endsWith(".txt") ? "text/plain" : "text/html; charset=utf-8" }); res.end(readFileSync(f)); });
  await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
  const sp = (site.address() as { port: number }).port;
  const res = await fetch(`${BASE}/api/builds`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: `http://127.0.0.1:${sp}/` }) });
  buildId = ((await res.json()) as { buildId?: string }).buildId ?? "";
  process.on("exit", () => site.close());
}
for (const v of views) {
  v.path = v.path.replace("__halla__", halla).replace("__build__", buildId);
  if (v.auth) {
    const res = await fetch(`${BASE}/api/auth/magic`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "axe@example.com" }) });
    const { link, error } = (await res.json()) as { link?: string; error?: string };
    if (!link) throw new Error(`magic link unavailable: ${error ?? res.status}`);
    await page.goto(link);
  }
  await page.goto(v.path, { waitUntil: "networkidle" });
  if (v.setup) {
    try {
      await v.setup(page);
    } catch (e) {
      console.error(`✗ ${v.path}: setup failed at ${page.url()}: ${(e as Error).message.split("\n")[0]}`);
      await page.screenshot({ path: `test-results/axe-${v.path.replace(/\W+/g, "_")}.png` });
      failed++;
      continue;
    }
  }
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  const serious = results.violations.filter((x) => x.impact === "serious" || x.impact === "critical");
  console.log(`${serious.length ? "✗" : "✓"} ${v.path}: ${results.violations.length} violations, ${serious.length} serious/critical`);
  for (const x of results.violations) console.log(`  ${x.impact?.padEnd(8)} ${x.id}: ${x.help} (${x.nodes.length} nodes) ${x.nodes[0]?.target.join(" ") ?? ""}`);
  failed += serious.length;
}
await browser.close();
stop();
process.exit(failed ? 1 : 0);
