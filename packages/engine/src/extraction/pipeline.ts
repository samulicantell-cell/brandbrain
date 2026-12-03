/**
 * URL → draft brain. Teaser (logo + colours + fonts) as soon as the deterministic pass is done, full draft after the
 * guideline and model passes. Every claim keeps its source URL or is dropped. Output is a canonical brain folder.
 */
import { attachGenerated } from "../brain/skill.ts";
import { brainFromFiles } from "../brain/load.ts";
import type { Brain, Confidence, Language, Meta } from "../brain/types.ts";
import type { LlmGateway } from "../llm/gateway.ts";
import { crawl, type CrawlOptions, type CrawlResult } from "./crawl.ts";
import { computedStyles } from "./computed.ts";
import { type Deterministic, deterministicPass, } from "./deterministic.ts";
import { type GuidelineFacts, parseGuideline } from "./guidelines.ts";
import { type ModelPassResult, modelPass } from "./model.ts";
import { slugify } from "../brain/import.ts";

const te = new TextEncoder();

export interface Teaser {
  logo: { url: string; kind: string } | null;
  colors: { background: string; text: string; accent: string; action: string } | null;
  fonts: { heading: string; body: string } | null;
  palette: string[];
  lang: Language;
  elapsedMs: number;
}
export interface ExtractOptions extends CrawlOptions {
  gateway?: LlmGateway;
  /** optional guideline files (PDF/PPTX) */
  guidelines?: { name: string; bytes: Uint8Array }[];
  logo?: { name: string; bytes: Uint8Array };
  fontFiles?: { name: string; bytes: Uint8Array }[];
  /** skip Chromium computed styles (faster, slightly less accurate) */
  noBrowser?: boolean;
  /** skip the model pass */
  noModel?: boolean;
  onProgress?: (event: ExtractEvent) => void;
  brainId?: string;
  retrievedAt?: string;
}
export type ExtractEvent =
  | { stage: "crawl"; pages: number; url: string }
  | { stage: "teaser"; teaser: Teaser }
  | { stage: "guideline"; name: string; colors: number; fonts: number }
  | { stage: "model"; role: string; status: "ok" | "failed" | "skipped"; note?: string }
  | { stage: "done"; elapsedMs: number };
export interface ExtractResult {
  brain: Brain;
  teaser: Teaser;
  crawl: CrawlResult;
  deterministic: Deterministic;
  guidelines: GuidelineFacts[];
  model: ModelPassResult | null;
  timings: { crawlMs: number; teaserMs: number; totalMs: number };
}

export function teaserFrom(det: Deterministic, t0: number): Teaser {
  const heading = det.fonts.find((f) => (f.roles.heading ?? 0) > 0)?.family ?? det.fonts[0]?.family;
  const body = det.fonts.find((f) => (f.roles.body ?? 0) > 0)?.family ?? det.fonts.find((f) => f.family !== heading)?.family ?? heading;
  const logo = det.logos[0];
  return { logo: logo ? { url: logo.url, kind: logo.kind } : null, colors: det.roles, fonts: heading ? { heading, body: body ?? heading } : null, palette: det.colors.slice(0, 8).map((c) => c.hex), lang: det.lang, elapsedMs: Date.now() - t0 };
}

