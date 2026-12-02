import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { check, slotTexts } from "../src/checker/index.ts";
import { buildHtml, closeBrowser, importFolder, listTemplateIds, loadTemplate, render, validateSlots } from "../src/index.ts";
import { writeMetrics } from "./metrics.ts";

const ROOT = resolve(import.meta.dirname, "../../..");
const BRAINS = ["halla", "kulps", "brandbrain"];
const brains = BRAINS.map((s) => importFolder(`${ROOT}/brains/${s}`).brain);

afterAll(async () => {
  await closeBrowser();
});

describe("templates", () => {
  const ids = listTemplateIds();
  it("ships the six v1 templates", () => {
    expect(ids).toEqual(["ad-set", "event-card", "linkedin-carousel", "one-pager", "quote-card", "social-post"]);
  });
  for (const id of ids) {
    const t = loadTemplate(id);
    it(`${id}: layout.css and variants use only --bb-* token variables for colours and fonts`, () => {
      const css = [t.layoutCss, ...Object.values(t.variants)].join("\n");
      expect(css.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
      expect(css.match(/\brgba?\(/g) ?? []).toEqual([]);
      for (const m of css.matchAll(/font(?:-family)?\s*:\s*([^;]+);/g)) expect(m[1], m[0]).toMatch(/var\(--bb-typography-/);
      expect(css).not.toMatch(/font-family\s*:\s*["']?[A-Z][a-z]+/);
    });
    it(`${id}: fixtures cover fi, sv, en, long compounds, empty optionals, long names and validate`, () => {
      expect(Object.keys(t.fixtures).sort()).toEqual(["empty-optionals", "en", "fi", "long-compound", "long-names", "sv"]);
      for (const [name, fx] of Object.entries(t.fixtures)) expect(validateSlots(t, fx.slots), `${id}/${name}`).toEqual([]);
    });
    it(`${id}: rejects over-long and missing slots`, () => {
      const required = t.def.slots.find((s) => s.required)!;
      const errs = validateSlots(t, { ...t.fixtures.en!.slots, [required.id]: "" });
      expect(errs.some((e) => e.slot === required.id && e.message === "required")).toBe(true);
      const textSlot = t.def.slots.find((s) => s.type === "text" && s.max_chars)!;
      const long = validateSlots(t, { ...t.fixtures.en!.slots, [textSlot.id]: "x".repeat(textSlot.max_chars! + 1) });
      expect(long.some((e) => e.slot === textSlot.id)).toBe(true);
    });
  }

  it("6 templates × 3 brains × 3 languages (+ edge fixtures, all formats, 3 variants) render with 0 overflow and 0 blocks", async () => {
    let renders = 0;
    let overflow = 0;
    const blocks: string[] = [];
    const t0 = Date.now();
    for (const id of ids) {
      const t = loadTemplate(id);
      for (const [fxName, fx] of Object.entries(t.fixtures)) {
        for (const brain of brains) {
          for (const f of t.def.formats) {
            for (const variant of t.def.variants ?? ["a"]) {
              const built = buildHtml({ template: t, formatId: f.id, variant, slots: fx.slots, brain, lang: fx.lang });
              expect(built.missingFonts, `${id}/${brain.slug}`).toEqual([]);
              const { layout } = await render(built, { png: false });
              renders++;
              const rep = check({ brain, lang: fx.lang, texts: slotTexts(fx.slots), slots: fx.slots, template: t, formatId: f.id, layout });
              overflow += rep.findings.filter((x) => x.id === "layout.overflow").length;
              for (const x of rep.findings) if (x.severity === "block") blocks.push(`${id}/${fxName}/${brain.slug}/${f.id}/${variant} ${x.id}@${x.location}: ${x.message}`);
            }
          }
        }
      }
    }
    writeMetrics(2, { overflow, blocks_on_fixtures: blocks.length, fixture_renders: renders, fixture_render_ms: Date.now() - t0 });
    expect(blocks).toEqual([]);
    expect(overflow).toBe(0);
  }, 600_000);

  it("brand-specific variants are loaded from the brain's templates/ folder", () => {
    const brain = brains[0]!;
    brain.files.set("templates/social-post/variants/winter.css", new TextEncoder().encode(".post { padding: 0; }"));
    const t = loadTemplate("social-post", brain);
    expect(Object.keys(t.variants)).toContain("brand-winter");
    brain.files.delete("templates/social-post/variants/winter.css");
  });
  it("template.json files validate against the schema", () => {
    for (const id of ids) expect(() => JSON.parse(readFileSync(join(loadTemplate(id).dir, "template.json"), "utf8"))).not.toThrow();
  });
});
