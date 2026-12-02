import type { Page } from "playwright";
import { newContext } from "./browser.ts";
import type { BuiltHtml } from "./html.ts";
import { type LayoutReport, MEASURE_SCRIPT } from "./measure.ts";

export interface RenderResult {
  /** One PNG per page (carousel pages, or a single page). Exact pixel size of the format. */
  pngs: Buffer[];
  /** PDF with embedded fonts for pdf templates (and on request). */
  pdf?: Buffer;
  layout: LayoutReport;
}

async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; }))));
  });
}

/** Render built HTML: measure the layout, screenshot every sheet at exact size, and produce a PDF when asked. */
export async function render(built: BuiltHtml, opts: { pdf?: boolean; png?: boolean } = {}): Promise<RenderResult> {
  const ctx = await newContext(built.width, built.height);
  try {
    const page = await ctx.newPage();
    await page.setContent(built.html, { waitUntil: "load" });
    await settle(page);
    const layout = (await page.evaluate(MEASURE_SCRIPT)) as LayoutReport;
    const pngs: Buffer[] = [];
    if (opts.png !== false) {
      const sheets = page.locator(".bb-sheet");
      const n = await sheets.count();
      if (n > 0) {
        for (let i = 0; i < n; i++) pngs.push(await sheets.nth(i).screenshot({ type: "png", animations: "disabled", caret: "hide", scale: "css" }));
      } else {
        pngs.push(await page.locator(".bb-page").screenshot({ type: "png", animations: "disabled", caret: "hide", scale: "css" }));
      }
    }
    let pdf: Buffer | undefined;
    if (opts.pdf) {
      pdf = await page.pdf({ width: `${built.width}px`, height: `${built.height}px`, printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    }
    return { pngs, pdf, layout };
  } finally {
    await ctx.close();
  }
}

/** Measure only (fast path for the checker). */
export async function measure(built: BuiltHtml): Promise<LayoutReport> {
  return (await render(built, { png: false })).layout;
}
