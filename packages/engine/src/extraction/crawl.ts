import { parseRobots, USER_AGENT } from "./robots.ts";
import { assertPublicUrl } from "./ssrf.ts";

export interface FetchedPage {
  url: string;
  status: number;
  html: string;
  contentType: string;
}
export interface FetchedAsset {
  url: string;
  bytes: Uint8Array;
  contentType: string;
}
export interface CrawlResult {
  origin: string;
  pages: FetchedPage[];
  css: { url: string; text: string }[];
  assets: Map<string, FetchedAsset>;
  robotsBlocked: string[];
  elapsedMs: number;
  stopped: "done" | "page-cap" | "time-cap";
}
export interface CrawlOptions {
  maxPages?: number;
  timeBudgetMs?: number;
  fetchImpl?: typeof fetch;
  allowLocalhost?: boolean;
  maxAssetBytes?: number;
  /** Optional progress callback (page fetched). */
  onPage?: (page: FetchedPage, n: number) => void;
  /** Hostnames treated as the start site and rewritten to the start origin (offline replay of snapshots). */
  aliases?: string[];
}

const DEFAULTS = { maxPages: 25, timeBudgetMs: 60_000, maxAssetBytes: 3_000_000 };

export function sameSite(a: URL, b: URL): boolean {
  return a.hostname.replace(/^www\./, "") === b.hostname.replace(/^www\./, "");
}

/** Crawl ≤ 25 public pages of one site inside a 60 s budget, honouring robots.txt. Never follows to other hosts. */
export async function crawl(startUrl: string, opts: CrawlOptions = {}): Promise<CrawlResult> {
  const o = { ...DEFAULTS, ...opts };
  const f = o.fetchImpl ?? fetch;
  const t0 = Date.now();
  const start = await assertPublicUrl(startUrl, { allowLocalhost: o.allowLocalhost });
  const deadline = t0 + o.timeBudgetMs;
  const remaining = () => Math.max(1000, deadline - Date.now());
  const aliases = new Set((o.aliases ?? []).map((h) => h.replace(/^www\./, "").toLowerCase()));
  const isAlias = (u: URL) => aliases.has(u.hostname.replace(/^www\./, "").toLowerCase());
  const rewrite = (url: string) => {
    try {
      const u = new URL(url);
      if (isAlias(u)) return `${start.origin}${u.pathname}${u.search}`;
    } catch {}
    return url;
  };
  /** Fetch with manual redirects: every hop is validated against the SSRF guard and must stay on the site. */
  const get = async (url: string, accept: string): Promise<Response> => {
    let current = rewrite(url);
    for (let hop = 0; hop < 5; hop++) {
      const u = await assertPublicUrl(current, { allowLocalhost: o.allowLocalhost });
      if (!sameSite(u, start) && !isAlias(u)) throw new Error(`redirect left the site: ${u.href}`);
      const res = await f(u.href, { headers: { "user-agent": USER_AGENT, accept }, redirect: "manual", signal: AbortSignal.timeout(Math.min(15_000, remaining())) });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        current = rewrite(new URL(res.headers.get("location")!, u.href).href);
        continue;
      }
      if (!res.url) Object.defineProperty(res, "url", { value: u.href });
      return res;
    }
    throw new Error("too many redirects");
  };
  let robots = parseRobots("");
  try {
    const r = await get(`${start.origin}/robots.txt`, "text/plain");
    if (r.ok) robots = parseRobots(await r.text());
  } catch {}
  const pages: FetchedPage[] = [];
  const cssUrls = new Set<string>();
  const assetUrls = new Set<string>();
  const robotsBlocked: string[] = [];
  const seen = new Set<string>();
  const queue: string[] = [start.href];
  let stopped: CrawlResult["stopped"] = "done";
  while (queue.length) {
    if (pages.length >= o.maxPages) {
      stopped = "page-cap";
      break;
    }
    if (Date.now() > deadline) {
      stopped = "time-cap";
      break;
    }
    const next = queue.shift()!;
    const u = new URL(next);
    u.hash = "";
    if (seen.has(u.href)) continue;
    seen.add(u.href);
    if (!sameSite(u, start) && !isAlias(u)) continue;
    if (!robots.allows(u.pathname)) {
      robotsBlocked.push(u.href);
      continue;
    }
    let res: Response;
    try {
      res = await get(u.href, "text/html,application/xhtml+xml");
    } catch {
      continue;
    }
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("html")) continue;
    const final = new URL(res.url || u.href);
    if (!sameSite(final, start) && !isAlias(final)) continue;
    const html = await res.text();
    const page = { url: final.href, status: res.status, html, contentType: type };
    pages.push(page);
    o.onPage?.(page, pages.length);
    for (const m of html.matchAll(/<a\s[^>]*href=["']([^"'#]+)["']/gi)) {
      try {
        const link = new URL(m[1]!, final.href);
        if (link.protocol.startsWith("http") && (sameSite(link, start) || isAlias(link)) && !/\.(pdf|jpe?g|png|gif|svg|webp|zip|mp4|mp3|docx?|xlsx?|pptx?)(\?|$)/i.test(link.pathname) && !/(login|logout|cart|checkout|account|wp-admin|\?s=|search)/i.test(link.href)) queue.push(link.href);
      } catch {}
    }
    for (const m of html.matchAll(/<link\s[^>]*>/gi)) {
      const tag = m[0]!;
      const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
      if (!href) continue;
      if (/rel=["'][^"']*stylesheet/i.test(tag)) cssUrls.add(new URL(href, final.href).href);
      if (/rel=["'][^"']*icon/i.test(tag)) assetUrls.add(new URL(href, final.href).href);
    }
    for (const m of html.matchAll(/<(?:img|source)\s[^>]*>/gi)) {
      const tag = m[0]!;
      const src = tag.match(/\s(?:src|data-src)=["']([^"']+)["']/i)?.[1];
      if (src && /logo|brand|tunnus|header|site-title/i.test(tag)) {
        try {
          assetUrls.add(new URL(src, final.href).href);
        } catch {}
      }
    }
    for (const m of html.matchAll(/<meta\s[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/gi)) {
      try {
        assetUrls.add(new URL(m[1]!, final.href).href);
      } catch {}
    }
  }
  const css: { url: string; text: string }[] = [];
  for (const u of cssUrls) {
    if (Date.now() > deadline) break;
    try {
      const r = await get(u, "text/css");
      if (r.ok) css.push({ url: u, text: await r.text() });
    } catch {}
  }
  const assets = new Map<string, FetchedAsset>();
  for (const u of assetUrls) {
    if (Date.now() > deadline) break;
    try {
      const r = await get(u, "image/*");
      if (!r.ok) continue;
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes.byteLength > o.maxAssetBytes) continue;
      assets.set(u, { url: u, bytes, contentType: r.headers.get("content-type") ?? "" });
    } catch {}
  }
  return { origin: start.origin, pages, css, assets, robotsBlocked, elapsedMs: Date.now() - t0, stopped };
}
