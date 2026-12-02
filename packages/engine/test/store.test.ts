import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createStores, type Stores } from "../src/store/index.ts";

let stores: Stores;
beforeAll(async () => {
  stores = await createStores({ kind: "memory", dataDir: mkdtempSync(join(tmpdir(), "bb-store-")) });
});
afterAll(async () => {
  await stores.close();
});

describe("BrainStore (PGlite)", () => {
  it("creates, reads, updates and versions a brain", async () => {
    const b = await stores.brains.createBrain({ slug: "halla", display_name: "Halla", meta: { fictional: true } });
    expect(b.id).toHaveLength(32);
    expect(b.status).toBe("draft");
    expect((await stores.brains.getBrainBySlug("halla"))?.meta).toEqual({ fictional: true });
    const v = await stores.brains.addVersion({ brain_id: b.id, version: 1, blob_key: "brains/x/v1.zip", core_hash: "abc" });
    expect(v.version).toBe(1);
    const upd = await stores.brains.updateBrain(b.id, { status: "published", current_version: 1 });
    expect(upd.current_version).toBe(1);
    expect(await stores.brains.listVersions(b.id)).toHaveLength(1);
  });
  it("queues and claims jobs", async () => {
    const j = await stores.brains.enqueue("crawl", { url: "https://example.com" });
    const claimed = await stores.brains.claimJob(["crawl"]);
    expect(claimed?.id).toBe(j.id);
    expect(claimed?.status).toBe("running");
    await stores.brains.finishJob(j.id, { pages: 3 });
    expect((await stores.brains.getJob(j.id))?.status).toBe("done");
    expect(await stores.brains.claimJob(["crawl"])).toBeNull();
  });
  it("logs telemetry", async () => {
    await stores.brains.logTelemetry({
      provider: "fixture", model: "m", tier: "small", purpose: "test", brain_id: null,
      input_tokens: 10, output_tokens: 5, cache_read_tokens: 0, cache_write_tokens: 0, cost_eur: 0.001, duration_ms: 3, ok: true, error: null,
    });
    const rows = await stores.brains.telemetry({ purpose: "test" });
    expect(rows).toHaveLength(1);
    expect(Number(rows[0]!.cost_eur)).toBeCloseTo(0.001);
  });
  it("blob store round-trips bytes", async () => {
    await stores.blobs.put("a/b/c.txt", "hello");
    expect(Buffer.from((await stores.blobs.get("a/b/c.txt"))!).toString()).toBe("hello");
    expect(await stores.blobs.list("a/")).toEqual(["a/b/c.txt"]);
    await stores.blobs.delete("a/b/c.txt");
    expect(await stores.blobs.exists("a/b/c.txt")).toBe(false);
  });
});
