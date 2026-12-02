import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  addLearning, attachGenerated, coreHash, exportZip, hardRules, importFolder, importZip, loadBrain, loadPublished,
  promoteLearnings, publish, tokensToCss, unzipFiles, validateBrain, zipFiles, colorRoles, generateSkillMd,
} from "../src/brain/index.ts";
import { createStores } from "../src/store/index.ts";

const ROOT = resolve(import.meta.dirname, "../../..");
const td = new TextDecoder();

describe("brain format", () => {
  it("loads and validates halla", () => {
    const brain = loadBrain(`${ROOT}/brains/halla`);
    expect(hardRules(brain.brandMd)).toHaveLength(10);
    const v = validateBrain(brain);
    expect(v.errors).toEqual([]);
    expect(colorRoles(brain.tokens)).toEqual({ background: "#F3EFE6", text: "#141413", accent: "#1F3D2E", action: "#D9552B" });
    expect(tokensToCss(brain.tokens)).toContain("--bb-color-role-action: #D9552B;");
    expect(tokensToCss(brain.tokens)).toContain("--bb-typography-scale-xl: 32px;");
  });
  it("rejects a brand.md with too few hard rules or too many lines", () => {
    const brain = loadBrain(`${ROOT}/brains/halla`);
    brain.brandMd = brain.brandMd.replace(/^10\. .*$/m, "");
    expect(validateBrain(brain).errors.join()).toMatch(/hard rules/);
    brain.brandMd = `${brain.brandMd}\n${"x\n".repeat(200)}`;
    expect(validateBrain(brain).errors.join()).toMatch(/lines/);
  });
  it("generates SKILL.md with frontmatter and module paths", () => {
    const brain = attachGenerated(loadBrain(`${ROOT}/brains/halla`));
    const skill = td.decode(brain.files.get("SKILL.md"));
    expect(skill).toMatch(/^---\nname: halla-brand\ndescription: "/);
    expect(skill).toContain("`voice/fi.md`");
    expect(generateSkillMd(brain, "references/")).toContain("`references/voice/fi.md`");
  });
  it("zips deterministically", () => {
    const brain = loadBrain(`${ROOT}/brains/halla`);
    const a = zipFiles(brain.files);
    const b = zipFiles(new Map([...brain.files].reverse()));
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
    expect([...unzipFiles(a).keys()]).toEqual([...brain.files.keys()].sort());
  });
  it("publishes immutable versions and round-trips through a fresh store", async () => {
    const a = await createStores({ kind: "memory" });
    const b = await createStores({ kind: "memory" });
    const brain = importFolder(`${ROOT}/brains/halla`).brain;
    const hash = coreHash(brain);
    const r1 = await publish(brain, a);
    expect(r1.version).toBe(1);
    const r2 = await publish(brain, a);
    expect(r2.version).toBe(2);
    expect((await a.brains.listVersions(r1.id)).map((v) => v.core_hash)).toEqual([hash, hash]);
    const zip = await exportZip(r1.id, a, 1);
    const imported = await importZip(zip, b);
    const back = await loadPublished(imported.id, b);
    expect(back.brandMd).toBe(brain.brandMd);
    expect(Buffer.from(back.files.get("tokens.json")!).equals(Buffer.from(brain.files.get("tokens.json")!))).toBe(true);
    expect(back.meta.status).toBe("published");
    await a.close();
    await b.close();
  });
  it("imports hand-written brains (kulps, adalyon) into a valid canonical brain", () => {
    for (const slug of ["kulps", "adalyon"]) {
      const { brain, mode } = importFolder(`${ROOT}/brains/${slug}`);
      expect(mode).toBe("handwritten");
      const v = validateBrain(brain);
      expect(v.errors, slug).toEqual([]);
      expect(brain.meta.confidence.claims).toBe("low");
      expect(brain.files.has("source/brand.md") || brain.files.has("source/CLAUDE.md")).toBe(true);
    }
    const kulps = importFolder(`${ROOT}/brains/kulps`).brain;
    expect(Object.keys(kulps.tokens.color as object)).toContain("musta");
    expect(kulps.voice.fi).toContain("Tule kannustamaan");
  });
  it("promotes a learning only on the second observation and when regression passes", async () => {
    const brain = loadBrain(`${ROOT}/brains/halla`);
    addLearning(brain, { observation: "Used 'revolutionary' in a headline", kind: "term", proposed: "revolutionary" });
    expect(await promoteLearnings(brain, () => true)).toHaveLength(0);
    addLearning(brain, { observation: "used 'revolutionary' in a headline", kind: "term", proposed: "revolutionary" });
    const promoted = await promoteLearnings(brain, () => true);
    expect(promoted).toHaveLength(1);
    expect(brain.terms?.banned).toContain("revolutionary");
    expect(td.decode(brain.files.get("CHANGELOG.md"))).toMatch(/Promoted learning/);
    // a rule that breaks regression is rolled back
    addLearning(brain, { observation: "Headline shouted", kind: "rule", proposed: "No shouting." });
    addLearning(brain, { observation: "headline shouted", kind: "rule", proposed: "No shouting." });
    const before = brain.brandMd;
    expect(await promoteLearnings(brain, () => false)).toHaveLength(0);
    expect(brain.brandMd).toBe(before);
    expect(await promoteLearnings(brain, () => true)).toHaveLength(1);
    expect(hardRules(brain.brandMd)).toHaveLength(11);
  });
});
