#!/usr/bin/env node
/**
 * Golden-set run: URL → draft brain for every snapshot in tests/golden/sites/ (served offline) and, when that folder
 * is empty, for the synthetic fixture sites in packages/engine/test/fixtures/sites/. Writes out/metrics/phase-4.json:
 * accuracy against truth.json (logo, primary colour, fonts), teaser and draft p90, cost per brain from telemetry.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LlmGateway, closeBrowser, createStores, extract, publish, loadPublished, quoteInText, renderSamples, validateBrain } from "../packages/engine/src/index.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GOLDEN = join(ROOT, "tests/golden/sites");
const SYNTH = join(ROOT, "packages/engine/test/fixtures/sites");
const OUT = join(ROOT, "out/golden");
const TYPES: Record<string, string> = { html: "text/html; charset=utf-8", css: "text/css", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", txt: "text/plain", json: "application/json", woff2: "font/woff2", woff: "font/woff", ico: "image/x-icon" };

interface Site { id: string; dir: string; kind: "golden" | "synthetic"; domain?: string }
interface Manifest { url: string; pages: { url: string; file: string }[]; assets: { url: string; file: string; type: string }[] }

function sites(): Site[] {
  const golden = existsSync(GOLDEN) ? readdirSync(GOLDEN).filter((d) => existsSync(join(GOLDEN, d, "manifest.json"))).map((d) => ({ id: d, dir: join(GOLDEN, d), kind: "golden" as const, domain: d })) : [];
  // synthetic fixture sites always run: their truth.json is ground truth by construction, so the accuracy threshold
  // is measurable before a human has verified the golden drafts (which are reported separately as draft_truth_accuracy)
  return [...golden, ...readdirSync(SYNTH).sort().map((d) => ({ id: d, dir: join(SYNTH, d), kind: "synthetic" as const }))];
}

/** Serve a site folder. Golden snapshots are served by manifest (original path → saved file); synthetic sites by path. */
async function serve(site: Site) {
  const manifest = site.kind === "golden" ? (JSON.parse(readFileSync(join(site.dir, "manifest.json"), "utf8")) as Manifest) : null;
  const byPath = new Map<string, { file: string; type?: string }>();
  if (manifest) {
    for (const p of manifest.pages) byPath.set(new URL(p.url).pathname.replace(/\/$/, "") || "/", { file: p.file });
    if (!byPath.has("/")) byPath.set("/", { file: "index.html" });
    for (const a of manifest.assets) byPath.set(new URL(a.url).pathname + new URL(a.url).search, { file: a.file, type: a.type });
    if (existsSync(join(site.dir, "robots.txt"))) byPath.set("/robots.txt", { file: "robots.txt", type: "text/plain" });
  }
  const server = createServer((req, res) => {
    const u = new URL(req.url ?? "/", "http://x");
    let entry: { file: string; type?: string } | undefined;
    if (manifest) entry = byPath.get(u.pathname + u.search) ?? byPath.get(u.pathname.replace(/\/$/, "") || "/");
    else {
      const rel = u.pathname === "/" ? "index.html" : u.pathname.slice(1);
      if (existsSync(join(site.dir, rel))) entry = { file: rel };
    }
    if (!entry || !existsSync(join(site.dir, entry.file))) {
      res.writeHead(404);
      res.end();
      return;
    }
    const ext = entry.file.split(".").pop() ?? "";
    res.writeHead(200, { "content-type": entry.type || TYPES[ext] || "application/octet-stream" });
    res.end(readFileSync(join(site.dir, entry.file)));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as { port: number }).port;
  return { url: `http://127.0.0.1:${port}/`, close: () => new Promise<void>((r) => server.close(() => r())) };
}

const p90 = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil(0.9 * xs.length) - 1)]! : 0);

