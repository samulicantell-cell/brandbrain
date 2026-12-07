import { resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { buildHtml, closeBrowser, formatPx, loadBrain, loadTemplate, pixelDiff, pngSize, render } from "../src/index.ts";
import { writeMetrics } from "./metrics.ts";

const ROOT = resolve(import.meta.dirname, "../../..");
const brain = loadBrain(`${ROOT}/brains/halla`);

afterAll(async () => {
  await closeBrowser();
});

describe("renderer", () => {
  it("is deterministic: 10 renders of the same input → pixel diff 0", async () => {
    const t = loadTemplate("social-post");
    const built = buildHtml({ template: t, formatId: "4:5", variant: "a", slots: t.fixtures.fi!.slots, brain, lang: "fi" });
    const first = (await render(built)).pngs[0]!;
    let maxDiff = 0;
    for (let i = 0; i < 9; i++) {
      const again = (await render(built)).pngs[0]!;
      const d = pixelDiff(first, again);
      maxDiff = Math.max(maxDiff, d.differentPixels);
    }
    writeMetrics(2, { determinism_pixel_diff: maxDiff, determinism_renders: 10 });
    expect(maxDiff).toBe(0);
  }, 120_000);

  it("produces PNGs at the exact pixel size of every format", async () => {
    for (const id of ["social-post", "ad-set", "event-card", "quote-card"]) {
      const t = loadTemplate(id);
      for (const f of t.def.formats) {
        const built = buildHtml({ template: t, formatId: f.id, slots: t.fixtures.en!.slots, brain, lang: "en" });
        const { pngs } = await render(built);
        expect(pngSize(pngs[0]!), `${id} ${f.id}`).toEqual(formatPx(f));
      }
    }
  }, 120_000);

  it("renders carousel pages and PDFs with embedded fonts", async () => {
    const t = loadTemplate("linkedin-carousel");
    const built = buildHtml({ template: t, formatId: "4:5", slots: t.fixtures.en!.slots, brain, lang: "en" });
    expect(built.pageCount).toBe(8);
    const r = await render(built, { pdf: true });
    expect(r.pngs).toHaveLength(8);
    expect(r.layout.pages).toBe(8);
    const pdf = r.pdf!.toString("latin1");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    expect(pdf).toMatch(/\/FontFile[23]?/);
    expect((pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(8);
    const one = loadTemplate("one-pager");
    const a4 = buildHtml({ template: one, formatId: "A4", slots: one.fixtures.fi!.slots, brain, lang: "fi" });
    const rr = await render(a4, { pdf: true });
    expect(pngSize(rr.pngs[0]!)).toEqual({ width: 794, height: 1123 });
    expect(rr.pdf!.toString("latin1").startsWith("%PDF-")).toBe(true);
  }, 120_000);

  it("sets the lang attribute per output and the html is a pure function of its input", () => {
    const t = loadTemplate("quote-card");
    const a = buildHtml({ template: t, formatId: "1:1", slots: t.fixtures.sv!.slots, brain, lang: "sv" });
    const b = buildHtml({ template: t, formatId: "1:1", slots: t.fixtures.sv!.slots, brain, lang: "sv" });
    expect(a.html).toBe(b.html);
    expect(a.html).toContain('<html lang="sv">');
    expect(a.html).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
  });
});
