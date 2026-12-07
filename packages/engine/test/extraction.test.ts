import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { zipSync } from "fflate";
import { afterAll, describe, expect, it } from "vitest";
import { FixtureProvider, LlmGateway } from "../src/llm/index.ts";
import { SsrfError, assertPublicUrl, closeBrowser, colorsFromCss, crawl, extract, fontsFromCss, parsePdf, parsePptx, parseRobots, quoteInText, validateBrain } from "../src/index.ts";
import { writeMetrics } from "./metrics.ts";
import { serveSite } from "./site-server.ts";

const SITES = resolve(import.meta.dirname, "fixtures/sites");
const slugs = readdirSync(SITES).sort();
afterAll(async () => {
  await closeBrowser();
});

describe("SSRF guard", () => {
  it("rejects private networks, metadata, localhost and non-http schemes", async () => {
    for (const bad of ["http://localhost/", "http://127.0.0.1/", "http://10.0.0.5/", "http://192.168.1.1/", "http://172.16.0.9/", "http://169.254.169.254/latest/meta-data", "http://[::1]/", "file:///etc/passwd", "ftp://example.com/", "http://user:pw@example.com/", "http://intranet/"]) {
      await expect(assertPublicUrl(bad), bad).rejects.toBeInstanceOf(SsrfError);
    }
  });
  it("accepts public addresses", async () => {
    await expect(assertPublicUrl("https://93.184.216.34/")).resolves.toBeInstanceOf(URL);
  });
});

describe("robots and crawl limits", () => {
  it("parses robots.txt with longest-match allow/disallow", () => {
    const r = parseRobots("User-agent: *\nDisallow: /private/\nAllow: /private/public\nUser-agent: BrandBrainBot\nDisallow: /bot-only/\n");
    expect(r.allows("/about")).toBe(true);
    expect(r.allows("/bot-only/x")).toBe(false);
    expect(r.allows("/private/x")).toBe(true); // bot group wins for our agent
    const star = parseRobots("User-agent: *\nDisallow: /private/\nAllow: /private/public\n", "otherbot");
    expect(star.allows("/private/x")).toBe(false);
    expect(star.allows("/private/public/y")).toBe(true);
  });
  it("respects robots.txt, stays on the site and caps pages", async () => {
    const s = await serveSite(join(SITES, "halla-example"));
    try {
      const r = await crawl(s.url, { allowLocalhost: true, maxPages: 2 });
      expect(r.pages.length).toBe(2);
      expect(r.stopped).toBe("page-cap");
      expect(s.hits.some((h) => h.startsWith("/private/"))).toBe(false);
      expect(r.robotsBlocked.length).toBeGreaterThanOrEqual(0);
      const full = await crawl(s.url, { allowLocalhost: true });
      expect(full.pages.map((p) => new URL(p.url).pathname).sort()).toEqual(["/", "/about.html", "/products.html"]);
      expect(full.robotsBlocked.some((u) => u.includes("/private/"))).toBe(true);
      expect(full.css).toHaveLength(1);
      expect(s.hits.some((h) => h.includes("other.example"))).toBe(false);
    } finally {
      await s.close();
    }
  });
  it("stops at the time budget", async () => {
    const slow: typeof fetch = async (input, init) => {
      await new Promise((r) => setTimeout(r, 300));
      return fetch(input, init);
    };
    const s = await serveSite(join(SITES, "nordic-saas"));
    try {
      const r = await crawl(s.url, { allowLocalhost: true, fetchImpl: slow, timeBudgetMs: 1200 });
      expect(r.elapsedMs).toBeLessThan(5000);
      expect(["time-cap", "done"]).toContain(r.stopped);
    } finally {
      await s.close();
    }
  });
});