export async function extract(url: string, opts: ExtractOptions = {}): Promise<ExtractResult> {
  const t0 = Date.now();
  const cr = await crawl(url, { ...opts, onPage: (p, n) => opts.onProgress?.({ stage: "crawl", pages: n, url: p.url }) });
  const crawlMs = Date.now() - t0;
  if (!cr.pages.length) throw new Error("no page could be fetched");
  const first = cr.pages[0]!;
  const computed = opts.noBrowser ? null : await computedStyles(first.html, cr.css, first.url);
  const det = deterministicPass(cr, computed);
  if (computed?.headingFont || computed?.bodyFont) {
    for (const [fam, role] of [[computed.headingFont, "heading"], [computed.bodyFont, "body"]] as const) {
      if (!fam || /^(serif|sans-serif|system-ui|monospace|Arial|Helvetica|Times New Roman|Georgia)$/i.test(fam)) continue;
      const hit = det.fonts.find((f) => f.family.toLowerCase() === fam.toLowerCase());
      if (hit) hit.roles[role] = (hit.roles[role] ?? 0) + 10;
      else det.fonts.unshift({ family: fam, count: 5, roles: { [role]: 10 }, faces: [] });
    }
  }
  const teaser = teaserFrom(det, t0);
  opts.onProgress?.({ stage: "teaser", teaser });

  // guideline pass: guideline values outrank website values; conflicts become open points
  const guidelines: GuidelineFacts[] = [];
  const openPoints: string[] = [];
  for (const g of opts.guidelines ?? []) {
    try {
      const facts = await parseGuideline(g.bytes, g.name);
      guidelines.push(facts);
      opts.onProgress?.({ stage: "guideline", name: g.name, colors: facts.colors.length, fonts: facts.fonts.length });
    } catch (e) {
      openPoints.push(`Guideline ${g.name} could not be read: ${(e as Error).message}`);
    }
  }
  const gColors = guidelines.flatMap((g) => g.colors);
  const gFonts = guidelines.flatMap((g) => g.fonts);
  let roles = det.roles;
  if (gColors.length && roles) {
    const primary = gColors[0]!;
    if (roles.accent !== primary) {
      if (det.colors.some((c) => c.hex === primary)) openPoints.push(`Website accent ${roles.accent} differs from the guideline's first colour ${primary}; the guideline wins.`);
      else openPoints.push(`Guideline colour ${primary} does not appear on the website; the guideline wins.`);
      roles = { ...roles, accent: primary, action: primary };
      det.colors.unshift({ hex: primary, count: 999, roles: { accent: 999 }, names: ["guideline"] });
    }
    for (const hex of gColors.slice(1, 8)) if (!det.colors.some((c) => c.hex === hex)) det.colors.push({ hex, count: 50, roles: { other: 50 }, names: ["guideline"] });
  }
  let headingFont = teaser.fonts?.heading;
  let bodyFont = teaser.fonts?.body;
  if (gFonts.length) {
    const gh = gFonts[0]!;
    const gb = gFonts[1] ?? gFonts[0]!;
    if (headingFont && headingFont.toLowerCase() !== gh.toLowerCase()) openPoints.push(`Website heading font ${headingFont} differs from the guideline's ${gh}; the guideline wins.`);
    headingFont = gh;
    bodyFont = gb;
    for (const f of gFonts) if (!det.fonts.some((x) => x.family.toLowerCase() === f.toLowerCase())) det.fonts.push({ family: f, count: 50, roles: { guideline: 50 }, faces: [] });
  }
  if (!headingFont) {
    headingFont = "Inter";
    bodyFont = "Inter";
    openPoints.push("No web font found on the site; Inter is used as a substitute until a font is confirmed.");
  }

  // model pass
  let model: ModelPassResult | null = null;
  const brainId = opts.brainId ?? slugify(new URL(cr.origin).hostname.replace(/^www\./, ""));
  if (!opts.noModel && opts.gateway) {
    model = await modelPass(det, opts.gateway, brainId, guidelines.map((g) => g.text).join("\n"));
    for (const role of ["researcher", "writer", "designer", "checker"] as const) {
      const ok = model[role] !== null;
      opts.onProgress?.({ stage: "model", role, status: ok ? "ok" : "failed", note: ok ? undefined : model.errors.find((e) => e.includes(role)) });
    }
    if (model.designer && !gColors.length) roles = model.designer.color_roles;
    if (model.designer && !gFonts.length) {
      headingFont = model.designer.type_roles.heading || headingFont;
      bodyFont = model.designer.type_roles.body || bodyFont;
    }
  } else {
    for (const role of ["researcher", "writer", "designer", "checker"]) opts.onProgress?.({ stage: "model", role, status: "skipped", note: "no model" });
  }
  if (!model || model.errors.length) openPoints.push(model ? `Model pass incomplete (${model.errors.length} of 4 roles failed): claims, voice and offers need a model run or a human; colours, fonts and logo come from the site's own code.` : "Model pass not run: claims, voice and offers need a model or a human.");

  const brain = assembleBrain({ cr, det, teaser, roles: roles ?? { background: "#FFFFFF", text: "#111111", accent: "#111111", action: "#111111" }, headingFont: headingFont!, bodyFont: bodyFont ?? headingFont!, model, guidelines, openPoints, opts, brainId });
  const totalMs = Date.now() - t0;
  opts.onProgress?.({ stage: "done", elapsedMs: totalMs });
  return { brain, teaser, crawl: cr, deterministic: det, guidelines, model, timings: { crawlMs, teaserMs: teaser.elapsedMs, totalMs } };
}

