#!/usr/bin/env node
/**
 * Snapshot a public site into tests/golden/sites/<domain>/ so extraction tests run offline.
 *   node scripts/snapshot-site.ts <url> [--pages 8]      one site
 *   node scripts/snapshot-site.ts --golden               every group A site in tests/golden/golden-set.md
 * Idempotent: an existing complete snapshot is skipped unless --force is given.
 * Saves: index.html, up to N same-origin pages, linked CSS, @font-face files, logo/OG images, manifest.json.
 * Site content is data: nothing here is executed; the files are only read back by the extractor.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "tests/golden/sites");
const args = process.argv.slice(2);
const flag = (f: string) => args.includes(f);
const opt = (f: string, d: string) => {
  const i = args.indexOf(f);
  return i >= 0 ? (args[i + 1] ?? d) : d;
};
const MAX_PAGES = Number(opt("--pages", "8"));
const MAX_ASSET_BYTES = 2_000_000;
const UA = "BrandBrainSnapshot/0.1 (+golden-set; offline test fixture)";

async function fetchText(url: string): Promise<{ status: number; type: string; body: string; finalUrl: string }> {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,text/css,*/*" }, redirect: "follow", signal: AbortSignal.timeout(20_000) });
  return { status: res.status, type: res.headers.get("content-type") ?? "", body: await res.text(), finalUrl: res.url };
}
async function fetchBytes(url: string): Promise<{ status: number; type: string; body: Uint8Array } | null> {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA }, redirect: "follow", signal: AbortSignal.timeout(20_000) });
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > MAX_ASSET_BYTES) return null;
    return { status: res.status, type: res.headers.get("content-type") ?? "", body: buf };
  } catch {
    return null;
  }
}

function robotsAllows(robots: string, path: string): boolean {
  // Minimal: honour Disallow lines in the `*` group.
  let active = false;
  for (const raw of robots.split("\n")) {
    const line = raw.split("#")[0]!.trim();
    if (!line) continue;
    const [k, ...rest] = line.split(":");
    const v = rest.join(":").trim();
    if (k!.toLowerCase() === "user-agent") active = v === "*";
    else if (active && k!.toLowerCase() === "disallow" && v && path.startsWith(v)) return false;
  }
  return true;
}

function safeName(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 120) || "index";
}

/** Public pages sometimes embed API tokens (map keys, analytics). They are not ours: redact them before saving. */
const TOKEN_PATTERNS = /(sk|pk)\.eyJ[A-Za-z0-9_.-]{20,}|sk-ant-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{30,}/g;
export const redact = (text: string) => text.replace(TOKEN_PATTERNS, "REDACTED_TOKEN");

