import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { loginViaApi, loginViaUi } from "./helpers";

const BRIEF = "Talven mallisto on kudottu Posiossa. Säästä 40 % ensimmäisestä tilauksesta. Villa tulee suomalaisilta lampailta.";

test("login → halla → social-post 4:5 → brief → 3 variants → fix a block by editing → export PNG → decision logged", async ({ page }) => {
  await loginViaUi(page, "studio-e2e@example.com");
  await page.getByTestId("brain-halla").click();
  await page.getByTestId("template-social-post").click();
  await page.getByTestId("format-4:5").click();
  await page.getByTestId("lang-fi").click();
  await page.getByTestId("brief").fill(BRIEF);
  await page.getByTestId("generate").click();

  const variants = page.getByTestId("variants").getByRole("button", { name: /Variant \d/ });
  await expect(variants).toHaveCount(3);
  await expect(page.getByTestId("variant-v1")).toBeEnabled();
  await expect(page.getByTestId("variant-v3")).toBeEnabled();

  // the Writer never uses the unsourced number from the brief; a human edit that adds one is blocked…
  await page.getByTestId("variant-v2").click();
  const report = page.getByTestId("report");
  await expect(report).toContainText("pass");
  await page.getByTestId("slot-headline").fill("Säästä 40 % ensimmäisestä tilauksesta");
  await page.getByTestId("save").click();
  await expect(report).toContainText("claims.unsourced");
  await expect(page.getByTestId("export")).toBeDisabled();
  // …and fixed by the next edit
  await page.getByTestId("slot-headline").fill("Talven mallisto on täällä");
  await page.getByTestId("save").click();
  await expect(report).not.toContainText("claims.unsourced");
  await expect(report).toContainText("pass");

  const exportLink = page.getByTestId("export");
  await expect(exportLink).toHaveAttribute("href", /\/export$/);
  const [download] = await Promise.all([page.waitForEvent("download"), exportLink.click()]);
  expect(download.suggestedFilename()).toMatch(/halla-social-post-4x5-v2\.png$/);
  const path = await download.path();
  expect(path).toBeTruthy();
  const { statSync } = await import("node:fs");
  expect(statSync(path!).size).toBeGreaterThan(5000);

  await page.getByTestId("decision-edit").click();
  await page.getByTestId("reason").fill("Headline carried a discount claim that the brain cannot source");
  await page.getByTestId("log-decision").click();
  await expect(page.getByTestId("decision-logged")).toBeVisible();

  const rows = (await page.evaluate(() => fetch("/api/decisions").then((r) => r.json()))) as { decision: string; reason: string; variant: string }[];
  expect(Array.isArray(rows), JSON.stringify(rows)).toBe(true);
  expect(rows.some((r) => r.decision === "edit" && r.variant === "v2" && /discount claim/.test(r.reason))).toBe(true);
});

test("same input + same brain version → same layout (snapshot)", async ({ request }) => {
  const cookie = await loginViaApi(request, "snapshot-e2e@example.com");
  const brains = (await (await request.get("/api/brains")).json()) as { id: string; slug: string }[];
  const halla = brains.find((b) => b.slug === "halla")!;
  const gen = async () => {
    const res = await request.post("/api/studio/generate", { headers: { cookie: `bb_session=${cookie}` }, data: { brainId: halla.id, template: "quote-card", formatId: "1:1", lang: "en", brief: "Everything we make is woven in Posio. The wool comes from Finnish sheep." } });
    expect(res.ok()).toBe(true);
    return (await res.json()) as { variants: { html: string; variant: string; slots: unknown }[] };
  };
  const a = await gen();
  const b = await gen();
  const hash = (s: string) => createHash("sha256").update(s).digest("hex");
  expect(a.variants.map((v) => hash(v.html))).toEqual(b.variants.map((v) => hash(v.html)));
  expect(a.variants.map((v) => v.variant)).toEqual(["a", "b", "c"]);
});

test("all Studio controls are keyboard-reachable", async ({ page }) => {
  await loginViaUi(page, "keys-e2e@example.com");
  await page.getByTestId("brain-halla").click();
  await page.getByTestId("template-social-post").click();
  await page.getByTestId("brief").fill("Lämmin kylmän jälkeen.");
  await page.getByTestId("brief").blur();
  await page.locator("body").click({ position: { x: 2, y: 2 } });
  const ids = new Set<string>();
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press("Tab");
    const id = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute("data-testid") ?? document.activeElement?.id ?? "");
    if (id) ids.add(id);
  }
  for (const want of ["brain-halla", "template-social-post", "lang-fi", "brief", "generate"]) expect([...ids], `reached ${want}`).toContain(want);
});

test("unauthenticated users are sent to login and the API refuses", async ({ page, request }) => {
  await page.goto("/studio");
  await page.waitForURL(/\/login/);
  const res = await request.post("/api/studio/generate", { data: {} });
  expect(res.status()).toBe(401);
});
