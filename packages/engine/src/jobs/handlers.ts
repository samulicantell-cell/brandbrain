/**
 * Job handlers shared by the worker and the web app's inline runner. Payloads are plain JSON; outputs go to the
 * blob store under builds/<buildId>/ and the brain store.
 */
import { importFolder } from "../brain/import.ts";
import { loadPublished, publish } from "../brain/publish.ts";
import type { Brain, Language } from "../brain/types.ts";
import { check, slotTexts } from "../checker/index.ts";
import type { Finding } from "../checker/types.ts";
import { type ExtractEvent, extract } from "../extraction/pipeline.ts";
import { LlmGateway } from "../llm/gateway.ts";
import { buildHtml } from "../renderer/html.ts";
import { render } from "../renderer/render.ts";
import type { Stores } from "../store/types.ts";
import { stubWriter, writerFromEnv } from "../studio/generate.ts";
import { loadTemplate, type SlotValues } from "../templates/index.ts";
import { plainBrain } from "./plain.ts";

export type JobHandler = (payload: Record<string, unknown>, stores: Stores) => Promise<Record<string, unknown>>;

export interface BuildProgress {
  buildId: string;
  url: string;
  status: "queued" | "running" | "done" | "failed";
  startedAt: string;
  events: (ExtractEvent & { at: number })[];
  agents: Record<"researcher" | "writer" | "designer" | "checker", { status: "waiting" | "working" | "done" | "failed" | "skipped"; line: string }>;
  teaser?: unknown;
  brainId?: string;
  version?: number;
  samples?: SampleOut[];
  error?: string;
  finishedAt?: string;
  timings?: { teaserMs: number; draftMs: number; samplesMs: number; totalMs: number };
}
export interface SampleOut {
  template: string;
  formatId: string;
  lang: Language;
  brief: string;
  withBrain: { blocks: number; warns: number; findings: Omit<Finding, "apply">[] };
  withoutBrain: { blocks: number; warns: number };
}

export const SAMPLE_TEMPLATES: { template: string; formatId: string }[] = [
  { template: "social-post", formatId: "4:5" },
  { template: "quote-card", formatId: "1:1" },
  { template: "ad-set", formatId: "1:1" },
];

export async function readProgress(stores: Stores, buildId: string): Promise<BuildProgress | null> {
  const b = await stores.blobs.get(`builds/${buildId}/progress.json`);
  return b ? (JSON.parse(new TextDecoder().decode(b)) as BuildProgress) : null;
}
const progressChains = new Map<string, Promise<void>>();
/** Serialised per build so progress writes never interleave. */
function writeProgress(stores: Stores, p: BuildProgress): Promise<void> {
  const snapshot = JSON.stringify(p);
  const next = (progressChains.get(p.buildId) ?? Promise.resolve()).then(() => stores.blobs.put(`builds/${p.buildId}/progress.json`, snapshot, "application/json")).catch(() => undefined);
  progressChains.set(p.buildId, next);
  return next;
}