function assembleBrain(a: { cr: CrawlResult; det: Deterministic; teaser: Teaser; roles: NonNullable<Deterministic["roles"]>; headingFont: string; bodyFont: string; model: ModelPassResult | null; guidelines: GuidelineFacts[]; openPoints: string[]; opts: ExtractOptions; brainId: string }): Brain {
  const { cr, det, roles, model } = a;
  // offline replays crawl a local server for a real domain: name the brand after the real domain (first alias)
  const originHost = new URL(cr.origin).hostname;
  const host = (/^(localhost|127\.|\[?::1)/.test(originHost) && a.opts.aliases?.[0] ? a.opts.aliases[0] : originHost).replace(/^www\./, "");
  const displayName = det.og.siteName?.trim() || det.pages[0]?.title.split(/[|–\-·]/)[0]?.trim() || host;
  const retrieved = a.opts.retrievedAt ?? new Date().toISOString().slice(0, 10);
  const lang = det.lang;
  const files = new Map<string, Uint8Array>();
  const conf: Record<string, Confidence> = {
    colors: a.guidelines.some((g) => g.colors.length) ? "confirmed" : det.colors.length ? "high" : "low",
    typography: a.guidelines.some((g) => g.fonts.length) ? "confirmed" : det.fonts.length ? "high" : "low",
    logo: a.opts.logo ? "confirmed" : det.logos[0] ? (det.logos[0].score >= 7 ? "high" : "medium") : "low",
    claims: model?.researcher?.claims.length ? "high" : "low",
    offers: model?.researcher?.offers.length ? "medium" : "low",
    voice: model?.writer?.voice.length ? "medium" : "low",
    names: "medium",
    rules: "medium",
  };
  // the checker reads the site's text only: it may re-rate what the model extracted (claims, offers, voice, names),
  // never what the deterministic pass measured from the site's code (colours, typography, logo)
  if (model?.checker) for (const [k, v] of Object.entries(model.checker.confidence)) if (["claims", "offers", "voice", "names"].includes(k) && conf[k] && conf[k] !== "confirmed") conf[k] = v;

  // colours → tokens
  const named = new Map<string, string>();
  const nameFor = (hex: string, fallback: string) => {
    if (named.has(hex)) return named.get(hex)!;
    const stat = det.colors.find((c) => c.hex === hex);
    const n = slugify(stat?.names[0]?.replace(/^--/, "").replace(/^(color|colour|c|clr)-/, "") ?? fallback) || fallback;
    let name = n;
    let i = 2;
    while ([...named.values()].includes(name)) name = `${n}-${i++}`;
    named.set(hex, name);
    return name;
  };
  const color: Record<string, unknown> = {};
  const roleNames = { background: nameFor(roles.background, "ground"), text: nameFor(roles.text, "ink"), accent: nameFor(roles.accent, "accent"), action: nameFor(roles.action, "action") };
  for (const hex of [roles.background, roles.text, roles.accent, roles.action, ...det.colors.slice(0, 8).map((c) => c.hex)]) {
    const name = nameFor(hex, `color-${named.size + 1}`);
    if (!color[name]) color[name] = { $type: "color", $value: hex };
  }
  color.role = Object.fromEntries(Object.entries(roleNames).map(([role, name]) => [role, { $type: "color", $value: `{color.${name}}` }]));
  const tokens = {
    $schema: "https://www.designtokens.org/schema/2025.10.json",
    color,
    typography: {
      heading: { $type: "fontFamily", $value: [a.headingFont, /serif/i.test(a.headingFont) && !/sans/i.test(a.headingFont) ? "Georgia" : "system-ui", /serif/i.test(a.headingFont) && !/sans/i.test(a.headingFont) ? "serif" : "sans-serif"] },
      body: { $type: "fontFamily", $value: [a.bodyFont, "system-ui", "sans-serif"] },
      scale: { $type: "dimension", $value: { xs: "12px", sm: "14px", md: "16px", lg: "22px", xl: "32px", xxl: "48px" } },
    },
    space: { unit: { $type: "dimension", $value: "8px" } },
    radius: { card: { $type: "dimension", $value: "16px" }, button: { $type: "dimension", $value: "999px" } },
    motion: { fast: { $type: "duration", $value: "110ms" }, base: { $type: "duration", $value: "220ms" }, slow: { $type: "duration", $value: "400ms" }, ease: { $type: "cubicBezier", $value: [0.2, 0, 0.1, 1] } },
  };

  // logo asset
  let logoPath: string | undefined;
  if (a.opts.logo) {
    logoPath = `assets/${a.opts.logo.name.replace(/[^a-z0-9.]+/gi, "-").toLowerCase()}`;
    files.set(logoPath, a.opts.logo.bytes);
  } else {
    const cand = det.logos[0];
    if (cand) {
      if (cand.url.startsWith("data:image/svg+xml;base64,")) {
        logoPath = "assets/logo.svg";
        files.set(logoPath, Buffer.from(cand.url.slice("data:image/svg+xml;base64,".length), "base64"));
      } else {
        const asset = cr.assets.get(cand.url);
        if (asset) {
          const ext = /svg/.test(asset.contentType) || cand.url.endsWith(".svg") ? "svg" : /png/.test(asset.contentType) || cand.url.endsWith(".png") ? "png" : /jpe?g/.test(asset.contentType) ? "jpg" : "bin";
          if (ext !== "bin") {
            logoPath = `assets/logo.${ext}`;
            files.set(logoPath, asset.bytes);
          }
        }
      }
    }
  }
  for (const f of a.opts.fontFiles ?? []) files.set(`assets/fonts/${f.name}`, f.bytes);

  // facts
  const claims = (model?.researcher?.claims ?? []).map((c) => ({ claim: c.claim, source_url: c.source_url, quote: c.quote, retrieved_at: retrieved, confidence: "high" as const, numbers: [...c.claim.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0]) }));
  const names = { brand: displayName, names: [{ canonical: displayName, kind: "brand", never_translate: true }, ...(model?.researcher?.names ?? []).filter((n) => n.canonical !== displayName).map((n) => ({ canonical: n.canonical, kind: n.kind, never_translate: n.kind === "brand" || n.kind === "product", ...(n.inflections ? { inflections: n.inflections } : {}) }))] };
  const offers = model?.researcher?.offers ?? [];
  const offersMd = offers.length ? `# Offers\n\n${offers.map((o) => `- **${o.name}**${o.price ? ` · ${o.price}` : ""} — ${o.description}`).join("\n")}\n` : "";

  // voice
  const voiceByLang = new Map<Language, string[]>();
  for (const v of model?.writer?.voice ?? []) {
    const h = v.language === "fi" ? ["Sanomme", "Emme sano"] : v.language === "sv" ? ["Vi säger", "Vi säger aldrig"] : ["We say", "We never say"];
    const block = `## ${v.channel}\n${h[0]}: ${v.say.map((s) => `"${s}"`).join(" · ")}\n${h[1]}: ${v.never.map((s) => `"${s}"`).join(" · ") || "—"}\n`;
    voiceByLang.set(v.language, [...(voiceByLang.get(v.language) ?? []), block]);
  }
  for (const [l, blocks] of voiceByLang) files.set(`voice/${l}.md`, te.encode(`# ${l === "fi" ? "Ääni" : l === "sv" ? "Röst" : "Voice"} (${l})\n\n${blocks.join("\n")}`));
  files.set("voice/terms.json", te.encode(`${JSON.stringify({ glossary: {}, banned: [], spellings: {} }, null, 2)}\n`));

  // brand.md: one page, 10–20 hard rules derived from the facts (marked as proposals in meta.confidence.rules)
  const oneLine = (det.og.description || det.pages[0]?.description || det.pages[0]?.h1[0] || `${displayName} (${host}).`).replace(/\s+/g, " ").trim().slice(0, 300);
  const products = names.names.filter((n) => n.kind === "product").map((n) => n.canonical).slice(0, 5);
  const say = [...voiceByLang.values()].flat().join("\n").match(/"([^"]+)"/g)?.slice(0, 3).join(" · ") ?? "—";
  const rules = [
    `${roleNames.accent} \`${roles.accent}\` is the brand colour; ${roleNames.action} \`${roles.action}\` marks actions.`,
    `${roleNames.background} \`${roles.background}\` is the ground; ${roleNames.text} \`${roles.text}\` is text on it.`,
    `Headings in ${a.headingFont}; body and UI in ${a.bodyFont}.`,
    logoPath ? `Logo: \`${logoPath}\`; minimum 24 px; clear space equals the mark's height.` : "Logo: none confirmed; use the wordmark in the heading font until a file is provided.",
    `Only colours from tokens.json; every text passes WCAG AA contrast.`,
    `Every number and superlative comes from facts/claims.json with its source URL; nothing else is claimed.`,
    `Languages: ${[lang, ...(["fi", "sv", "en"] as Language[]).filter((l) => l !== lang)].join(", ")}; ${lang === "fi" ? "Finnish" : lang === "sv" ? "Swedish" : "English"} first.`,
    `Quotation marks ”…” in Finnish and Swedish, “…” in English; ranges with an en dash.`,
    `A non-breaking space before % and units: 17 %, 89 €.`,
    `No exclamation marks, no emoji, no AI-isms.`,
    products.length ? `Product names are never translated: ${products.join(", ")}.` : `The brand name ${displayName} is never translated or inflected into another spelling.`,
    `Photos follow the site's imagery; no stock-style gradients or glow.`,
  ];
  const brandMd = `# ${displayName}

${oneLine}

## Who, for whom
${det.pages[0]?.h1[0] ?? "—"}

## Promise
${det.og.title ?? det.pages[0]?.title ?? "—"}

## Voice
${model?.writer?.voice.length ? `We say: ${say}` : "— (voice examples need a model pass or a human)"}

## Hard rules
${rules.map((r, i) => `${i + 1}. ${r}`).join("\n")}
`;
  const meta: Meta = {
    name: a.brainId,
    display_name: displayName,
    domain: host,
    languages: [lang, ...(["fi", "sv", "en"] as Language[]).filter((l) => l !== lang)],
    status: "draft",
    version: 0,
    sources: [{ kind: "website", url: cr.origin, date: retrieved }, ...a.guidelines.map((_g, i) => ({ kind: "guideline" as const, file: a.opts.guidelines?.[i]?.name, date: retrieved })), ...(a.opts.logo ? [{ kind: "logo" as const, file: a.opts.logo.name }] : [])],
    confidence: conf,
    open_points: [...a.openPoints, ...(model?.checker?.open_points ?? []), ...(model?.checker?.contradictions.map((c) => `Contradiction: ${c}`) ?? [])].slice(0, 20),
    distinctive_assets: model?.designer?.distinctive_assets,
    imagery: model?.designer?.imagery,
    logo: logoPath ? { primary: logoPath, clear_space: "1x mark height", min_size_px: 24 } : undefined,
    extraction: { pages: cr.pages.length, stopped: cr.stopped, crawl_ms: cr.elapsedMs, teaser_ms: a.teaser.elapsedMs, palette: det.colors.slice(0, 8).map((c) => c.hex), fonts_seen: det.fonts.slice(0, 6).map((f) => f.family), logo_candidates: det.logos.slice(0, 5).map((l) => ({ url: l.url.startsWith("data:") ? "inline-svg" : l.url, kind: l.kind, score: l.score })), dropped_count: model?.dropped.length ?? 0 },
  };
  files.set("brand.md", te.encode(brandMd));
  files.set("tokens.json", te.encode(`${JSON.stringify(tokens, null, 2)}\n`));
  files.set("meta.json", te.encode(`${JSON.stringify(meta, null, 2)}\n`));
  files.set("facts/claims.json", te.encode(`${JSON.stringify(claims, null, 2)}\n`));
  files.set("facts/names.json", te.encode(`${JSON.stringify(names, null, 2)}\n`));
  if (offersMd) files.set("facts/offers.md", te.encode(offersMd));
  files.set("CHANGELOG.md", te.encode(`# Changelog\n\n## v0 — ${retrieved}\n- Draft extracted from ${cr.origin} (${cr.pages.length} pages).\n`));
  const brain = brainFromFiles(files);
  attachGenerated(brain);
  return brain;
}
