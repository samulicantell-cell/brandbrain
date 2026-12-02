/**
 * Visual regression: 5 reference brains × 6 templates × up to 3 formats, rendered with the engine and compared
 * pixel-exactly with the committed snapshots in test/__snapshots__/visual/. First run writes them;
 * UPDATE_SNAPSHOTS=1 rewrites them on purpose.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const ROOT = resolve(process.cwd(), "../..");
const SNAP = resolve(process.cwd(), "test/__snapshots__/visual");
const BRAINS = ["halla", "kulps", "brandbrain", "adalyon", "plain"];

describe("visual regression", () => {
  let engine: typeof import("engine");
  afterAll(async () => {
    await engine?.closeBrowser();
  });
  it("renders every reference brain × template × format identically to the snapshot", async () => {
    engine = (await import("engine")) as typeof import("engine");
    mkdirSync(SNAP, { recursive: true });
    const brains = BRAINS.map((slug) => (slug === "plain" ? engine.plainBrain("Plain") : engine.importFolder(`${ROOT}/brains/${slug}`).brain));
    const diffs: string[] = [];
    let created = 0;
    let compared = 0;
    for (const brain of brains) {
      for (const id of engine.listTemplateIds()) {
        const t = engine.loadTemplate(id, brain);
        const fx = t.fixtures.en!;
        for (const f of t.def.formats.slice(0, 3)) {
          const built = engine.buildHtml({ template: t, formatId: f.id, variant: "a", slots: fx.slots, brain, lang: fx.lang });
          const { pngs } = await engine.render(built);
          const file = join(SNAP, `${brain.meta.name}-${id}-${f.id.replace(/[^a-z0-9]/gi, "x")}.png`);
          if (!existsSync(file) || process.env.UPDATE_SNAPSHOTS === "1") {
            writeFileSync(file, pngs[0]!);
            created++;
            continue;
          }
          compared++;
          const d = engine.pixelDiff(readFileSync(file), pngs[0]!);
          if (d.differentPixels > 0) {
            writeFileSync(file.replace(/\.png$/, ".actual.png"), pngs[0]!);
            diffs.push(`${file}: ${d.differentPixels} px differ`);
          }
        }
      }
    }
    const dir = join(ROOT, "out/metrics");
    mkdirSync(dir, { recursive: true });
    const mf = join(dir, "phase-8.json");
    const prev = existsSync(mf) ? JSON.parse(readFileSync(mf, "utf8")) : {};
    writeFileSync(mf, `${JSON.stringify({ ...prev, visual_snapshots_compared: compared, visual_snapshots_created: created, visual_diffs: diffs.length, measured_at: new Date().toISOString() }, null, 2)}\n`);
    expect(diffs).toEqual([]);
    expect(compared + created).toBeGreaterThanOrEqual(5 * 6 * 2);
  }, 600_000);
});
