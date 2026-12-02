import { createStores, importFolder, publish } from "engine";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { runOnce } from "../src/main.ts";

const ROOT = resolve(import.meta.dirname, "../../..");

it("claims a job, runs its handler and records the result", async () => {
  const stores = await createStores({ kind: "memory" });
  const job = await stores.brains.enqueue("ping", { hello: "world" });
  expect(await runOnce(stores)).toBe(true);
  const done = await stores.brains.getJob(job.id);
  expect(done?.status).toBe("done");
  expect(done?.result).toEqual({ pong: true, echo: { hello: "world" } });
  expect(await runOnce(stores)).toBe(false);
  await stores.close();
});

it("renders and checks a piece for a published brain", async () => {
  const stores = await createStores({ kind: "memory" });
  const { brain } = importFolder(`${ROOT}/brains/halla`);
  const { id } = await publish(brain, stores);
  const job = await stores.brains.enqueue("render", { brainId: id, template: "quote-card", formatId: "1:1", lang: "en", slots: { quote: "Warm after cold.", source: "Halla" }, key: "t/q1" });
  await runOnce(stores);
  const done = await stores.brains.getJob(job.id);
  expect(done?.status, done?.error ?? "").toBe("done");
  expect(done?.result).toMatchObject({ pages: 1, blocks: 0 });
  expect(await stores.blobs.exists("renders/t/q1-1.png")).toBe(true);
  const { closeBrowser } = await import("engine");
  await closeBrowser();
  await stores.close();
}, 60_000);
