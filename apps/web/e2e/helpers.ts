import type { APIRequestContext, Page } from "@playwright/test";

/** Magic-link login through the UI (dev mode exposes the link). */
export async function loginViaUi(page: Page, email: string) {
  await page.goto("/login");
  await page.locator('[data-testid="login-form"][data-hydrated="true"]').waitFor();
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Send the link" }).click();
  await page.getByTestId("magic-link").click();
  await page.waitForURL(/\/studio/);
}

/** API login: returns the session cookie value. */
export async function loginViaApi(request: APIRequestContext, email: string): Promise<string> {
  const res = await request.post("/api/auth/magic", { data: { email } });
  const { link } = (await res.json()) as { link: string };
  const verify = await request.get(link, { maxRedirects: 0 });
  const setCookie = verify.headers()["set-cookie"] ?? "";
  const m = setCookie.match(/bb_session=([^;]+)/);
  if (!m) throw new Error("no session cookie");
  return m[1]!;
}
