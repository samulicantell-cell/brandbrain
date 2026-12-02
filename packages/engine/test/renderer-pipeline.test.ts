import { resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { closeBrowser, generate, loadBrain, loadTemplate, slotSchema, stubWriter, brainCore, FixtureProvider, LlmGateway, llmWriter } from "../src/index.ts";
import { writeMetrics } from "./metrics.ts";

const ROOT = resolve(import.meta.dirname, "../../..");
const brain = loadBrain(`${ROOT}/brains/halla`);

afterAll(async () => {
  await closeBrowser();
});

describe("brief → 3 variants", () => {
  it("renders and checks three variants from a brief in ≤ 60 s (p90 of 10 runs)", async () => {
    const template = loadTemplate("social-post");
    const brief = { text: "Talven mallisto on kudottu Posiossa. Villa tulee suomalaisilta lampailta. Kerro, että toimitus kestää kaksi arkipäivää.", lang: "fi" as const, channel: "Instagram" };
    const times: number[] = [];
    let last: Awaited<ReturnType<typeof generate>> = [];
    for (let i = 0; i < 10; i++) {
      const t0 = Date.now();
      last = await generate({ brain, template, formatId: "4:5", brief, writer: stubWriter });
      times.push((Date.now() - t0) / 1000);
    }
    const sorted = [...times].sort((a, b) => a - b);
    const p90 = sorted[Math.min(sorted.length - 1, Math.ceil(0.9 * sorted.length) - 1)]!;
    const under60 = times.filter((t) => t <= 60).length;
    writeMetrics(2, { brief_to_variants_seconds_p90: Number(p90.toFixed(2)), brief_to_variants_runs_under_60s: under60, brief_to_variants_writer: "stub (no model key)" });
    expect(last).toHaveLength(3);
    expect(new Set(last.map((v) => v.variant)).size).toBe(3);
    for (const v of last) {
      expect(v.pngs[0]!.length).toBeGreaterThan(1000);
      expect(v.report.blocks).toBe(0);
    }
    expect(under60).toBeGreaterThanOrEqual(9);
  }, 600_000);

  it("sends the brain core byte-identical on every writer call (prompt caching)", async () => {
    const seen: string[] = [];
    const gw = new LlmGateway({
      provider: new FixtureProvider(undefined, {
        "studio.writer": (req) => {
          seen.push(req.system);
          return JSON.stringify({ variants: [1, 2, 3].map((n) => ({ headline: `Lämmin kylmän jälkeen ${"·".repeat(n)}`, cta: "Katso" })) });
        },
      }),
    });
    const template = loadTemplate("social-post");
    const writer = llmWriter(gw);
    const brief = { text: "x", lang: "fi" as const };
    await writer({ brain, template, brief, n: 3 });
    await writer({ brain, template, brief: { ...brief, text: "y", channel: "Verkkokauppa" }, n: 3 });
    expect(seen).toHaveLength(2);
    expect(seen[0]).toBe(seen[1]);
    expect(seen[0]).toBe(brainCore(brain));
  });

  it("derives a strict slot schema from the template", () => {
    const schema = slotSchema(loadTemplate("linkedin-carousel")) as { properties: { variants: { items: { required: string[]; properties: Record<string, unknown> } } } };
    expect(schema.properties.variants.items.required).toEqual(["cover", "claims", "closing"]);
    expect(schema.properties.variants.items.properties.claims).toMatchObject({ type: "array", minItems: 3, maxItems: 6 });
  });
});
