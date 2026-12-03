import { allColors, colorRoles, fontFamilies, tokensToCss } from "../brain/tokens.ts";
import type { Brain, Language } from "../brain/types.ts";
import { escapeHtml, formatPx, getFormat, renderTemplate, type SlotValues, type Template } from "../templates/index.ts";
import { bestOn, contrast } from "./color.ts";
import { fontAvailable, fontFaceCss } from "./fonts.ts";

export interface BuildInput {
  template: Template;
  formatId: string;
  variant?: string;
  slots: SlotValues;
  brain: Brain;
  lang: Language;
}
export interface BuiltHtml {
  html: string;
  width: number;
  height: number;
  pageCount: number;
  /** Fonts the brain asks for that have no renderable file: the renderer fell back to the next family in the stack. */
  missingFonts: string[];
  /** brand family → pinned family actually rendered (serif-looking names → Fraunces, else Inter) */
  substitutes: Record<string, string>;
  derived: { onAccent: string; onAction: string };
}

const BASE_CSS = `
*, *::before, *::after { box-sizing: border-box; margin: 0; animation: none !important; transition: none !important; }
html, body { margin: 0; padding: 0; background: transparent; }
body { -webkit-font-smoothing: antialiased; text-rendering: geometricPrecision; font-family: var(--bb-typography-body); color: var(--bb-color-role-text); }
.bb-page { position: relative; width: var(--bb-w); height: var(--bb-h); overflow: hidden; }
.bb-sheet { position: relative; width: var(--bb-w); height: var(--bb-h); overflow: hidden; page-break-after: always; break-after: page; }
.bb-sheet:last-child { page-break-after: auto; break-after: auto; }
.bb-logo { height: 100%; width: auto; display: block; }
.bb-wordmark { font: 600 1em/1 var(--bb-typography-heading); letter-spacing: -0.02em; font-size: 3.2vw; white-space: nowrap; }
.bb-placeholder { width: 100%; height: 100%; display: block; object-fit: cover; }
p, h1, h2, h3, blockquote, li { margin: 0; }
`;