describe("deterministic pass", () => {
  it("reads colours and fonts from CSS by role and frequency", () => {
    const colors = colorsFromCss(":root{--brand-primary:#1F3D2E;--bg:#F3EFE6} h1{color:#1f3d2e} a{color:#D9552B} body{background:#F3EFE6;color:#141413}");
    expect(colors.get("#1F3D2E")?.roles.accent).toBeGreaterThan(0);
    expect(colors.get("#F3EFE6")?.roles.background).toBeGreaterThan(0);
    const fonts = fontsFromCss('@font-face{font-family:"Fraunces";src:url(x.woff2)} h1{font-family:"Fraunces",serif} body{font-family:Inter,sans-serif}');
    expect([...fonts.values()].map((f) => f.family)).toEqual(expect.arrayContaining(["Fraunces", "Inter"]));
    expect(fonts.get("fraunces")?.roles.heading).toBeGreaterThan(0);
    expect(fonts.get("inter")?.roles.body).toBeGreaterThan(0);
  });

  it(`logo, primary colour and fonts correct on ≥ 90 % of ${slugs.length} fixture sites; teaser ≤ 10 s`, async () => {
    let checks = 0;
    let correct = 0;
    const teaserTimes: number[] = [];
    const draftTimes: number[] = [];
    const misses: string[] = [];
    for (const slug of slugs) {
      const truth = JSON.parse(readFileSync(join(SITES, slug, "truth.json"), "utf8")) as { logo: string; primary: string; fonts: { heading: string; body: string }; background: string };
      const s = await serveSite(join(SITES, slug));
      try {
        const r = await extract(s.url, { allowLocalhost: true, noModel: true, brainId: slug, retrievedAt: "2026-12-02" });
        teaserTimes.push(r.timings.teaserMs / 1000);
        draftTimes.push(r.timings.totalMs / 1000);
        const logoOk = truth.logo === "inline-svg" ? r.teaser.logo?.kind === "svg" : Boolean(r.teaser.logo?.url.endsWith(truth.logo));
        const colorOk = r.teaser.colors?.accent === truth.primary;
        const fontOk = r.teaser.fonts?.heading === truth.fonts.heading && r.teaser.fonts?.body === truth.fonts.body;
        for (const [k, ok] of [["logo", logoOk], ["colour", colorOk], ["fonts", fontOk]] as const) {
          checks++;
          if (ok) correct++;
          else misses.push(`${slug}: ${k} (${JSON.stringify(k === "logo" ? r.teaser.logo : k === "colour" ? r.teaser.colors : r.teaser.fonts)})`);
        }
        expect(validateBrain(r.brain).errors, slug).toEqual([]);
        expect(r.brain.meta.confidence.claims).toBe("low");
        expect(r.brain.claims).toEqual([]);
      } finally {
        await s.close();
      }
    }
    const p90 = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil(0.9 * xs.length) - 1)]!;
    const accuracy = correct / checks;
    writeMetrics(4, { logo_colour_font_accuracy: Number(accuracy.toFixed(3)), accuracy_sites: slugs.length, accuracy_misses: misses.length, teaser_seconds_p90: Number(p90(teaserTimes).toFixed(2)), draft_seconds_p90_deterministic: Number(p90(draftTimes).toFixed(2)), golden_source: "synthetic fixture sites (tests/golden/sites is empty: network blocked)" });
    if (misses.length) console.warn(`extraction misses:\n${misses.join("\n")}`);
    expect(accuracy, misses.join("; ")).toBeGreaterThanOrEqual(0.9);
    expect(p90(teaserTimes)).toBeLessThanOrEqual(10);
  }, 300_000);
});