export async function snapshot(startUrl: string, force = false): Promise<string> {
  const start = new URL(startUrl);
  const dir = join(OUT, start.hostname.replace(/^www\./, ""));
  if (!force && existsSync(join(dir, "manifest.json")) && existsSync(join(dir, "index.html"))) {
    console.log(`= ${start.hostname}: snapshot exists, skipping`);
    return dir;
  }
  mkdirSync(join(dir, "pages"), { recursive: true });
  mkdirSync(join(dir, "assets"), { recursive: true });
  let robots = "";
  try {
    const r = await fetchText(`${start.origin}/robots.txt`);
    if (r.status === 200) robots = r.body;
  } catch {}
  const manifest: { url: string; retrieved_at: string; pages: { url: string; file: string; status: number }[]; assets: { url: string; file: string; type: string }[]; robots: string } = {
    url: startUrl, retrieved_at: new Date().toISOString(), pages: [], assets: [], robots: robots ? "robots.txt" : "",
  };
  if (robots) writeFileSync(join(dir, "robots.txt"), robots);
  const queue = [startUrl];
  const seen = new Set<string>();
  const assetUrls = new Set<string>();
  while (queue.length && manifest.pages.length < MAX_PAGES) {
    const url = queue.shift()!;
    const u = new URL(url);
    if (seen.has(u.href)) continue;
    seen.add(u.href);
    if (u.origin !== start.origin && u.hostname.replace(/^www\./, "") !== start.hostname.replace(/^www\./, "")) continue;
    if (!robotsAllows(robots, u.pathname)) continue;
    let page: Awaited<ReturnType<typeof fetchText>>;
    try {
      page = await fetchText(u.href);
    } catch (e) {
      console.error(`  ! ${u.href}: ${(e as Error).message}`);
      continue;
    }
    if (!page.type.includes("html") || page.status >= 400) continue; // error pages are not the brand
    const file = manifest.pages.length === 0 ? "index.html" : `pages/${safeName(u.pathname + u.search)}.html`;
    writeFileSync(join(dir, file), redact(page.body));
    manifest.pages.push({ url: page.finalUrl, file, status: page.status });
    for (const m of page.body.matchAll(/<a\s[^>]*href=["']([^"'#]+)["']/gi)) {
      try {
        const next = new URL(m[1]!, page.finalUrl);
        next.hash = "";
        if (/\.(pdf|jpg|jpeg|png|svg|zip|mp4|webp)$/i.test(next.pathname)) continue;
        if (!seen.has(next.href)) queue.push(next.href);
      } catch {}
    }
    for (const m of page.body.matchAll(/<link\s[^>]*href=["']([^"']+)["'][^>]*>/gi)) {
      const tag = m[0]!;
      if (/rel=["'][^"']*(stylesheet|icon)/i.test(tag)) {
        try { assetUrls.add(new URL(m[1]!, page.finalUrl).href); } catch {}
      }
    }
    for (const m of page.body.matchAll(/<(?:img|source)\s[^>]*(?:src|srcset)=["']([^"'\s,]+)["'\s,][^>]*>/gi)) {
      const tag = m[0]!;
      if (/logo|brand|header|tunnus/i.test(tag)) {
        try { assetUrls.add(new URL(m[1]!, page.finalUrl).href); } catch {}
      }
    }
    for (const m of page.body.matchAll(/<meta\s[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/gi)) {
      try { assetUrls.add(new URL(m[1]!, page.finalUrl).href); } catch {}
    }
  }
  // assets: CSS first (then the fonts CSS references)
  const cssUrls = [...assetUrls].filter((a) => /\.css(\?|$)/i.test(a) || a.includes("fonts.googleapis"));
  for (const a of [...assetUrls]) {
    const got = await fetchBytes(a);
    if (got?.status !== 200) continue;
    const file = `assets/${safeName(a)}`;
    writeFileSync(join(dir, file), /css|javascript|json|text/.test(got.type) ? redact(Buffer.from(got.body).toString("utf8")) : got.body);
    manifest.assets.push({ url: a, file, type: got.type });
    if (cssUrls.includes(a)) {
      const css = Buffer.from(got.body).toString("utf8");
      for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
        if (!/\.(woff2?|ttf|otf)(\?|$)/i.test(m[1]!)) continue;
        try {
          const fu = new URL(m[1]!, a).href;
          const f = await fetchBytes(fu);
          if (f && f.status === 200) {
            const ff = `assets/${safeName(fu)}`;
            writeFileSync(join(dir, ff), f.body);
            manifest.assets.push({ url: fu, file: ff, type: f.type });
          }
        } catch {}
      }
    }
  }
  if (manifest.pages.length === 0) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error("no page could be fetched (network policy or site down); nothing written");
  }
  writeFileSync(join(dir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`+ ${start.hostname}: ${manifest.pages.length} pages, ${manifest.assets.length} assets`);
  return dir;
}

export function goldenGroupA(): string[] {
  const md = readFileSync(join(ROOT, "tests/golden/golden-set.md"), "utf8");
  const a = md.split("## B.")[0]!;
  const sites: string[] = [];
  for (const line of a.split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length < 4 || cells[1] === "Brändi" || cells[1]?.startsWith("---")) continue;
    const host = cells[2]!.split("·")[0]!.trim();
    if (/^[a-z0-9.-]+\.[a-z]+$/i.test(host)) sites.push(`https://${host}/`);
  }
  return sites;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const targets = flag("--golden") ? goldenGroupA() : args.filter((a) => a.startsWith("http"));
  if (!targets.length) {
    console.error("usage: snapshot-site.ts <url> | --golden [--force] [--pages N]");
    process.exit(2);
  }
  let failed = 0;
  for (const t of targets) {
    try {
      await snapshot(t, flag("--force"));
    } catch (e) {
      failed++;
      console.error(`x ${t}: ${(e as Error).message}`);
    }
  }
  process.exit(failed && failed === targets.length ? 1 : 0);
}