/** Logo snippet: brain SVG/PNG as data URI, else a wordmark in the heading font. data-on tells the checker the ground. */
export function logoSnippet(brain: Brain, onDark: boolean): string {
  const td = new TextDecoder();
  const pick = (p?: string) => (p ? brain.files.get(p) : undefined);
  const logoPath = onDark ? (brain.meta.logo?.on_dark ?? brain.meta.logo?.primary) : brain.meta.logo?.primary;
  const bytes = pick(logoPath) ?? brain.files.get("assets/logo.svg") ?? brain.files.get("assets/logo.png");
  if (bytes) {
    const isSvg = (logoPath ?? "assets/logo.svg").endsWith(".svg");
    const src = isSvg ? `data:image/svg+xml;base64,${Buffer.from(bytes).toString("base64")}` : `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
    const dims = isSvg ? svgDims(td.decode(bytes)) : null;
    return `<img class="bb-logo" src="${src}" alt="${escapeHtml(brain.meta.display_name)}" data-logo="file" data-natural="${dims ? `${dims.w}x${dims.h}` : ""}" data-on="${onDark ? "dark" : "light"}">`;
  }
  return `<span class="bb-wordmark" data-logo="wordmark" data-on="${onDark ? "dark" : "light"}">${escapeHtml(brain.meta.display_name)}</span>`;
}

function svgDims(svg: string): { w: number; h: number } | null {
  const vb = svg.match(/viewBox="\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)"/);
  if (vb) return { w: +vb[1]!, h: +vb[2]! };
  const w = svg.match(/\swidth="([\d.]+)/)?.[1];
  const h = svg.match(/\sheight="([\d.]+)/)?.[1];
  return w && h ? { w: +w, h: +h } : null;
}

/** Image slot → <img>. "placeholder" renders a deterministic token-coloured SVG; a brain asset path renders that file. */
export function imageSnippet(value: unknown, alt: string | undefined, brain: Brain, seed: string, crop?: string): string {
  const roles = colorRoles(brain.tokens);
  const altAttr = alt == null ? "" : ` alt="${escapeHtml(alt)}"`;
  const pos = crop === "top" ? "50% 0%" : crop === "bottom" ? "50% 100%" : "50% 50%";
  const style = crop ? ` style="object-position:${pos}"` : "";
  if (typeof value === "string" && value !== "placeholder" && brain.files.has(value)) {
    const bytes = brain.files.get(value)!;
    const mime = value.endsWith(".svg") ? "image/svg+xml" : value.endsWith(".png") ? "image/png" : "image/jpeg";
    return `<img class="bb-image" src="data:${mime};base64,${Buffer.from(bytes).toString("base64")}"${altAttr}${style} data-image="file">`;
  }
  if (typeof value === "string" && /^data:image\//.test(value)) return `<img class="bb-image" src="${value}"${altAttr}${style} data-image="data">`;
  const a = roles.accent ?? "#888888";
  const t = roles.text ?? "#000000";
  // "placeholder", "placeholder-2", "placeholder-3" pick one of three deterministic shapes
  const pick = typeof value === "string" && /^placeholder-(\d)$/.test(value) ? Number(value.slice(-1)) - 1 : [...seed].reduce((s, c) => s + c.charCodeAt(0), 0);
  const n = ((pick % 3) + 3) % 3;
  const shapes = [
    `<circle cx="640" cy="420" r="300" fill="${a}"/>`,
    `<rect x="240" y="180" width="800" height="480" rx="120" fill="${a}"/>`,
    `<path d="M0 760 C 320 420 640 920 1280 360 V 840 H 0 Z" fill="${a}"/>`,
  ][n];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 840"><rect width="1280" height="840" fill="${t}" opacity="0.08"/>${shapes}</svg>`;
  return `<img class="bb-placeholder" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}"${altAttr}${style} data-image="placeholder">`;
}

/** Full HTML document for one render. Pure function of its inputs (no dates, no randomness). */
export function buildHtml(input: BuildInput): BuiltHtml {
  const { template, brain, lang } = input;
  const fmt = getFormat(template, input.formatId);
  const { width, height } = formatPx(fmt);
  const variant = input.variant ?? template.def.variants?.[0] ?? "a";
  const variantCss = template.variants[variant] ?? "";
  const roles = colorRoles(brain.tokens);
  const palette = allColors(brain.tokens);
  const onAccent = bestOn(roles.accent ?? "#000000", palette);
  const onAction = bestOn(roles.action ?? roles.accent ?? "#000000", palette);
  const fonts = fontFamilies(brain.tokens);
  const missingFonts = fonts.all.filter((f) => !/^(system-ui|sans-serif|serif|monospace|Georgia|Arial|Helvetica)$/i.test(f) && !fontAvailable(f, brain.files));
  // substitute: a pinned family of the same class, so the render is deterministic and the checker knows the mapping
  const substitutes: Record<string, string> = {};
  for (const f of missingFonts) substitutes[f] = /serif|garamond|playfair|merriweather|lora|baskerville|crimson|cormorant|times|georgia/i.test(f) && !/sans/i.test(f) ? "Fraunces" : "Inter";
  const typo = (brain.tokens as { typography?: Record<string, { $value?: unknown }> }).typography ?? {};
  const substituteCss = Object.keys(substitutes).length
    ? `:root{${Object.entries(typo)
        .map(([role, t]) => {
          const v = t?.$value;
          const stack = Array.isArray(v) ? (v as string[]) : typeof v === "string" ? [v] : null;
          if (!stack || !substitutes[stack[0]!]) return "";
          return `--bb-typography-${role}: "${substitutes[stack[0]!]}", ${stack.slice(1).map((s) => (/\s/.test(s) ? `"${s}"` : s)).join(", ")};`;
        })
        .join("")}}`
    : "";
  // accent used as text on the ground: keep it only when it reads (AA for large text), else the text colour
  const accentText = roles.accent && roles.background && contrast(roles.accent, roles.background) >= 3 ? roles.accent : (roles.text ?? "#000000");
  const safe = fmt.safe_zone ?? {};
  const scale = fmt.unit === "mm" ? width / fmt.width : 1; // safe zones are given in px of the rendered page unless mm
  const sz = (v?: number) => `${Math.round((v ?? 0) * (fmt.unit === "mm" ? 1 : 1) * (scale === 1 ? 1 : 1))}px`;
  // Inverted variants (b) put text on the text colour: the ground is dark when the role text colour is dark.
  const groundIsDark = variant === "b" ? luminanceIsDark(roles.text ?? "#000") : variant === "c" ? luminanceIsDark(roles.accent ?? "#000") : luminanceIsDark(roles.background ?? "#fff");
  const data: Record<string, unknown> = { ...input.slots, logo: logoSnippet(brain, groundIsDark) };
  for (const slot of template.def.slots) {
    if (slot.type === "image" && input.slots[slot.id]) data[slot.id] = imageSnippet(input.slots[slot.id], input.slots[`${slot.id}_alt`] as string | undefined, brain, slot.id, input.slots[`${slot.id}_crop`] as string | undefined);
    if (slot.type === "list" && slot.id === "logos" && Array.isArray(input.slots[slot.id]))
      data[slot.id] = (input.slots[slot.id] as unknown[]).map((v, i) => imageSnippet(v, `Logo ${i + 1}`, brain, `logo${i}`));
  }
  let pageCount = 1;
  if (fmt.pages) {
    const perPage = template.def.slots.find((s) => s.per_page);
    const items = perPage ? ((input.slots[perPage.id] as unknown[]) ?? []).length : 0;
    pageCount = items + 2;
  }
  data.pageCount = pageCount;
  const body = renderTemplate(template.layoutHtml, data);
  const isSheets = body.includes("bb-sheet");
  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<style>
${fontFaceCss([...fonts.all, ...Object.values(substitutes)], brain.files)}
${tokensToCss(brain.tokens)}
${substituteCss}
:root { --bb-w: ${width}px; --bb-h: ${height}px; --bb-safe-top: ${sz(safe.top)}; --bb-safe-bottom: ${sz(safe.bottom)}; --bb-safe-left: ${sz(safe.left)}; --bb-safe-right: ${sz(safe.right)}; --bb-color-derived-on-accent: ${onAccent}; --bb-color-derived-on-action: ${onAction}; --bb-color-derived-accent-text: ${accentText}; }
@page { size: ${width}px ${height}px; margin: 0; }
${BASE_CSS}
${template.layoutCss}
${variantCss}
</style>
</head>
<body>
<div class="bb-page" data-format="${fmt.id}" data-template="${template.def.id}" data-variant="${variant}" data-lang="${lang}" style="${isSheets ? `height:auto;` : ""}">
${body}
</div>
</body>
</html>`;
  return { html, width, height, pageCount, missingFonts, substitutes, derived: { onAccent, onAction } };
}

function luminanceIsDark(hex: string): boolean {
  const n = Number.parseInt(hex.replace("#", "").slice(0, 6), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}
