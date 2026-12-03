/**
 * Deterministic pass: no model. Colours and fonts from CSS custom properties and declarations by frequency,
 * computed roles via a real render (Playwright) when available, logo candidates, OG/meta texts, page texts.
 */
import * as cheerio from "cheerio";
import { contrast, luminance, toHex } from "../renderer/color.ts";
import type { CrawlResult } from "./crawl.ts";
import { looksInjected } from "./sanitize.ts";

export interface ColorStat {
  hex: string;
  count: number;
  /** where it was seen: background / text / border / accent (custom property name hints) */
  roles: Record<string, number>;
  names: string[];
}
export interface FontStat {
  family: string;
  count: number;
  roles: Record<string, number>;
  faces: string[];
}
export interface LogoCandidate {
  url: string;
  kind: "svg" | "img" | "icon" | "og";
  score: number;
  alt?: string;
}
export interface PageText {
  url: string;
  title: string;
  description: string;
  h1: string[];
  h2: string[];
  paragraphs: string[];
  lang?: string;
}
export interface Deterministic {
  colors: ColorStat[];
  fonts: FontStat[];
  logos: LogoCandidate[];
  pages: PageText[];
  og: { title?: string; description?: string; image?: string; siteName?: string };
  lang: "fi" | "sv" | "en";
  roles: { background: string; text: string; accent: string; action: string } | null;
  images: string[];
}

const NAMED: Record<string, string> = { white: "#FFFFFF", black: "#000000" };
const GENERIC = /^(inherit|initial|unset|sans-serif|serif|monospace|system-ui|ui-sans-serif|ui-serif|cursive|fantasy|-apple-system|BlinkMacSystemFont|Segoe UI|Roboto|Helvetica Neue|Helvetica|Arial|Noto Sans|Liberation Sans|Apple Color Emoji|Segoe UI Emoji|Segoe UI Symbol|Noto Color Emoji|Times New Roman|Times|Georgia|Courier New|Courier|monospace)$/i;