/** Deterministic shortening for a text that did not fit: first clause, else the first ~60 % of the words. */
export function shortenText(text: string): string {
  const clause = text.split(/[,;:–—(]/)[0]!.trim();
  if (clause.length >= 8 && clause.length < text.length) return clause.replace(/[.!?]$/, "");
  const words = text.split(/\s+/);
  return words.slice(0, Math.max(2, Math.ceil(words.length * 0.6))).join(" ").replace(/[,.;:!?]$/, "");
}

/** The brief for the samples comes from the site itself (one-line brand), never from a model. */
export function sampleBrief(brain: Brain): string {
  const line = brain.brandMd.split("\n").find((l) => l.trim() && !l.startsWith("#"))?.trim() ?? brain.meta.display_name;
  return line.replace(/\s+/g, " ").slice(0, 300);
}

/** Render the three sample assets with the brain and the same brief without the brain. */
export async function renderSamples(brain: Brain, stores: Stores, buildId: string, lang: Language): Promise<SampleOut[]> {
  const plain = plainBrain();
  const gateway = new LlmGateway({ telemetry: { log: (row) => stores.brains.logTelemetry(row) } });
  const writer = writerFromEnv(gateway);
  const out: SampleOut[] = [];
  const brief = { text: sampleBrief(brain), lang, channel: "Instagram" };
  for (const [i, s] of SAMPLE_TEMPLATES.entries()) {
    const template = loadTemplate(s.template, brain);
    // the Writer gets one retry with the checker's findings; then the deterministic stub takes over
    let slots: SlotValues | undefined;
    let feedback = "";
    for (let attempt = 0; attempt < 2 && !slots; attempt++) {
      // a writer that cannot satisfy the slot schema (after the gateway's retries) is a failed attempt, not a failed build
      const written = await writer({ brain, template, brief: feedback ? { ...brief, text: `${brief.text}\n\nChecker feedback on the previous attempt (fix these): ${feedback}` } : brief, n: 3 }).catch((e: Error) => {
        process.stderr.write(`[samples] writer failed for ${brain.meta.name}/${s.template}: ${e.message.split("\n")[0]}\n`);
        return [] as SlotValues[];
      });
      const cand = written.find((w) => !check({ brain, lang, texts: slotTexts(w), slots: w, template, formatId: s.formatId }).blocks) ?? written[0];
      if (!cand) break;
      const pre = check({ brain, lang, texts: slotTexts(cand), slots: cand, template, formatId: s.formatId });
      if (!pre.blocks || writer === stubWriter) slots = cand;
      else feedback = pre.findings.filter((f) => f.severity === "block").map((f) => `${f.location}: ${f.message}`).join("; ");
    }
    if (!slots) slots = (await stubWriter({ brain, template, brief, n: 1 }))[0]!;
    // text autofixes first, then render + full check
    const pre = check({ brain, lang, texts: slotTexts(slots), slots, template, formatId: s.formatId });
    for (const [k, v] of Object.entries(pre.fixedTexts)) if (typeof slots[k] === "string") slots[k] = v;
    let withB = buildHtml({ template, formatId: s.formatId, variant: "a", slots, brain, lang });
    let r1 = await render(withB);
    let rep1 = check({ brain, lang, texts: slotTexts(slots), slots, template, formatId: s.formatId, layout: r1.layout, fontSubstitutes: withB.substitutes });
    // layout blocks (too many lines / overflow in a wide font): shorten the offending text once and re-render
    const layoutBlocks = rep1.findings.filter((f) => f.severity === "block" && /^layout\.(lines|overflow)$/.test(f.id) && typeof slots[f.location] === "string");
    if (layoutBlocks.length) {
      for (const f of layoutBlocks) {
        const shorter = shortenText(slots[f.location] as string);
        // a shortened text must still pass the text rules (a cut can expose a number); otherwise the brand name
        slots[f.location] = check({ brain, lang, texts: { t: shorter }, template, formatId: s.formatId }).blocks ? brain.meta.display_name : shorter;
      }
      withB = buildHtml({ template, formatId: s.formatId, variant: "a", slots, brain, lang });
      r1 = await render(withB);
      rep1 = check({ brain, lang, texts: slotTexts(slots), slots, template, formatId: s.formatId, layout: r1.layout, fontSubstitutes: withB.substitutes });
    }
    const withoutB = buildHtml({ template: loadTemplate(s.template), formatId: s.formatId, variant: "a", slots, brain: plain, lang });
    const r2 = await render(withoutB);
    const rep2 = check({ brain: plain, lang, texts: slotTexts(slots), slots, template, formatId: s.formatId, layout: r2.layout });
    await stores.blobs.put(`builds/${buildId}/sample-${i + 1}-brain.png`, r1.pngs[0]!, "image/png");
    await stores.blobs.put(`builds/${buildId}/sample-${i + 1}-plain.png`, r2.pngs[0]!, "image/png");
    out.push({ template: s.template, formatId: s.formatId, lang, brief: brief.text, withBrain: { blocks: rep1.blocks, warns: rep1.warns, findings: rep1.findings.map(({ apply, ...f }) => f) }, withoutBrain: { blocks: rep2.blocks, warns: rep2.warns } });
  }
  return out;
}

const AGENT_LINES = {
  researcher: (e: ExtractEvent, p: BuildProgress) => (e.stage === "crawl" ? `Reading page ${e.pages}: ${new URL(e.url).pathname}` : e.stage === "model" && e.role === "researcher" ? (e.status === "ok" ? "Offers, claims with sources, names" : e.status === "skipped" ? "No model key: claims need a human" : "Model call failed; deterministic values kept") : p.agents.researcher.line),
  designer: (e: ExtractEvent, p: BuildProgress) => (e.stage === "teaser" ? `Colours, fonts and logo found${e.teaser.fonts ? ` · ${e.teaser.fonts.heading}` : ""}` : e.stage === "model" && e.role === "designer" ? (e.status === "ok" ? "Colour roles, type roles, two distinctive assets" : e.status === "skipped" ? "Roles from the site's own CSS" : "Model call failed; roles from CSS") : p.agents.designer.line),
  writer: (e: ExtractEvent, p: BuildProgress) => (e.stage === "model" && e.role === "writer" ? (e.status === "ok" ? "Voice examples from the site's own sentences" : e.status === "skipped" ? "No model key: voice needs a human" : "Model call failed") : p.agents.writer.line),
  checker: (e: ExtractEvent, p: BuildProgress) => (e.stage === "model" && e.role === "checker" ? (e.status === "ok" ? "Confidence per field, open points" : "Confidence from the deterministic pass") : e.stage === "done" ? "Checking the page and three samples" : p.agents.checker.line),
};

export const handlers: Record<string, JobHandler> = {
  ping: async (payload) => ({ pong: true, echo: payload }),

  /** URL → draft brain → published v1 → three checked samples. Progress in builds/<id>/progress.json. */
  build: async (payload, stores) => {
    const p = payload as { buildId: string; url: string; email?: string; allowLocalhost?: boolean; lang?: Language };
    const t0 = Date.now();
    const progress: BuildProgress = {
      buildId: p.buildId, url: p.url, status: "running", startedAt: new Date().toISOString(), events: [],
      agents: { researcher: { status: "working", line: "Reading the site" }, writer: { status: "waiting", line: "Waiting" }, designer: { status: "waiting", line: "Waiting" }, checker: { status: "waiting", line: "Waiting" } },
    };
    await writeProgress(stores, progress);
    let teaserMs = 0;
    let draftMs = 0;
    try {
      const gateway = new LlmGateway({ telemetry: { log: (row) => stores.brains.logTelemetry(row) } });
      const r = await extract(p.url, {
        gateway, allowLocalhost: p.allowLocalhost ?? process.env.BB_ALLOW_LOCALHOST === "1", brainId: undefined,
        onProgress: (e) => {
          progress.events.push({ ...e, at: Date.now() - t0 });
          if (e.stage === "teaser") {
            teaserMs = e.teaser.elapsedMs;
            progress.teaser = e.teaser;
            progress.agents.designer = { status: "done", line: AGENT_LINES.designer(e, progress) };
            progress.agents.researcher = { status: "working", line: `${progress.events.filter((x) => x.stage === "crawl").length} pages read` };
            progress.agents.writer = { status: "working", line: "Reading the site's own sentences" };
          } else if (e.stage === "crawl") progress.agents.researcher.line = AGENT_LINES.researcher(e, progress);
          else if (e.stage === "model") {
            const role = e.role as keyof BuildProgress["agents"];
            progress.agents[role] = { status: e.status === "ok" ? "done" : e.status === "skipped" ? "skipped" : "failed", line: AGENT_LINES[role](e, progress) };
          } else if (e.stage === "done") {
            draftMs = e.elapsedMs;
            progress.agents.checker = { status: "working", line: AGENT_LINES.checker(e, progress) };
          }
          void writeProgress(stores, progress);
        },
      });
      // one brain per domain: a brain for the same domain built within 7 days is reused by the API before enqueueing.
      // A slug already taken (older build, or a deletion tombstone) gets a numeric suffix: the deleted data stays gone.
      let slug = r.brain.meta.name;
      for (let n = 2; await stores.brains.getBrainBySlug(slug); n++) slug = `${r.brain.meta.name}-${n}`;
      if (slug !== r.brain.meta.name) {
        r.brain.meta = { ...r.brain.meta, name: slug };
        r.brain.slug = slug;
        r.brain.files.set("meta.json", new TextEncoder().encode(`${JSON.stringify(r.brain.meta, null, 2)}\n`));
      }
      r.brain.meta = { ...r.brain.meta, verified: false };
      if (p.email) r.brain.meta = { ...r.brain.meta, owner_email: p.email };
      const pub = await publish(r.brain, stores);
      await stores.brains.updateBrain(pub.id, { domain: r.brain.meta.domain ?? null, owner_email: p.email ?? null });
      if (p.email) await stores.brains.db.query("UPDATE accounts SET brains_used = brains_used + 1 WHERE email=$1", [p.email]);
      progress.brainId = pub.id;
      progress.version = pub.version;
      const tS = Date.now();
      const brain = await loadPublished(pub.id, stores, pub.version);
      progress.samples = await renderSamples(brain, stores, p.buildId, p.lang ?? brain.meta.languages[0] ?? "en");
      const samplesMs = Date.now() - tS;
      const blocks = progress.samples.reduce((n, s) => n + s.withBrain.blocks, 0);
      progress.agents.checker = { status: "done", line: blocks ? `${blocks} block(s) on samples` : "Page and three samples: no blocks" };
      progress.status = "done";
      progress.finishedAt = new Date().toISOString();
      progress.timings = { teaserMs, draftMs, samplesMs, totalMs: Date.now() - t0 };
      await writeProgress(stores, progress);
      return { brainId: pub.id, version: pub.version, totalMs: progress.timings.totalMs, sampleBlocks: blocks };
    } catch (e) {
      progress.status = "failed";
      progress.error = (e as Error).message;
      progress.finishedAt = new Date().toISOString();
      for (const k of Object.keys(progress.agents) as (keyof BuildProgress["agents"])[]) if (progress.agents[k].status === "working") progress.agents[k] = { status: "failed", line: progress.error };
      await writeProgress(stores, progress);
      throw e;
    }
  },

  /** Render + check one piece for a published brain; outputs go to blobs renders/<key>. */
  render: async (payload, stores) => {
    const p = payload as { brainId: string; template: string; formatId: string; variant?: string; lang: Language; slots: Record<string, unknown>; key: string; pdf?: boolean };
    const brain = await loadPublished(p.brainId, stores);
    const template = loadTemplate(p.template, brain);
    const built = buildHtml({ template, formatId: p.formatId, variant: p.variant, slots: p.slots, brain, lang: p.lang });
    const r = await render(built, { pdf: p.pdf ?? template.def.export === "pdf" });
    for (const [i, png] of r.pngs.entries()) await stores.blobs.put(`renders/${p.key}-${i + 1}.png`, png, "image/png");
    if (r.pdf) await stores.blobs.put(`renders/${p.key}.pdf`, r.pdf, "application/pdf");
    const report = check({ brain, lang: p.lang, texts: slotTexts(p.slots), slots: p.slots, template, formatId: p.formatId, layout: r.layout, fontSubstitutes: built.substitutes });
    return { pages: r.pngs.length, blocks: report.blocks, warns: report.warns, findings: report.findings.map(({ apply, ...f }) => f) };
  },

  /**
   * Owner deletion: the brain row stays as a tombstone (status deleted, no content), versions, builds, Studio runs,
   * learnings and share/MCP access go; the audit row written at request time is kept.
   */
  deletion: async (payload, stores) => {
    const p = payload as { brainId: string; requestedBy: string; requestedAt: string };
    const row = await stores.brains.getBrain(p.brainId);
    if (!row) return { deleted: false, reason: "not found" };
    const buildId = (row.meta as { build_id?: string }).build_id;
    await stores.blobs.delete(`brains/${p.brainId}`);
    if (buildId) await stores.blobs.delete(`builds/${buildId}`);
    const runs = await stores.brains.db.query<{ id: string }>("SELECT id FROM briefs WHERE brain_id=$1", [p.brainId]);
    for (const r of runs) await stores.blobs.delete(`studio/${r.id}`);
    await stores.brains.db.query("DELETE FROM brain_versions WHERE brain_id=$1", [p.brainId]);
    await stores.brains.db.query("DELETE FROM briefs WHERE brain_id=$1", [p.brainId]);
    await stores.brains.db.query("DELETE FROM verifications WHERE brain_id=$1", [p.brainId]);
    await stores.brains.updateBrain(p.brainId, { status: "deleted", display_name: "deleted", domain: null, owner_email: null, verified: false, current_version: 0, meta: { deleted_at: new Date().toISOString() } });
    await stores.brains.db.query("INSERT INTO audit (id, action, subject, actor) VALUES ($1,'deletion.completed',$2,$3)", [`${p.brainId.slice(0, 20)}-del-${Date.now().toString(36)}`, p.brainId, p.requestedBy]);
    return { deleted: true, versions: true, builds: Boolean(buildId), studio_runs: runs.length };
  },

  /** Import a brain folder from disk (dev/admin use). */
  import: async (payload, stores) => {
    const { brain, proposals } = importFolder(String(payload.dir));
    const r = await publish(brain, stores);
    return { id: r.id, version: r.version, proposals };
  },
};

/** Run one queued job (shared by the worker loop and the web inline runner). */
export async function runJob(stores: Stores, kinds?: string[]): Promise<boolean> {
  const job = await stores.brains.claimJob(kinds ?? Object.keys(handlers));
  if (!job) return false;
  const handler = handlers[job.kind];
  try {
    if (!handler) throw new Error(`no handler for ${job.kind}`);
    const result = await handler(job.payload, stores);
    await stores.brains.finishJob(job.id, result);
  } catch (e) {
    await stores.brains.finishJob(job.id, null, (e as Error).message);
  }
  return true;
}