const list = sites();
if (!list.length) {
  console.error("no sites to run");
  process.exit(1);
}
const stores = await createStores({ kind: "memory" });
const gateway = new LlmGateway({ telemetry: { log: (row) => stores.brains.logTelemetry(row) } });
mkdirSync(OUT, { recursive: true });
let checks = 0;
let correct = 0;
let draftChecks = 0;
let draftCorrect = 0;
let claimsTotal = 0;
let claimsSourced = 0;
const teaser: number[] = [];
const draft: number[] = [];
const costs: number[] = [];
const pageTimes: number[] = [];
let sampleBlocks = 0;
const rows: string[] = [];
for (const site of list) {
  const s = await serve(site);
  try {
    const t0 = Date.now();
    const r = await extract(s.url, { allowLocalhost: true, gateway, brainId: site.id.replace(/[^a-z0-9-]/g, "-"), aliases: site.domain ? [site.domain, `www.${site.domain}`] : [], retrievedAt: new Date().toISOString().slice(0, 10) });
    teaser.push(r.timings.teaserMs / 1000);
    draft.push((Date.now() - t0) / 1000);
    const pageText = new Map(r.deterministic.pages.map((p) => [p.url, [p.title, p.description, ...p.h1, ...p.h2, ...p.paragraphs].join("\n")]));
    let siteSourced = 0;
    for (const c of r.brain.claims) {
      claimsTotal++;
      if (c.source_url && pageText.has(c.source_url) && quoteInText(c.quote ?? "", pageText.get(c.source_url)!)) siteSourced++;
    }
    claimsSourced += siteSourced;
    const v = validateBrain(r.brain);
    // brand book page = draft + three checked samples (with and without the brain)
    const pub = await publish(r.brain, stores);
    const published = await loadPublished(pub.id, stores, pub.version);
    const samples = await renderSamples(published, stores, `golden-${site.id}`, published.meta.languages[0] ?? "en");
    sampleBlocks += samples.reduce((n, x) => n + x.withBrain.blocks, 0);
    // cost per brain: every model call made for this brain, extraction roles and the sample writer alike
    const tel = await stores.brains.telemetry({ brain_id: r.brain.meta.name });
    costs.push(tel.reduce((n, t) => n + Number(t.cost_eur), 0));
    pageTimes.push((Date.now() - t0) / 1000);
    const draftTruth = join(ROOT, "packages/engine/test/fixtures/golden-truth", `${site.id}.json`);
    const truthFile = existsSync(join(site.dir, "truth.json")) ? join(site.dir, "truth.json") : draftTruth;
    let acc = "no truth";
    if (existsSync(truthFile)) {
      // an unverified draft (verified: false) is reported but does not count towards the threshold
      const verified = truthFile !== draftTruth || (JSON.parse(readFileSync(truthFile, "utf8")) as { verified?: boolean }).verified === true;
      const truth = JSON.parse(readFileSync(truthFile, "utf8")) as { logo?: string | null; primary?: string | null; fonts?: { heading: string | null; body: string | null } | null };
      const results: [string, boolean][] = [];
      if (truth.logo) results.push(["logo", truth.logo === "inline-svg" ? r.teaser.logo?.kind === "svg" : Boolean(r.teaser.logo?.url.endsWith(truth.logo))]);
      if (truth.primary) results.push(["colour", r.teaser.colors?.accent?.toUpperCase() === truth.primary.toUpperCase()]);
      // font families compare by name stem: "Futura" ≙ "futura-pt", "SupercellText-Medium" ≙ "Supercell Text"
      const stem = (f: string | null | undefined) => (f ?? "").toLowerCase().replace(/(-|\s)?(regular|medium|bold|light|book|heavy|black|thin|italic|pro|std|web|ll|pt|vf)\b/g, "").replace(/[^a-z]/g, "");
      const sameFont = (a: string | null | undefined, b: string | null | undefined) => Boolean(a && b) && (stem(a) === stem(b) || stem(a).startsWith(stem(b)) || stem(b).startsWith(stem(a)));
      if (truth.fonts?.heading) results.push(["fonts", sameFont(r.teaser.fonts?.heading, truth.fonts.heading) && sameFont(r.teaser.fonts?.body, truth.fonts.body ?? truth.fonts.heading)]);
      for (const [, ok] of results) {
        if (verified) {
          checks++;
          if (ok) correct++;
        } else {
          draftChecks++;
          if (ok) draftCorrect++;
        }
      }
      acc = `${verified ? "" : "draft "}${results.map(([k, ok]) => `${ok ? "✓" : "✗"}${k}`).join(" ")}`;
    }
    const dir = join(OUT, site.id);
    for (const [path, bytes] of r.brain.files) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), bytes);
    }
    // model log per site: what the roles returned, what the post-filters dropped and why a role failed
    if (r.model) writeFileSync(join(dir, "model-log.json"), `${JSON.stringify({ errors: r.model.errors, dropped: r.model.dropped, claims: r.brain.claims.length, offers: r.model.researcher?.offers.length ?? null, voice: r.model.writer?.voice.length ?? null, telemetry: tel.map((t) => ({ purpose: t.purpose, model: t.model, ok: t.ok, error: t.error, cost_eur: Number(t.cost_eur), duration_ms: t.duration_ms })) }, null, 2)}\n`);
    rows.push(`${site.kind === "golden" ? "G" : "S"} ${site.id.padEnd(24)} pages ${String(r.crawl.pages.length).padStart(2)} teaser ${r.teaser.elapsedMs}ms page ${Date.now() - t0}ms claims ${r.brain.claims.length} (${siteSourced} quoted) ${acc} ${v.ok ? "valid" : `INVALID: ${v.errors[0]}`}${r.model?.errors.length ? ` model: ${r.model.errors.length} role(s) failed [${r.model.errors.join(" | ")}]` : ""}`);
  } catch (e) {
    rows.push(`${site.id}: FAILED ${(e as Error).message}`);
  } finally {
    await s.close();
  }
}
await closeBrowser();
await stores.close();
console.log(rows.join("\n"));
const metricsDir = join(ROOT, "out/metrics");
mkdirSync(metricsDir, { recursive: true });
const file = join(metricsDir, "phase-4.json");
const prev = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>) : {};
const metrics = {
  ...prev,
  golden_sites: list.filter((s) => s.kind === "golden").length,
  synthetic_sites: list.filter((s) => s.kind === "synthetic").length,
  logo_colour_font_accuracy: checks ? Number((correct / checks).toFixed(3)) : (prev.logo_colour_font_accuracy ?? 0),
  draft_truth_accuracy: draftChecks ? Number((draftCorrect / draftChecks).toFixed(3)) : null,
  draft_truth_checks: draftChecks,
  // with no model the pipeline keeps no claims; the value then comes from the fixture-model extraction test
  claims_with_source: claimsTotal ? claimsSourced / claimsTotal : (prev.claims_with_source ?? 0),
  claims_measured_here: claimsTotal,
  teaser_seconds_p90: Number(p90(teaser).toFixed(2)),
  draft_seconds_p90: Number(p90(draft).toFixed(2)),
  cost_eur_per_brain_max: Number(Math.max(0, ...costs).toFixed(4)),
  cost_eur_per_brain_median: Number((costs.length ? [...costs].sort((a, b) => a - b)[Math.floor((costs.length - 1) / 2)]! : 0).toFixed(4)),
  model_provider: gateway.provider.name,
  note: `${list.some((x) => x.kind === "golden") ? "golden snapshots + synthetic fixture sites" : "synthetic fixture sites (tests/golden/sites is empty)"}; model provider ${gateway.provider.name}${gateway.provider.name === "fixture" ? " (no recordings: model roles skipped, cost ≈ 0)" : ""}`,
  measured_at: new Date().toISOString(),
};
writeFileSync(file, `${JSON.stringify(metrics, null, 2)}\n`);
const file5 = join(metricsDir, "phase-5.json");
const prev5 = existsSync(file5) ? (JSON.parse(readFileSync(file5, "utf8")) as Record<string, unknown>) : {};
writeFileSync(file5, `${JSON.stringify({ ...prev5, page_seconds_p90: Number(p90(pageTimes).toFixed(2)), checker_blocks: sampleBlocks, page_sites: list.length, note: metrics.note, measured_at: new Date().toISOString() }, null, 2)}\n`);
console.log(`metrics → ${file} and ${file5} (page p90 ${p90(pageTimes).toFixed(2)} s, sample blocks ${sampleBlocks})`);
if (rows.some((r) => r.includes("FAILED") || r.includes("INVALID"))) process.exit(1);
