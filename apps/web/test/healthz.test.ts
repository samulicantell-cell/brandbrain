import { expect, it } from "vitest";
import { GET } from "../app/healthz/route";

it("GET /healthz reports storage and database kind", async () => {
  process.env.BB_STORAGE = "dev";
  process.env.BB_DATA_DIR = `${process.cwd()}/.data/test`;
  const res = await GET();
  const body = (await res.json()) as { ok: boolean; storage: string };
  expect(res.status).toBe(200);
  expect(body.ok).toBe(true);
  expect(body.storage).toBe("dev");
});
