#!/usr/bin/env node
/**
 * Draft golden-set ground truth from the brand's public guideline PDF (group A).
 *   node scripts/draft-truth.ts [domain…]        (default: every snapshot without a verified truth)
 * For each snapshot: find guideline PDF links in the saved pages (or a `guideline_url` in an existing truth/draft),
 * download the PDF, read colours and font names (packages/engine guideline pass), pick the logo file from the
 * snapshot's own logo candidates, and write a draft (verified: false, PDF URL as source) to
 * packages/engine/test/fixtures/golden-truth/<domain>.json. tests/golden is human-owned: a human checks the draft,
 * moves it to tests/golden/sites/<domain>/truth.json and sets verified: true. run-golden reads the canonical file
 * first, then the draft.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assertPublicUrl, deterministicPass, parseGuideline } from "../packages/engine/src/index.ts";
import type { CrawlResult } from "../packages/engine/src/index.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GOLDEN = join(ROOT, "tests/golden/sites");
const DRAFTS = join(ROOT, "packages/engine/test/fixtures/golden-truth");
const GUIDE = /(ohje|ohjeist|brand|br[aä]ndi|graaf|graf|visu|ilme|manual|profil|guideline|identity|tunnus|k[aä]sikirja|kirja)/i;
const NOISE = /(hakemus|lomake|asiakas|maksa|hulevesi|tietosuoja|privacy|saavutett|palvelu|sdb|safety|hinnasto|sopimus|s[aä][aä]nn[oö]t|esite|vuosi|raportti|strategia|hallinto)/i;

const args = process.argv.slice(2);
const targets = args.length ? args : readdirSync(GOLDEN).filter((d) => existsSync(join(GOLDEN, d, "manifest.json")));

function guidelineLinks(dir: string): string[] {
  const files = ["index.html", ...(existsSync(join(dir, "pages")) ? readdirSync(join(dir, "pages")).map((f) => `pages/${f}`) : [])];
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as { pages: { url: string; file: string }[] };
  const out = new Map<string, number>();
  for (const f of files) {
    if (!existsSync(join(dir, f))) continue;
    const base = manifest.pages.find((p) => p.file === f)?.url ?? manifest.pages[0]?.url ?? "https://x/";
    const html = readFileSync(join(dir, f), "utf8");
    for (const m of html.matchAll(/href=["']([^"']+\.pdf)(?:[?#][^"']*)?["']/gi)) {
      try {
        const u = new URL(m[1]!, base).href;
        if (!GUIDE.test(u) || NOISE.test(u)) continue;
        out.set(u, (out.get(u) ?? 0) + (/(graaf|graf|brand|br[aä]ndi|visu|ilme|identity|k[aä]sikirja|profil)/i.test(u) ? 3 : 1));
      } catch {}
    }
  }
  return [...out.entries()].sort((a, b) => b[1] - a[1]).map(([u]) => u);
}

let drafted = 0;
for (const domain of targets) {
  const dir = join(GOLDEN, domain);
  const canonical = join(dir, "truth.json");
  const draftFile = join(DRAFTS, `${domain}.json`);
  const existing = existsSync(canonical)
    ? (JSON.parse(readFileSync(canonical, "utf8")) as Record<string, unknown>)
    : existsSync(draftFile)
      ? (JSON.parse(readFileSync(draftFile, "utf8")) as Record<string, unknown>)
      : null;
  if (existing?.verified === true) {
    console.log(`= ${domain}: verified truth exists, skipping`);
    continue;
  }
  const links = (existing?.guideline_url ? [String(existing.guideline_url)] : []).concat(guidelineLinks(dir));
  if (!links.length) {
    console.log(`- ${domain}: no guideline PDF linked from the site; add "guideline_url" to the draft by hand`);
    continue;
  }
  let facts: Awaited<ReturnType<typeof parseGuideline>> | null = null;
  let used = "";
  for (const url of [...new Set(links)].slice(0, 3)) {
    try {
      await assertPublicUrl(url);
      const res = await fetch(url, { headers: { "user-agent": "BrandBrainSnapshot/0.1 (+golden-set)" }, signal: AbortSignal.timeout(60_000) });
      if (!res.ok) continue;
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.byteLength > 60_000_000 || !String.fromCharCode(...bytes.slice(0, 4)).startsWith("%PDF")) continue;
      facts = await parseGuideline(bytes, url);
      used = url;
      if (facts.colors.length || facts.fonts.length) break;
    } catch (e) {
      console.log(`  ! ${domain}: ${url}: ${(e as Error).message.split("\n")[0]}`);
    }
  }
  if (!facts) {
    console.log(`- ${domain}: guideline PDF not reachable (${links[0]})`);
    continue;
  }
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as { pages: { url: string; file: string; status: number }[] };
  const assets = (JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as { assets: { url: string; file: string; type: string }[] }).assets;
  const crawl: CrawlResult = {
    origin: new URL(manifest.pages[0]!.url).origin,
    pages: manifest.pages.filter((p) => existsSync(join(dir, p.file))).map((p) => ({ url: p.url, status: p.status, html: readFileSync(join(dir, p.file), "utf8"), contentType: "text/html" })),
    css: assets.filter((a) => /css/.test(a.type) && existsSync(join(dir, a.file))).map((a) => ({ url: a.url, text: readFileSync(join(dir, a.file), "utf8") })),
    assets: new Map(),
    robotsBlocked: [],
    elapsedMs: 0,
    stopped: "done",
  };
  const det = deterministicPass(crawl, null);
  const logo = det.logos[0];
  const logoPath = logo ? (logo.url.startsWith("data:") ? "inline-svg" : new URL(logo.url).pathname) : null;
  // primary: the first guideline colour that is not white/black/grey, preferring colours the site's CSS also uses
  const siteHex = new Set(det.colors.map((c) => c.hex));
  const chromatic = facts.colors.filter((h) => {
    const n = Number.parseInt(h.slice(1), 16);
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
    return Math.max(r, g, b) - Math.min(r, g, b) >= 24;
  });
  const primary = chromatic.find((h) => siteHex.has(h)) ?? chromatic[0] ?? facts.colors.find((h) => h !== "#FFFFFF" && h !== "#000000") ?? null;
  // fonts: guideline fonts that the site also loads come first; system fonts (Arial, Calibri) only as a last resort
  const siteFonts = new Set(det.fonts.map((f) => f.family.toLowerCase()));
  const SYSTEM = /^(arial|calibri|helvetica|times|verdana|georgia|segoe ui)$/i;
  // a system font in a guideline is usually the Office fallback ("Calibri in documents"), not the brand face: keep it
  // only when the site itself uses it, or when the guideline names nothing else (then the fonts stay unknown: null)
  const onSite = (f: string) => [...siteFonts].some((s) => s.replace(/[^a-z]/g, "").startsWith(f.toLowerCase().replace(/[^a-z]/g, "")));
  const brandFonts = facts.fonts.filter((f) => !SYSTEM.test(f) || onSite(f));
  const ranked = [...brandFonts.filter(onSite), ...brandFonts.filter((f) => !onSite(f))];
  const draft = {
    ...(existing ?? {}),
    name: det.og.siteName ?? det.pages[0]?.title.split(/[|–\-·]/)[0]?.trim() ?? domain,
    lang: det.lang,
    logo: logoPath,
    primary,
    palette: facts.colors.slice(0, 8),
    fonts: { heading: ranked[0] ?? null, body: ranked[1] ?? ranked[0] ?? null, all: ranked.slice(0, 6) },
    site_palette: det.colors.slice(0, 6).map((c) => c.hex),
    site_fonts: det.fonts.slice(0, 4).map((f) => f.family),
    source: "guideline",
    guideline_url: used,
    guideline_pages: facts.pages,
    drafted_at: new Date().toISOString().slice(0, 10),
    verified: false,
    note: "Drafted by scripts/draft-truth.ts from the public guideline PDF; a human confirms primary, fonts and logo, moves this file to tests/golden/sites/<domain>/truth.json and sets verified: true.",
  };
  mkdirSync(DRAFTS, { recursive: true });
  writeFileSync(draftFile, `${JSON.stringify(draft, null, 2)}\n`);
  drafted++;
  console.log(`+ ${domain}: ${used} → primary ${draft.primary}, fonts ${draft.fonts.heading}/${draft.fonts.body}, logo ${logoPath}, ${facts.pages} pages`);
}
console.log(`${drafted} draft(s) written to ${DRAFTS}`);
