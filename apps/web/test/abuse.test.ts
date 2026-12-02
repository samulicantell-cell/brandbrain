/**
 * Abuse suite: 50 builds from one IP → throttled; budget exceeded → runs paused; SSRF attempts rejected.
 * Calls the route handlers directly against a fresh dev store.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const json = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

let builds: typeof import("../app/api/builds/route");
let magic: typeof import("../app/api/auth/magic/route");
beforeAll(async () => {
  process.env.BB_STORAGE = "dev";
  process.env.BB_DATA_DIR = mkdtempSync(join(tmpdir(), "bb-abuse-"));
  process.env.BB_INLINE_JOBS = "0"; // never actually build here
  process.env.BB_RATE_BUILDS_IP = "20";
  builds = await import("../app/api/builds/route");
  magic = await import("../app/api/auth/magic/route");
});

describe("abuse", () => {
  it("SSRF attempts are rejected before any fetch", async () => {
    for (const url of ["http://localhost:3000/", "http://127.0.0.1/", "http://10.0.0.8/admin", "http://169.254.169.254/latest/meta-data/", "http://192.168.0.1/", "file:///etc/passwd", "http://[::1]/", "http://metadata.google.internal/"]) {
      const res = await builds.POST(json("http://localhost/api/builds", { url }, { "x-forwarded-for": "198.51.100.7" }));
      expect(res.status, url).toBe(400);
      const body = (await res.json()) as { error: string };
      expect(body.error).toMatch(/cannot be read|not allowed|private|resolve/);
    }
  });
  it("50 runs from one IP → throttled after the limit", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 50; i++) {
      const res = await builds.POST(json("http://localhost/api/builds", { url: "http://10.1.1.1/" }, { "x-forwarded-for": "203.0.113.9" }));
      statuses.push(res.status);
    }
    const first = statuses.slice(0, 20);
    const rest = statuses.slice(20);
    expect(first.every((s) => s === 400)).toBe(true); // counted, but SSRF-rejected
    expect(rest.every((s) => s === 429)).toBe(true);
    const other = await builds.POST(json("http://localhost/api/builds", { url: "http://10.1.1.1/" }, { "x-forwarded-for": "203.0.113.10" }));
    expect(other.status).toBe(400); // another address is not throttled
  });
  it("magic links are rate-limited per e-mail and per IP", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) statuses.push((await magic.POST(json("http://localhost/api/auth/magic", { email: "flood@example.com" }, { "x-forwarded-for": "203.0.113.11", host: "localhost" }))).status);
    expect(statuses.slice(0, 5).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(5).every((s) => s === 429)).toBe(true);
  });
  it("daily model budget exceeded → free runs paused with a clear message", async () => {
    const { getStores } = await import("../lib/stores");
    const stores = await getStores();
    process.env.LLM_DAILY_BUDGET_EUR = "0.5";
    await stores.brains.logTelemetry({ provider: "fixture", model: "m", tier: "default", purpose: "test", brain_id: null, input_tokens: 1, output_tokens: 1, cache_read_tokens: 0, cache_write_tokens: 0, cost_eur: 0.6, duration_ms: 1, ok: true, error: null });
    const res = await builds.POST(json("http://localhost/api/builds", { url: "https://example.com/" }, { "x-forwarded-for": "203.0.113.12" }));
    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: string; paused: boolean };
    expect(body.paused).toBe(true);
    expect(body.error).toMatch(/budget/);
    delete process.env.LLM_DAILY_BUDGET_EUR;
  });
});