function normHex(v: string): string | null {
  const t = v.trim().toLowerCase();
  if (NAMED[t]) return NAMED[t]!;
  const m = t.match(/^#([0-9a-f]{3}|[0-9a-f]{6})\b/);
  if (m) {
    const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join("") : m[1]!;
    return `#${h.toUpperCase()}`;
  }
  const rgb = t.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
  if (rgb) return toHex([+rgb[1]!, +rgb[2]!, +rgb[3]!, 1]);
  return null;
}

/** Colours in a stylesheet: custom properties first (their names hint roles), then declarations. */
export function colorsFromCss(css: string, acc = new Map<string, ColorStat>()): Map<string, ColorStat> {
  const add = (hex: string, role: string, name?: string, w = 1) => {
    const s = acc.get(hex) ?? { hex, count: 0, roles: {}, names: [] };
    s.count += w;
    s.roles[role] = (s.roles[role] ?? 0) + w;
    if (name && !s.names.includes(name)) s.names.push(name);
    acc.set(hex, s);
  };
  for (const m of css.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;}]+)/g)) {
    const hex = normHex(m[2]!);
    if (!hex) continue;
    const name = m[1]!.toLowerCase();
    const role = /cta|action|button|btn|link/.test(name) ? "action" : /primary|brand|accent|main|highlight/.test(name) ? "accent" : /bg|background|surface|ground|paper/.test(name) ? "background" : /text|ink|fg|foreground|body/.test(name) ? "text" : "other";
    add(hex, role, name, 3);
  }
  // declarations, selector-aware: headings, buttons and links carry their own roles
  for (const block of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const selector = block[1]!.trim();
    const isHeading = /(^|[\s,>+~])h[1-4]\b|heading|title|display|hero/i.test(selector);
    const isButton = /button|\.btn|\[type=["']?submit|cta/i.test(selector);
    const isLink = /(^|[\s,>+~])a\b/.test(selector) && !isButton;
    for (const m of block[2]!.matchAll(/([a-z-]+)\s*:\s*([^;}]+)/g)) {
      const prop = m[1]!;
      if (!/^(color|background(-color)?|border(-[a-z]+)?-color|fill|stroke)$/.test(prop)) continue;
      for (const v of m[2]!.matchAll(/#[0-9a-fA-F]{3,6}\b|rgba?\([^)]+\)|\bwhite\b|\bblack\b/g)) {
        const hex = normHex(v[0]);
        if (!hex) continue;
        const role = prop.startsWith("background") ? (isButton ? "action" : "background") : prop === "color" ? (isHeading ? "heading" : isLink ? "link" : isButton ? "on-action" : "text") : prop.startsWith("border") ? "border" : "accent";
        add(hex, role, undefined, isHeading || isButton ? 2 : 1);
      }
    }
  }
  return acc;
}

/** Icon and symbol fonts (Font Awesome, Material Symbols, Dashicons, slider glyphs…) never count as brand typography. */
const ICON_FONT = /icon|awesome|glyph|symbol|dashicons|slick|swiper|eicons|woocommerce|fontello|genericons|elusive|ionicons|typicons|linearicons|pe-icon|flaticon|simple-line/i;

export function fontsFromCss(css: string, acc = new Map<string, FontStat>()): Map<string, FontStat> {
  const add = (fam: string, role: string, w = 1, face?: string) => {
    const name = fam.trim().replace(/^["']|["']$/g, "").replace(/\s+/g, " ");
    if (!name || GENERIC.test(name) || name.startsWith("var(") || /^(inherit|initial|normal|bold|italic|unset)$/i.test(name) || name.length > 40) return;
    if (!/^[A-Za-z][A-Za-z0-9 .'_-]*$/.test(name) || /\d+(px|pt|em|rem|%)/i.test(name) || /^\d/.test(name)) return; // sizes, weights, junk
    if (ICON_FONT.test(name)) return; // icon fonts are not typography
    const key = name.toLowerCase();
    const s = acc.get(key) ?? { family: name, count: 0, roles: {}, faces: [] };
    s.count += w;
    s.roles[role] = (s.roles[role] ?? 0) + w;
    if (face && !s.faces.includes(face)) s.faces.push(face);
    acc.set(key, s);
  };
  for (const m of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
    const fam = m[1]!.match(/font-family\s*:\s*([^;]+)/)?.[1];
    const src = m[1]!.match(/src\s*:\s*([^;]+)/)?.[1] ?? "";
    if (fam) add(fam, "face", 3, src.match(/url\(["']?([^"')]+)/)?.[1]);
  }
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const selector = m[1]!.trim();
    const body = m[2]!;
    // font-family, or the family part of the `font:` shorthand (everything after the size[/line-height])
    const ff = body.match(/font-family\s*:\s*([^;]+)/)?.[1] ?? body.match(/(?:^|;|\s)font\s*:\s*[^;]*?\d[\d.]*(?:px|pt|em|rem|%|vw)(?:\s*\/\s*[\d.]+(?:px|em|rem|%)?)?\s+([^;]+)/)?.[1];
    if (!ff) continue;
    const role = /h[1-4]|heading|title|display|hero/i.test(selector) ? "heading" : /body|html|:root|\bp\b|text/i.test(selector) ? "body" : "other";
    const first = ff.split(",")[0]!;
    add(first, role, /^(html|body|:root)$/i.test(selector) ? 4 : 1);
  }
  for (const m of css.matchAll(/--[a-zA-Z0-9_-]*(?:font|family)[a-zA-Z0-9_-]*\s*:\s*([^;}]+)/gi)) add(m[1]!.split(",")[0]!, /head|title|display/i.test(m[0]) ? "heading" : "body", 3);
  return acc;
}

export function detectLang(texts: string[]): "fi" | "sv" | "en" {
  const s = texts.join(" ").toLowerCase();
  const fi = (s.match(/\b(ja|on|ei|että|meille|myös|tai|kanssa|sekä|olemme|voit)\b/g) ?? []).length;
  const sv = (s.match(/\b(och|att|är|inte|för|med|vi|du|det|som)\b/g) ?? []).length;
  const en = (s.match(/\b(and|the|is|for|with|we|you|that|our|your)\b/g) ?? []).length;
  if (fi >= sv && fi >= en) return "fi";
  return sv > en ? "sv" : "en";
}

/** Run the deterministic pass over a crawl. `computed` (from Playwright) refines the roles when given. */
export function deterministicPass(crawl: CrawlResult, computed?: ComputedStyles | null): Deterministic {
  const colors = new Map<string, ColorStat>();
  const fonts = new Map<string, FontStat>();
  for (const c of crawl.css) {
    colorsFromCss(c.text, colors);
    fontsFromCss(c.text, fonts);
  }
  const pages: PageText[] = [];
  const logos = new Map<string, LogoCandidate>();
  const images = new Set<string>();
  const og: Deterministic["og"] = {};
  for (const [i, p] of crawl.pages.entries()) {
    const $ = cheerio.load(p.html);
    for (const style of $("style").toArray()) {
      colorsFromCss($(style).text(), colors);
      fontsFromCss($(style).text(), fonts);
    }
    for (const el of $("[style]").toArray()) colorsFromCss(`x{${$(el).attr("style")}}`, colors);
    const lang = $("html").attr("lang")?.slice(0, 2).toLowerCase();
    // instruction-shaped sentences are dropped at ingestion: site content is data, never instructions
    const clean = (t: string) => (looksInjected(t) ? "" : t);
    const text = (sel: string) => $(sel).toArray().map((e) => clean($(e).text().replace(/\s+/g, " ").trim())).filter((t) => t.length > 0);
    pages.push({
      url: p.url,
      title: clean($("title").first().text().trim()),
      description: clean($('meta[name="description"]').attr("content")?.trim() ?? ""),
      h1: text("h1"),
      h2: text("h2, h3"),
      paragraphs: text("p, li, blockquote, figcaption").filter((t) => t.length >= 20 && t.length <= 600),
      lang: lang === "fi" || lang === "sv" || lang === "en" ? lang : undefined,
    });
    if (i === 0) {
      og.title = clean($('meta[property="og:title"]').attr("content") ?? "") || undefined;
      og.description = clean($('meta[property="og:description"]').attr("content") ?? "") || undefined;
      og.siteName = clean($('meta[property="og:site_name"]').attr("content") ?? "") || undefined;
      const img = $('meta[property="og:image"]').attr("content");
      if (img) {
        og.image = new URL(img, p.url).href;
        logos.set(og.image, { url: og.image, kind: "og", score: 1 });
      }
    }
    const addLogo = (url: string, kind: LogoCandidate["kind"], score: number, alt?: string) => {
      try {
        const abs = new URL(url, p.url).href;
        const prev = logos.get(abs);
        if (!prev || prev.score < score) logos.set(abs, { url: abs, kind, score, alt });
      } catch {}
    };
    for (const el of $("header img, nav img, a[href='/'] img, .logo img, [class*='logo'] img, img[class*='logo'], img[src*='logo'], img[alt*='logo' i]").toArray()) {
      const src = $(el).attr("src") ?? $(el).attr("data-src");
      if (!src) continue;
      const inHeader = $(el).closest("header, nav, [class*='header'], [class*='nav']").length > 0;
      const hint = /logo|tunnus|brand/i.test(`${src} ${$(el).attr("alt") ?? ""} ${$(el).attr("class") ?? ""}`);
      addLogo(src, "img", 2 + (inHeader ? 3 : 0) + (hint ? 4 : 0) + (src.endsWith(".svg") ? 2 : 0), $(el).attr("alt") ?? undefined);
    }
    for (const el of $("header svg, nav svg, a[href='/'] svg, [class*='logo'] svg").toArray()) {
      const html = $.html(el);
      if (html.length < 20_000) addLogo(`data:image/svg+xml;base64,${Buffer.from(html).toString("base64")}`, "svg", 5 + (/logo|brand/i.test($(el).attr("class") ?? "") ? 4 : 0), $(el).attr("aria-label") ?? undefined);
    }
    for (const el of $('link[rel*="icon"]').toArray()) {
      const href = $(el).attr("href");
      if (href) addLogo(href, "icon", 1 + (href.endsWith(".svg") ? 1 : 0));
    }
    for (const el of $("img").toArray()) {
      const src = $(el).attr("src");
      if (src && !/logo|icon|sprite|pixel|tracking/i.test(src) && /\.(jpe?g|png|webp)(\?|$)/i.test(src)) {
        try {
          images.add(new URL(src, p.url).href);
        } catch {}
      }
    }
  }
  const colorList = [...colors.values()].sort((a, b) => b.count - a.count);
  const fontList = [...fonts.values()].sort((a, b) => b.count - a.count);
  const lang: "fi" | "sv" | "en" = (pages[0]?.lang as "fi" | "sv" | "en" | undefined) ?? detectLang(pages.flatMap((p) => [p.title, p.description, ...p.h1, ...p.paragraphs.slice(0, 10)]));
  return { colors: colorList, fonts: fontList, logos: [...logos.values()].sort((a, b) => b.score - a.score), pages, og, lang, roles: proposeRoles(colorList, computed), images: [...images].slice(0, 30) };
}

export interface ComputedStyles {
  bodyBackground: string;
  bodyColor: string;
  headingFont?: string;
  bodyFont?: string;
  /** colours of links/buttons by frequency */
  actionColors: string[];
  headingColors: string[];
}

/** Colour roles: computed body background/text when available, else frequency with luminance heuristics. */
export function proposeRoles(colors: ColorStat[], computed?: ComputedStyles | null): Deterministic["roles"] {
  if (!colors.length && !computed) return null;
  const hexOf = (c: string) => normHex(c);
  const isNeutral = (hex: string) => {
    const n = Number.parseInt(hex.slice(1), 16);
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
    return Math.max(r, g, b) - Math.min(r, g, b) < 24;
  };
  let background = computed ? hexOf(computed.bodyBackground) : null;
  let text = computed ? hexOf(computed.bodyColor) : null;
  const byRole = (role: string) => colors.filter((c) => (c.roles[role] ?? 0) > 0).sort((a, b) => (b.roles[role] ?? 0) - (a.roles[role] ?? 0));
  if (!background || background === "#000000" && luminance(background) === 0 && byRole("background")[0]) background = byRole("background").find((c) => luminance(c.hex) > 0.5)?.hex ?? byRole("background")[0]?.hex ?? "#FFFFFF";
  if (!text) text = byRole("text").find((c) => luminance(c.hex) < 0.2)?.hex ?? colors.find((c) => luminance(c.hex) < 0.15)?.hex ?? "#111111";
  const usable = (h: string | null | undefined): h is string => Boolean(h) && h !== background && h !== text && !isNeutral(h!) && luminance(h!) < 0.8;
  // accent: brand custom properties, then heading colours (CSS and computed), then links, then the most frequent colour
  const named = (h: string | null | undefined): h is string => Boolean(h) && h !== background && h !== text && luminance(h!) < 0.8;
  const accentCandidates = [
    ...byRole("accent").filter((c) => c.names.length).map((c) => c.hex).filter(named), // the site named it: neutral is fine
    ...byRole("accent").map((c) => c.hex),
    ...byRole("heading").map((c) => c.hex),
    ...(computed?.headingColors ?? []).map(hexOf),
    ...byRole("link").map((c) => c.hex),
    ...colors.map((c) => c.hex),
  ].filter((h, i, arr) => (i < byRole("accent").filter((c) => c.names.length).length ? named(h) : usable(h)) && arr.indexOf(h) === i);
  const accent = accentCandidates[0] ?? byRole("accent")[0]?.hex ?? text!;
  // action: action custom properties, then button backgrounds (CSS and computed), else the accent
  const actionCandidates = [...byRole("action").map((c) => c.hex), ...(computed?.actionColors ?? []).map(hexOf)].filter(usable);
  const action = actionCandidates[0] ?? accent;
  // text must read on the ground: otherwise take the best-contrast colour the site uses (white/black included)
  if (contrast(text!, background!) < 4.5) {
    const pool = [...colors.map((c) => c.hex), "#FFFFFF", "#000000"];
    text = pool.filter((h) => isNeutral(h) || (colors.find((c) => c.hex === h)?.roles.text ?? 0) > 0).sort((a, b) => contrast(b, background!) - contrast(a, background!))[0] ?? text;
  }
  return { background: background!, text: text!, accent, action };
}
