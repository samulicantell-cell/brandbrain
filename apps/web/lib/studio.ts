import type { Brain, CheckReport, SlotValues, Template, Variant } from "engine";
import { createHash } from "node:crypto";
import { loadEngine } from "./engine";
import { getStores } from "./stores";

export interface StoredVariant {
  id: string;
  variant: string;
  slots: SlotValues;
  report: CheckReport;
  html: string;
  pages: number;
}
export interface StudioRun {
  id: string;
  email: string;
  brainId: string;
  brainSlug: string;
  brainVersion: number;
  template: string;
  formatId: string;
  lang: "fi" | "sv" | "en";
  brief: string;
  channel?: string;
  writer: string;
  created_at: string;
  variants: StoredVariant[];
}

const brainCache = new Map<string, Promise<Brain>>();

/** Published brain (current version), cached per brain id + version. */
export async function publishedBrain(brainId: string): Promise<{ brain: Brain; version: number }> {
  const stores = await getStores();
  const row = await stores.brains.getBrain(brainId);
  if (row?.status !== "published") throw new Error("brain not published");
  const key = `${brainId}@${row.current_version}`;
  if (!brainCache.has(key)) brainCache.set(key, loadEngine().then((e) => e.loadPublished(brainId, stores, row.current_version)));
  return { brain: await brainCache.get(key)!, version: row.current_version };
}

function strip(v: Variant): StoredVariant {
  const { pngs, pdf, ...rest } = v;
  return { ...rest, report: scrubReport(rest.report), pages: pngs.length };
}

/** Findings carry transform functions; keep only data. */
export function scrubReport(r: CheckReport): CheckReport {
  return { ...r, findings: r.findings.map(({ apply, ...f }) => f) };
}

export async function createRun(input: { email: string; brainId: string; template: string; formatId: string; lang: StudioRun["lang"]; brief: string; channel?: string }): Promise<StudioRun> {
  const engine = await loadEngine();
  const stores = await getStores();
  const { brain, version } = await publishedBrain(input.brainId);
  const template = engine.loadTemplate(input.template, brain);
  if (!template.def.formats.some((f) => f.id === input.formatId)) throw new Error(`unknown format ${input.formatId}`);
  const gateway = new engine.LlmGateway({ telemetry: { log: (row) => stores.brains.logTelemetry(row) } });
  const writer = engine.writerFromEnv(gateway);
  // same input + same brain version → same slot texts (the render is deterministic), so the model is asked once
  const cacheKey = createHash("sha256").update(JSON.stringify({ brainId: input.brainId, version, template: input.template, lang: input.lang, brief: input.brief.trim(), channel: input.channel ?? "" })).digest("hex");
  const cachePath = `studio/writer-cache/${cacheKey}.json`;
  const cachedWriter: typeof writer = async (w) => {
    const hit = await stores.blobs.get(cachePath);
    if (hit) return JSON.parse(new TextDecoder().decode(hit)) as SlotValues[];
    const out = await writer(w);
    await stores.blobs.put(cachePath, JSON.stringify(out), "application/json");
    return out;
  };
  const variants = await engine.generate({ brain, template, formatId: input.formatId, brief: { text: input.brief, lang: input.lang, channel: input.channel }, writer: cachedWriter, gateway });
  const run: StudioRun = {
    id: engine.newId(24),
    email: input.email,
    brainId: input.brainId,
    brainSlug: brain.meta.name,
    brainVersion: version,
    template: input.template,
    formatId: input.formatId,
    lang: input.lang,
    brief: input.brief,
    channel: input.channel,
    writer: writer === engine.stubWriter ? "stub" : gateway.provider.name,
    created_at: new Date().toISOString(),
    variants: variants.map(strip),
  };
  await stores.brains.db.query("INSERT INTO briefs (id, brain_id, template, format, language, text, requester) VALUES ($1,$2,$3,$4,$5,$6,$7)", [run.id, input.brainId, input.template, input.formatId, input.lang, input.brief, input.email]);
  await saveRun(run);
  for (const v of variants) await saveOutputs(run.id, v.id, v.pngs, v.pdf);
  return run;
}

async function saveOutputs(runId: string, variantId: string, pngs: Buffer[], pdf?: Buffer) {
  const stores = await getStores();
  for (const [i, png] of pngs.entries()) await stores.blobs.put(`studio/${runId}/${variantId}-${i + 1}.png`, png, "image/png");
  if (pdf) await stores.blobs.put(`studio/${runId}/${variantId}.pdf`, pdf, "application/pdf");
}

