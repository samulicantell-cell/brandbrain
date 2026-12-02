import { createStores } from "engine";
import { expect, it } from "vitest";
import { runOnce } from "../src/main.ts";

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
