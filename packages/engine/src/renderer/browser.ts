import { existsSync } from "node:fs";
import { type Browser, type BrowserContext, chromium } from "playwright";

let browser: Promise<Browser> | undefined;

/** One Chromium headless shell per process. Uses the pre-installed browsers when PLAYWRIGHT_BROWSERS_PATH is unset. */
export function getBrowser(): Promise<Browser> {
  if (!browser) {
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync("/opt/pw-browsers")) process.env.PLAYWRIGHT_BROWSERS_PATH = "/opt/pw-browsers";
    browser = chromium.launch({ headless: true, args: ["--font-render-hinting=none", "--disable-lcd-text", "--disable-gpu"] });
  }
  return browser;
}

export async function newContext(width: number, height: number): Promise<BrowserContext> {
  const b = await getBrowser();
  return b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "fi-FI", timezoneId: "Europe/Helsinki" });
}

export async function closeBrowser(): Promise<void> {
  if (browser) {
    const b = await browser;
    browser = undefined;
    await b.close();
  }
}
