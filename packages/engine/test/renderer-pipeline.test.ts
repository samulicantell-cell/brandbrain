import { resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { closeBrowser, generate, loadBrain, loadTemplate, repairSlots, slotSchema, stubWriter, brainCore, FixtureProvider, LlmGateway, llmWriter, trimToSentences, writerFromEnv } from "../src/index.ts";
import { writeMetrics } from "./metrics.ts";

const ROOT = resolve(import.meta.dirname, "../../..");
const brain = loadBrain(`${ROOT}/brains/halla`);
// the real writer when a model key is configured (the threshold is about the model round trip), else the stub
const gateway = new LlmGateway();
const writer = writerFromEnv(gateway);
const writerName = writer === stubWriter ? "stub (no model key)" : `${gateway.provider.name} (llm writer)`;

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
      last = await generate({ brain, template, formatId: "4:5", brief, writer });
      times.push((Date.now() - t0) / 1000);
    }
    const sorted = [...times].sort((a, b) => a - b);
    const p90 = sorted[Math.min(sorted.length - 1, Math.ceil(0.9 * sorted.length) - 1)]!;
    const under60 = times.filter((t) => t <= 60).length;
    writeMetrics(2, { brief_to_variants_seconds_p90: Number(p90.toFixed(2)), brief_to_variants_runs_under_60s: under60, brief_to_variants_writer: writerName });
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

  it("repairs over-long writer texts by dropping whole trailing sentences before validation", () => {
    const template = loadTemplate("social-post");
    expect(trimToSentences("Talven mallisto on kudottu Posiossa. Villa tulee suomalaisilta lampailta.", 70)).toBe("Talven mallisto on kudottu Posiossa.");
    expect(trimToSentences("Yksi pitkä lause jota ei voi lyhentää pisteen kohdalta koska pistettä ei ole", 20)).toBe("Yksi pitkä lause jota ei voi lyhentää pisteen kohdalta koska pistettä ei ole");
    const repaired = repairSlots(template, { variants: [{ headline: "Talven mallisto on kudottu Posiossa. Villa tulee suomalaisilta lampailta.", cta: "Katso", image_alt: `${"a".repeat(115)}. Toinen lause.` }] }) as { variants: Record<string, string>[] };
    expect(repaired.variants[0]!.headline).toBe("Talven mallisto on kudottu Posiossa.");
    expect(repaired.variants[0]!.image_alt).toBe(`${"a".repeat(115)}.`);
    expect(repaired.variants[0]!.cta).toBe("Katso");
    expect(repairSlots(template, "not json")).toBe("not json");
    // a single over-long sentence is left for the model's retry, and cut at a clause (else a word) only on the last attempt
    const long = "Keusote tarjoaa sosiaali- ja terveyspalvelut kuudessa kunnassa, lähellä jokaista asukasta joka päivä";
    expect((repairSlots(template, { variants: [{ headline: long }] }) as { variants: Record<string, string>[] }).variants[0]!.headline).toBe(long);
    const hard = (repairSlots(template, { variants: [{ headline: long }] }, true) as { variants: Record<string, string>[] }).variants[0]!.headline;
    expect(hard).toBe("Keusote tarjoaa sosiaali- ja terveyspalvelut kuudessa kunnassa");
    expect([...(repairSlots(template, { variants: [{ headline: long.replace(",", "") }] }, true) as { variants: Record<string, string>[] }).variants[0]!.headline!].length).toBeLessThanOrEqual(70);
  });

  it("derives a strict slot schema from the template", () => {
    const schema = slotSchema(loadTemplate("linkedin-carousel")) as { properties: { variants: { items: { required: string[]; properties: Record<string, unknown> } } } };
    expect(schema.properties.variants.items.required).toEqual(["cover", "claims", "closing"]);
    expect(schema.properties.variants.items.properties.claims).toMatchObject({ type: "array", minItems: 3, maxItems: 6 });
  });
});
