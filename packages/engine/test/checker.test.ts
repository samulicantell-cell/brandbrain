import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { type CheckContext, check, checkText, claimCandidates, localeFixes, slotTexts } from "../src/checker/index.ts";
import { loadBrain, loadTemplate } from "../src/index.ts";
import type { Brain, Language } from "../src/brain/types.ts";
import { writeMetrics } from "./metrics.ts";

const ROOT = resolve(import.meta.dirname, "../../..");
const brain = loadBrain(`${ROOT}/brains/brandbrain`);

interface FaultCase {
  id: string;
  lang: Language;
  texts: Record<string, string>;
  expect: string[];
  flags?: CheckContext["flags"];
  layout?: CheckContext["layout"];
  template?: string;
  formatId?: string;
  brain_logo_on_dark?: boolean;
}

function loadCases(): FaultCase[] {
  const dirs = [`${ROOT}/tests/checker/faults`, resolve(import.meta.dirname, "fixtures/faults")];
  const seen = new Map<string, FaultCase>();
  for (const d of dirs) {
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).filter((x) => x.endsWith(".json")).sort()) {
      const c = JSON.parse(readFileSync(join(d, f), "utf8")) as FaultCase;
      if (!seen.has(c.id)) seen.set(c.id, c);
    }
  }
  return [...seen.values()];
}

function run(c: FaultCase) {
  const b: Brain = c.brain_logo_on_dark ? { ...brain, meta: { ...brain.meta, logo: { ...brain.meta.logo, primary: "assets/logo.svg", on_dark: "assets/logo-dark.svg" } } } : brain;
  const template = c.template ? loadTemplate(c.template) : undefined;
  return check({ brain: b, lang: c.lang, texts: c.texts, flags: c.flags, layout: c.layout, template, formatId: c.formatId });
}

describe("checker seeded-fault suite", () => {
  const cases = loadCases();
  const faults = cases.filter((c) => c.expect.length);
  const cleans = cases.filter((c) => !c.expect.length);
  it("has at least 60 fault cases", () => {
    expect(faults.length).toBeGreaterThanOrEqual(60);
  });
  it("recall ≥ 95 % and false positives ≤ 5 %", () => {
    const missed: string[] = [];
    for (const c of faults) {
      const ids = new Set(run(c).findings.map((f) => f.id));
      if (!c.expect.every((e) => ids.has(e))) missed.push(`${c.id} expected ${c.expect.join("+")} got ${[...ids].join(",") || "nothing"}`);
    }
    const falsePositives: string[] = [];
    for (const c of cleans) {
      const r = run(c);
      if (r.findings.length) falsePositives.push(`${c.id}: ${r.findings.map((f) => `${f.id}(${f.severity})`).join(", ")}`);
    }
    const recall = (faults.length - missed.length) / faults.length;
    const fp = falsePositives.length / Math.max(1, cleans.length);
    writeMetrics(2, { checker_recall: recall, checker_false_positive: fp, checker_cases: cases.length });
    expect(missed, "missed faults").toEqual([]);
    expect(falsePositives, "false positives").toEqual([]);
    expect(recall).toBeGreaterThanOrEqual(0.95);
    expect(fp).toBeLessThanOrEqual(0.05);
  });
});

describe("checker rules", () => {
  it("locale fixes are idempotent", () => {
    const samples: [string, Language][] = [['Villaa 80% "lämmin" 8-16 2026-12-02 10000', "fi"], ['We say "warm" 17% 8-10', "en"], ['"varm" 1500000 5km', "sv"]];
    for (const [text, lang] of samples) {
      let cur = text;
      for (const fn of Object.values(localeFixes)) cur = fn(cur, lang) ?? cur;
      for (const fn of Object.values(localeFixes)) expect(fn(cur, lang), `${lang}: ${cur}`).toBeNull();
    }
  });
  it("composes autofixes in the right order: dates stay dates, phone numbers keep their hyphen, ranges get an en dash", () => {
    const fx = (t: string, lang: "fi" | "sv" | "en") => checkText({ t }, brain, lang).fixedTexts.t;
    expect(fx("Julkaisu 2026-12-02 Posiossa", "fi")).toBe("Julkaisu 2.12.2026 Posiossa");
    expect(fx("Launch on 12/02/2026", "en")).toBe("Launch on 2 December 2026");
    expect(fx("Soita 040-1234567", "fi")).toBe("Soita 040-1234567");
    expect(fx("Avoinna 8-16, villaa 80%", "fi")).toBe("Avoinna 8–16, villaa 80\u00a0%");
    expect(checkText({ t: "Tilaisuus 8.12.2026 klo 10.00–16.00" }, brain, "fi").blocks).toBe(0);
    expect(checkText({ t: "Thu 11 December 2026, 18.00" }, brain, "en").blocks).toBe(0);
  });
  it("check_text returns fixed texts and blocks unsourced numbers", () => {
    const r = checkText({ headline: 'Säästä 40% ajasta "heti"' }, brain, "fi");
    expect(r.blocks).toBe(1);
    expect(r.fixedTexts.headline).toBe("Säästä 40 % ajasta ”heti”");
  });
  it("extracts claim candidates deterministically", () => {
    expect(claimCandidates("The best tool: 90 s, 17 %", "en")).toEqual([
      { kind: "number", value: "90" }, { kind: "number", value: "17 %" }, { kind: "superlative", value: "best" },
    ]);
  });
  it("sourced numbers from facts/claims.json pass", () => {
    expect(checkText("A brand book page in about 90 seconds, 3 samples", brain, "en").blocks).toBe(0);
  });
  it("flattens list slots", () => {
    expect(slotTexts({ cover: "x", claims: [{ title: "a", body: "b" }], image: "placeholder", image_alt: "y" })).toEqual({ cover: "x", "claims[0].title": "a", "claims[0].body": "b" });
  });
});
