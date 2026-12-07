import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { loginViaApi, loginViaUi } from "./helpers";

const SITE = resolve(process.cwd(), "../../packages/engine/test/fixtures/sites/kahvila-lumo");
let site: { url: string; close: () => Promise<void> };
test.beforeAll(async () => {
  const server = createServer((req, res) => {
    const path = (req.url ?? "/").split("?")[0]!;
    const file = join(SITE, path === "/" ? "index.html" : path.slice(1));
    if (!file.startsWith(SITE) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { "content-type": file.endsWith(".css") ? "text/css" : file.endsWith(".svg") ? "image/svg+xml" : file.endsWith(".txt") ? "text/plain" : "text/html; charset=utf-8" });
    res.end(readFileSync(file));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  site = { url: `http://127.0.0.1:${(server.address() as { port: number }).port}/`, close: () => new Promise((r) => server.close(() => r())) };
});
test.afterAll(async () => {
  await site.close();
});

test("deletion: brain unreachable via page, MCP and share link after the deletion job", async ({ page, request }) => {
  const start = await request.post("/api/builds", { data: { url: site.url } });
  const { buildId } = (await start.json()) as { buildId: string };
  let brainId = "";
  for (let i = 0; i < 120 && !brainId; i++) {
    const p = (await (await request.get(`/api/builds/${buildId}`)).json()) as { status: string; brainId?: string; error?: string };
    if (p.status === "failed") throw new Error(p.error);
    if (p.status === "done") brainId = p.brainId!;
    else await new Promise((r) => setTimeout(r, 1000));
  }
  expect(brainId).toBeTruthy();
  expect((await request.get(`/b/${brainId}`)).status()).toBe(200);
  expect((await request.get(`/mcp/${brainId}`)).status()).toBe(200);
  expect((await request.get(`/api/brains/${brainId}/brand.md`)).status()).toBe(200);

  // anonymous and foreign accounts cannot delete
  expect((await request.post("/api/deletion", { data: { brainId } })).status()).toBe(401);
  const stranger = await loginViaApi(request, "stranger@example.com");
  expect((await request.post("/api/deletion", { headers: { cookie: `bb_session=${stranger}` }, data: { brainId } })).status()).toBe(403);
  // the owner (an e-mail on the brand's domain) can, from the page
  await loginViaUi(page, "owner@127.0.0.1");
  await page.goto(`/b/${brainId}`);
  await page.getByTestId("deletion-email").fill("owner@127.0.0.1");
  await page.getByTestId("deletion-submit").click();
  await expect(page.getByTestId("deletion-done")).toBeVisible();

  // the deletion job runs inline; wait until the share link is gone
  await expect.poll(async () => (await request.get(`/b/${brainId}`)).status(), { timeout: 30_000 }).toBe(404);
  expect((await request.get(`/mcp/${brainId}`)).status()).toBe(404);
  expect((await request.get(`/api/brains/${brainId}/brand.md`)).status()).toBe(404);
  expect((await request.get(`/api/brains/${brainId}/skill.zip`)).status()).toBe(404);
  expect((await request.get(`/b/${brainId}/chatgpt`)).status()).toBe(404);
  const brains = (await (await request.get("/api/brains")).json()) as { id: string }[];
  expect(brains.some((b) => b.id === brainId)).toBe(false);
  // the same domain is not served from the 7-day cache any more
  const again = await request.post("/api/builds", { data: { url: site.url } });
  expect(((await again.json()) as { cached?: boolean }).cached).not.toBe(true);
});
