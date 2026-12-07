import { expect, test } from "@playwright/test";
import { loginViaApi, loginViaUi } from "./helpers";

test("magic link: sign in, session persists, link is single-use, logout ends the session", async ({ page, request }) => {
  await loginViaUi(page, "auth-e2e@example.com");
  await expect(page).toHaveURL(/\/studio/);
  const me = await page.evaluate(() => fetch("/api/auth/me").then((r) => r.json()));
  expect(me).toEqual({ email: "auth-e2e@example.com" });
  await page.goto("/studio");
  await expect(page).toHaveURL(/\/studio/);
  // the same link cannot be used twice
  const res = await request.post("/api/auth/magic", { data: { email: "once@example.com" } });
  const { link } = (await res.json()) as { link: string };
  const first = await request.get(link, { maxRedirects: 0 });
  expect(first.headers().location).toMatch(/\/studio/);
  const second = await request.get(link, { maxRedirects: 0 });
  expect(second.headers().location).toMatch(/login\?error=expired/);
  // logout
  await page.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
  await page.goto("/studio");
  await expect(page).toHaveURL(/\/login/);
});

test("expired-link page explains and a bad token never signs in", async ({ page }) => {
  await page.goto("/api/auth/verify?token=notatoken");
  await expect(page).toHaveURL(/login\?error=expired/);
  await expect(page.getByRole("alert").filter({ hasText: /expired/ })).toBeVisible();
});

test("domain verification by DNS TXT record (stubbed resolver)", async ({ request }) => {
  const cookie = await loginViaApi(request, "dns-e2e@example.com");
  const headers = { cookie: `bb_session=${cookie}` };
  const brains = (await (await request.get("/api/brains")).json()) as { id: string; slug: string }[];
  const halla = brains.find((b) => b.slug === "brandbrain")!;
  const info = (await (await request.get(`/api/brains/${halla.id}/verify`, { headers })).json()) as { verified: boolean; dns_record: { host: string; value: string } };
  expect(info.verified).toBe(false);
  expect(info.dns_record.value).toMatch(/^brandbrain-verify=/);
  // the e2e server runs with BB_DNS_STUB=__auto__: the resolver answers as if the record were published
  const check = await request.post(`/api/brains/${halla.id}/verify`, { headers });
  expect(check.status(), await check.text()).toBe(200);
  const after = (await (await request.get(`/api/brains/${halla.id}/verify`, { headers })).json()) as { verified: boolean };
  expect(after.verified).toBe(true);
});

test("free tier: ten Studio generations per account, then a clear message", async ({ request }) => {
  const cookie = await loginViaApi(request, "limits-e2e@example.com");
  const headers = { cookie: `bb_session=${cookie}` };
  const brains = (await (await request.get("/api/brains")).json()) as { id: string; slug: string }[];
  const halla = brains.find((b) => b.slug === "halla")!;
  const gen = () => request.post("/api/studio/generate", { headers, data: { brainId: halla.id, template: "quote-card", formatId: "1:1", lang: "en", brief: "Warm after cold." } });
  for (let i = 0; i < 10; i++) expect((await gen()).status(), `generation ${i + 1}`).toBe(200);
  const eleventh = await gen();
  expect(eleventh.status()).toBe(402);
  expect(((await eleventh.json()) as { error: string }).error).toMatch(/free tier/);
});