export async function saveRun(run: StudioRun) {
  const stores = await getStores();
  await stores.blobs.put(`studio/${run.id}/run.json`, JSON.stringify(run), "application/json");
}

export async function getRun(id: string): Promise<StudioRun | null> {
  const stores = await getStores();
  const bytes = await stores.blobs.get(`studio/${id}/run.json`);
  return bytes ? (JSON.parse(new TextDecoder().decode(bytes)) as StudioRun) : null;
}

export async function getOutput(runId: string, variantId: string, page = 1, kind: "png" | "pdf" = "png"): Promise<Uint8Array | null> {
  const stores = await getStores();
  return stores.blobs.get(kind === "pdf" ? `studio/${runId}/${variantId}.pdf` : `studio/${runId}/${variantId}-${page}.png`);
}

/** Limited edits: text within slot limits, image swap/crop, variant switch. Re-checks and re-renders. */
export async function editVariant(run: StudioRun, variantId: string, patch: { slots?: SlotValues; variant?: string }): Promise<StoredVariant> {
  const engine = await loadEngine();
  const { brain } = await publishedBrain(run.brainId);
  const template: Template = engine.loadTemplate(run.template, brain);
  const current = run.variants.find((v) => v.id === variantId);
  if (!current) throw new Error("variant not found");
  const slots: SlotValues = { ...current.slots, ...(patch.slots ?? {}) };
  const errors = engine.validateSlots(template, slots);
  if (errors.length) throw new Error(errors.map((e) => `${e.slot}: ${e.message}`).join("; "));
  const variantCss = patch.variant ?? current.variant;
  if (!template.variants[variantCss]) throw new Error(`unknown variant ${variantCss}`);
  const pre = engine.check({ brain, lang: run.lang, texts: engine.slotTexts(slots), slots, template, formatId: run.formatId });
  for (const [k, v] of Object.entries(pre.fixedTexts)) engine.setText(slots, k, v);
  const built = engine.buildHtml({ template, formatId: run.formatId, variant: variantCss, slots, brain, lang: run.lang });
  const r = await engine.render(built, { pdf: template.def.export === "pdf" });
  const report = engine.check({ brain, lang: run.lang, texts: engine.slotTexts(slots), slots, template, formatId: run.formatId, layout: r.layout, fontSubstitutes: built.substitutes });
  const updated: StoredVariant = { id: variantId, variant: variantCss, slots, report: scrubReport(report), html: built.html, pages: r.pngs.length };
  run.variants = run.variants.map((v) => (v.id === variantId ? updated : v));
  await saveRun(run);
  await saveOutputs(run.id, variantId, r.pngs, r.pdf);
  return updated;
}

/** Decision → decisions table + learnings/ candidate on the brain (draft area). */
export async function logDecision(run: StudioRun, input: { variant: string; decision: "approve" | "edit" | "discard"; reason?: string; actor: string }) {
  const engine = await loadEngine();
  const stores = await getStores();
  const id = engine.newId(24);
  await stores.brains.db.query(
    "INSERT INTO decisions (id, brain_id, brief_id, variant, decision, reason, actor, payload) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)",
    [id, run.brainId, run.id, input.variant, input.decision, input.reason ?? null, input.actor, JSON.stringify({ template: run.template, format: run.formatId, lang: run.lang, brain_version: run.brainVersion })],
  );
  if (input.decision !== "approve" && input.reason) {
    const learning = { id: `${new Date().toISOString().slice(0, 10)}-${id.slice(0, 8)}`, observation: input.reason, kind: "rule", proposed: input.reason, date: new Date().toISOString().slice(0, 10), count: 1, promoted: false, source: { run: run.id, variant: input.variant, decision: input.decision } };
    await stores.blobs.put(`brains/${run.brainId}/learnings/${learning.id}.json`, `${JSON.stringify(learning, null, 2)}\n`, "application/json");
  }
  await stores.brains.db.query("INSERT INTO ledger (id, brain_id, kind, amount, note) VALUES ($1,$2,$3,$4,$5)", [engine.newId(24), run.brainId, `studio.${input.decision}`, 1, run.id]);
  return id;
}
