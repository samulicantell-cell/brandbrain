import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startTestServer } from "./helpers.ts";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./helpers.ts";

let srv: Awaited<ReturnType<typeof startTestServer>>;
beforeAll(async () => {
  srv = await startTestServer();
});
afterAll(async () => {
  await srv.close();
});

it("100 concurrent get_brand requests: p95 < 300 ms from cache", async () => {
  const clients = await Promise.all(Array.from({ length: 100 }, async () => {
    const c = new Client({ name: "load", version: "0.1.0" });
    await c.connect(new StreamableHTTPClientTransport(new URL(srv.url)));
    return c;
  }));
  await clients[0]!.callTool({ name: "get_brand", arguments: {} }); // warm the cache
  const times = await Promise.all(clients.map(async (c) => {
    const t0 = performance.now();
    await c.callTool({ name: "get_brand", arguments: {} });
    return performance.now() - t0;
  }));
  await Promise.all(clients.map((c) => c.close()));
  const sorted = [...times].sort((a, b) => a - b);
  const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1]!;
  const dir = join(ROOT, "out/metrics");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "phase-6.json");
  const prev = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  writeFileSync(file, `${JSON.stringify({ ...prev, get_brand_p95_ms: Number(p95.toFixed(1)), concurrent: 100, measured_at: new Date().toISOString() }, null, 2)}\n`);
  expect(p95).toBeLessThan(300);
}, 60_000);