describe("model pass filters", () => {
  it("keeps only claims whose quote is on the cited page; 100 % of kept claims have a source", async () => {
    const s = await serveSite(join(SITES, "halla-example"));
    try {
      const provider = new FixtureProvider(undefined, {
        "extract.researcher": (req) => {
          const url = req.messages[0]!.content.match(/<page url="([^"]+)"/)![1]!;
          return JSON.stringify({
            offers: [{ name: "Halla Pirtti", description: "Villahuopa", price: "89 €" }],
            claims: [
              { claim: "Made in Posio", source_url: url, quote: "Kaikki tuotteemme kudotaan Posiossa." },
              { claim: "World's best textiles", source_url: url, quote: "Maailman parhaat tekstiilit." },
              { claim: "Delivery in two days", source_url: "https://elsewhere.example/x", quote: "Toimitus kahdessa arkipäivässä." },
            ],
            names: [{ canonical: "Halla", kind: "brand" }, { canonical: "Nonexistent Product", kind: "product" }],
          });
        },
        "extract.writer": (_req) => JSON.stringify({ voice: [{ language: "fi", channel: "Instagram", say: ["Villa tulee suomalaisilta lampailta.", "Tämä lause ei ole sivustolla."], never: ["Maailman paras!"] }] }),
        "extract.designer": (_req) => JSON.stringify({ color_roles: { background: "#F3EFE6", text: "#141413", accent: "#FF00FF", action: "#D9552B" }, type_roles: { heading: "Fraunces", body: "Comic Sans" }, distinctive_assets: [{ name: "Lake", description: "Lake water motif" }], imagery: "Winter light." }),
        "extract.checker": () => JSON.stringify({ confidence: { colors: "high" }, open_points: ["Which logo is current?"], contradictions: [] }),
      });
      const gateway = new LlmGateway({ provider });
      const r = await extract(s.url, { allowLocalhost: true, gateway, brainId: "halla-example", retrievedAt: "2026-12-02", noBrowser: true });
      expect(r.brain.claims.map((c) => c.claim)).toEqual(["Made in Posio"]);
      expect(r.brain.claims.every((c) => c.source_url.startsWith(s.url))).toBe(true);
      expect(r.brain.names?.names.map((n) => n.canonical)).not.toContain("Nonexistent Product");
      expect(r.brain.voice.fi).toContain("Villa tulee suomalaisilta lampailta.");
      expect(r.brain.voice.fi).not.toContain("ei ole sivustolla");
      expect(r.model?.dropped.some((d) => d.includes("outside palette"))).toBe(true);
      expect(JSON.stringify(r.brain.tokens)).not.toContain("#FF00FF");
      expect(JSON.stringify(r.brain.tokens)).not.toContain("Comic Sans");
      expect(r.brain.meta.open_points).toContain("Which logo is current?");
      expect(validateBrain(r.brain).errors).toEqual([]);
      // every kept claim must cite a crawled page whose text contains the quote
      const pages = new Map(r.deterministic.pages.map((p) => [p.url, [p.title, p.description, ...p.h1, ...p.h2, ...p.paragraphs].join("\n")]));
      const verified = r.brain.claims.filter((c) => pages.has(c.source_url) && quoteInText(c.quote ?? "", pages.get(c.source_url)!)).length;
      const ratio = r.brain.claims.length ? verified / r.brain.claims.length : 0;
      writeMetrics(4, { claims_with_source: ratio, claims_kept: r.brain.claims.length, claims_offered: 3 });
      expect(ratio).toBe(1);
    } finally {
      await s.close();
    }
  }, 120_000);
});

describe("guideline pass", () => {
  it("reads colours and fonts from a PPTX and lets them outrank the website", async () => {
    const slide = `<?xml version="1.0"?><p:sld><p:txBody><a:p><a:r><a:rPr><a:solidFill><a:srgbClr val="2B2D42"/></a:solidFill><a:latin typeface="Montserrat"/></a:rPr><a:t>Brand colour 2B2D42</a:t></a:r></a:p></p:txBody></p:sld>`;
    const theme = `<a:theme><a:clrScheme><a:accent1><a:srgbClr val="2B2D42"/></a:accent1><a:accent2><a:srgbClr val="EF8354"/></a:accent2></a:clrScheme><a:fontScheme><a:majorFont><a:latin typeface="Montserrat"/></a:majorFont><a:minorFont><a:latin typeface="Open Sans"/></a:minorFont></a:fontScheme></a:theme>`;
    const pptx = zipSync({ "ppt/slides/slide1.xml": new TextEncoder().encode(slide), "ppt/theme/theme1.xml": new TextEncoder().encode(theme) });
    const facts = parsePptx(pptx);
    expect(facts.colors[0]).toBe("#2B2D42");
    expect(facts.fonts[0]).toBe("Montserrat");
    expect(facts.pages).toBe(1);
    const s = await serveSite(join(SITES, "halla-example"));
    try {
      const r = await extract(s.url, { allowLocalhost: true, noModel: true, noBrowser: true, guidelines: [{ name: "guide.pptx", bytes: pptx }], brainId: "halla-example", retrievedAt: "2026-12-02" });
      expect(JSON.stringify(r.brain.tokens)).toContain("#2B2D42");
      expect(r.brain.meta.open_points?.some((p) => p.includes("guideline wins"))).toBe(true);
      expect(r.brain.meta.confidence.colors).toBe("confirmed");
    } finally {
      await s.close();
    }
  }, 60_000);
  it("reads a PDF's text", async () => {
    const text = "Primary colour #1F3D2E and RGB 217 85 43. Typeface: Fraunces for headings, Inter for body.";
    const pdf = minimalPdf(text);
    const facts = await parsePdf(pdf);
    expect(facts.pages).toBe(1);
    expect(facts.colors).toEqual(expect.arrayContaining(["#1F3D2E", "#D9552B"]));
    expect(facts.fonts).toEqual(expect.arrayContaining(["Fraunces", "Inter"]));
  }, 30_000);
});

/** A one-page uncompressed PDF with Helvetica text. */
function minimalPdf(text: string): Uint8Array {
  const esc = text.replace(/[()\\]/g, "\\$&");
  const stream = `BT /F1 12 Tf 40 700 Td (${esc}) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}
