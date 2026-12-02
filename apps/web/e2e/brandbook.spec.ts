import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SITE = resolve(process.cwd(), "../../packages/engine/test/fixtures/sites/halla-example");
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".txt": "text/plain" };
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
    res.writeHead(200, { "content-type": TYPES[file.slice(file.lastIndexOf("."))] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as { port: number }).port;
  site = { url: `http://127.0.0.1:${port}/`, close: () => new Promise((r) => server.close(() => r())) };
});
test.afterAll(async () => {
  await site.close();
});

async function buildFromLanding(page: Page): Promise<string> {
  await page.goto("/");
  await page.locator('[data-testid="url-form"][data-hydrated="true"]').waitFor();
  await page.getByTestId("url").fill(site.url);
  await page.getByTestId("build").click();
  await page.waitForURL(/\/(build|b)\//);
  if (/\/build\//.test(page.url())) {
    await expect(page.getByTestId("agents")).toBeVisible();
    await expect(page.getByTestId("teaser-colors")).toBeVisible({ timeout: 30_000 });
    await page.waitForURL(/\/b\//, { timeout: 150_000 });
  }
  return page.url().split("/b/")[1]!.split(/[/?#]/)[0]!;
}

test("URL → build view with four agents → brand book in the brand's own colours, samples, take-it-with-you", async ({ page }) => {
  const t0 = Date.now();
  const id = await buildFromLanding(page);
  const seconds = (Date.now() - t0) / 1000;
  expect(seconds).toBeLessThanOrEqual(120);
  for (const s of ["colors", "typography", "logo", "claims", "rules", "samples", "take", "open-points"]) await expect(page.getByTestId(`section-${s}`)).toBeVisible();
  await expect(page.getByTestId("hero")).toHaveCSS("background-color", "rgb(243, 239, 230)");
  await expect(page.getByText("unverified", { exact: true })).toBeVisible();
  await expect(page.getByTestId("section-samples").locator("img")).toHaveCount(6);
  await expect(page.getByTestId("section-samples").getByText("checked")).toHaveCount(3);
  const firstSample = await page.getByTestId("section-samples").locator("img").first().getAttribute("src");
  const img = await page.request.get(firstSample!);
  expect(img.headers()["content-type"]).toBe("image/png");
  expect((await img.body()).length).toBeGreaterThan(5000);
  const skill = await page.request.get(`/api/brains/${id}/skill.zip`);
  expect(skill.status()).toBe(200);
  expect(skill.headers()["content-type"]).toContain("zip");
  expect((await skill.body()).length).toBeGreaterThan(500);
  const md = await page.request.get(`/api/brains/${id}/brand.md`);
  expect(await md.text()).toContain("## Hard rules");
  const dl = await page.request.get(`/api/brains/${id}/samples/1/download`);
  expect(dl.status()).toBe(403);
  await page.getByTestId("chatgpt-link").click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ChatGPT");
  // same domain within 7 days → the same brain
  const again = await page.request.post("/api/builds", { data: { url: site.url } });
  expect((await again.json()) as { brainId: string }).toMatchObject({ brainId: id, cached: true });
});

test("one-click correction asks for e-mail only then, and a same-domain e-mail verifies the brand", async ({ page }) => {
  const id = await buildFromLanding(page);
  await page.goto(`/b/${id}`);
  await page.getByTestId("correct-color.accent").click();
  await page.getByTestId("correct-input-color.accent").fill("#123456");
  await page.getByTestId("correct-save-color.accent").click();
  await page.getByTestId("correct-login").click();
  await page.locator('[data-testid="login-form"][data-hydrated="true"]').waitFor();
  await page.getByLabel("E-mail").fill("owner@127.0.0.1");
  await page.getByRole("button", { name: "Send the link" }).click();
  await page.getByTestId("magic-link").click();
  await page.waitForURL(new RegExp(`/b/${id}`));
  await page.getByTestId("correct-color.accent").click();
  await page.getByTestId("correct-input-color.accent").fill("#123456");
  await page.getByTestId("correct-save-color.accent").click();
  await expect(page.getByTestId("correct-done")).toContainText("v2");
  await page.waitForTimeout(1200);
  await page.goto(`/b/${id}`);
  await expect(page.getByTestId("section-colors")).toContainText("#123456");
  await expect(page.getByText("verified", { exact: true })).toBeVisible();
  const dl = await page.request.get(`/api/brains/${id}/samples/1/download`);
  expect(dl.status()).toBe(200);
  expect(dl.headers()["content-type"]).toBe("image/png");
  const del = (await page.evaluate((brainId) => fetch("/api/deletion", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ brainId }) }).then((r) => r.status), id)) as number;
  expect(del).toBe(200);
});

test("brand book works at 400 px", async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 800 });
  const id = await buildFromLanding(page);
  await page.goto(`/b/${id}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(overflow).toBe(false);
  await expect(page.getByTestId("section-take")).toBeVisible();
});
