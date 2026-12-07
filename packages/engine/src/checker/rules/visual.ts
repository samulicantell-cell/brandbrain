import { allColors, fontFamilies } from "../../brain/tokens.ts";
import { contrast, over, parseColor, toHex } from "../../renderer/color.ts";
import type { Finding, Rule } from "../types.ts";

const firstFamily = (stack: string) => stack.split(",")[0]!.trim().replace(/^["']|["']$/g, "");

/** colours: only token values; WCAG AA contrast (4.5:1 text, 3:1 large ≥ 24px or ≥ 18.66px bold). */
export const colorsRule: Rule = (ctx) => {
  const out: Finding[] = [];
  const { layout, brain } = ctx;
  if (!layout) return out;
  const palette = new Set(allColors(brain.tokens));
  const seen = new Set<string>();
  const painted = [...layout.colors, ...layout.slots.flatMap((s) => [s.color, s.background])];
  for (const c of painted) {
    const p = parseColor(c);
    if (!p || p[3] === 0) continue;
    const hex = p[3] < 1 ? "" : toHex(p);
    if (hex && !palette.has(hex) && !seen.has(hex)) {
      seen.add(hex);
      out.push({ id: "colors.token-only", severity: "block", location: "page", message: `colour ${hex} is not a brand token` });
    }
  }
  for (const s of layout.slots) {
    if (!s.text || s.kind === "logo" || s.lines === 0) continue;
    const fg = parseColor(s.color);
    const bgc = parseColor(s.background);
    if (!fg || !bgc) continue;
    const fgHex = fg[3] < 1 ? over(s.color, s.background) : toHex(fg);
    const k = contrast(fgHex, toHex(bgc));
    const large = s.fontSize >= 24 || (s.fontSize >= 18.66 && s.fontWeight >= 700);
    const need = large ? 3 : 4.5;
    if (k < need) out.push({ id: "colors.contrast", severity: "block", location: s.slot, message: `contrast ${k.toFixed(2)}:1 < ${need}:1 (${fgHex} on ${toHex(bgc)})` });
  }
  return out;
};

/** typography: brand fonts only, scale sizes only, line-height 1.05–1.6, no orphan in headlines. */
export const typographyRule: Rule = (ctx) => {
  const out: Finding[] = [];
  const { layout, brain } = ctx;
  if (!layout) return out;
  const fonts = fontFamilies(brain.tokens);
  const subs = ctx.fontSubstitutes ?? {};
  const allowed = new Set([...fonts.all, ...Object.values(subs)].map((f) => f.toLowerCase()));
  const substituted = new Set(Object.values(subs).map((f) => f.toLowerCase()));
  for (const s of layout.slots) {
    if (!s.text || s.kind === "logo") continue;
    const fam = firstFamily(s.fontFamily).toLowerCase();
    if (!allowed.has(fam)) out.push({ id: "typography.brand-fonts", severity: "block", location: s.slot, message: `font "${firstFamily(s.fontFamily)}" is not a brand font (${fonts.all.join(", ")})` });
    else if (substituted.has(fam)) out.push({ id: "typography.substitute", severity: "warn", location: s.slot, message: `brand font substituted with ${firstFamily(s.fontFamily)} (no font file; licence or file missing)` });
    const ratio = s.lineHeight / s.fontSize;
    if (ratio < 1.0 || ratio > 1.6) out.push({ id: "typography.line-height", severity: "warn", location: s.slot, message: `line-height ${ratio.toFixed(2)} outside 1.0–1.6` });
    if (s.kind === "headline" && s.lines >= 2 && s.lastLineWords === 1 && s.text.split(/\s+/).length >= 4) {
      const _words = s.text.split(/\s+/);
      const join = (t: string) => {
        const w = t.split(/\s+/);
        return w.length < 2 ? t : `${w.slice(0, -2).join(" ")} ${w.slice(-2).join("\u00a0")}`.trim();
      };
      out.push({ id: "typography.orphan", severity: "autofix", location: s.slot, message: "headline ends with a single word on the last line", fix: join(s.text), apply: join });
    }
  }
  // scale sizes: template sizes are vw-based; warn when a body/meta size is below the smallest scale step
  const scale = Object.values((brain.tokens as { typography?: { scale?: { $value?: Record<string, string> } } }).typography?.scale?.$value ?? {}).map((v) => Number.parseFloat(v));
  const min = scale.length ? Math.min(...scale) : 12;
  for (const s of layout.slots) if (s.text && s.lines > 0 && s.fontSize < min) out.push({ id: "typography.scale", severity: "warn", location: s.slot, message: `font size ${s.fontSize.toFixed(1)}px below the smallest scale step ${min}px` });
  return out;
};

/** layout: overflow, line counts, safe zones. */
export const layoutRule: Rule = (ctx) => {
  const out: Finding[] = [];
  const { layout, template } = ctx;
  if (!layout) return out;
  const fmt = template?.def.formats.find((f) => f.id === ctx.formatId);
  const safe = fmt?.safe_zone ?? {};
  for (const s of layout.slots) {
    if (s.overflow) out.push({ id: "layout.overflow", severity: "block", location: s.slot, message: `content overflows its box (${s.lines} lines)` });
    const def = template?.def.slots.find((d) => d.id === s.slot.replace(/\[.*$/, ""));
    const maxLines = def?.max_lines;
    if (maxLines && s.lines > maxLines) out.push({ id: "layout.lines", severity: "block", location: s.slot, message: `${s.lines} lines > ${maxLines}` });
    const b = s.box;
    const tol = 1;
    if (b.w > 0 && (b.x < (safe.left ?? 0) - tol || b.y < (safe.top ?? 0) - tol || b.x + b.w > layout.width - (safe.right ?? 0) + tol || b.y + b.h > layout.height - (safe.bottom ?? 0) + tol)) {
      out.push({ id: "layout.safe-zone", severity: "block", location: s.slot, message: `outside the safe zone (${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}×${Math.round(b.h)})` });
    }
  }
  return out;
};

/** logo: clear space, minimum size, right version for the ground, no stretching. */
export const logoRule: Rule = (ctx) => {
  const out: Finding[] = [];
  const { layout, brain } = ctx;
  if (!layout) return out;
  const minPx = brain.meta.logo?.min_size_px ?? 24;
  const logos = layout.slots.filter((s) => s.kind === "logo");
  for (const l of logos) {
    const img = l.image;
    const h = img ? img.renderedH : l.box.h;
    if (h > 0 && h < minPx) out.push({ id: "logo.min-size", severity: "block", location: l.slot, message: `logo ${Math.round(h)}px < minimum ${minPx}px` });
    if (img?.naturalW && img.naturalH && img.renderedW && img.renderedH) {
      const natural = img.naturalW / img.naturalH;
      const rendered = img.renderedW / img.renderedH;
      if (Math.abs(natural - rendered) / natural > 0.03) out.push({ id: "logo.stretch", severity: "block", location: l.slot, message: `logo aspect ${rendered.toFixed(2)} differs from natural ${natural.toFixed(2)}` });
    }
    // clear space = logo height on every side (no other slot box within that distance)
    const clear = h;
    for (const s of layout.slots) {
      if (s === l || s.kind === "logo" || !s.text || s.page !== l.page) continue;
      const gapX = Math.max(s.box.x - (l.box.x + l.box.w), l.box.x - (s.box.x + s.box.w));
      const gapY = Math.max(s.box.y - (l.box.y + l.box.h), l.box.y - (s.box.y + s.box.h));
      if (gapX < clear && gapY < clear) out.push({ id: "logo.clear-space", severity: "warn", location: l.slot, message: `"${s.slot}" is inside the logo clear space (${Math.round(Math.max(gapX, gapY))}px < ${Math.round(clear)}px)` });
    }
    // version for the ground: a file logo meant for light on a dark ground (or vice versa)
    if (img?.on && brain.meta.logo?.on_dark) {
      const bg = parseColor(l.background);
      if (bg) {
        const dark = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2] < 128;
        if (dark !== (img.on === "dark")) out.push({ id: "logo.version", severity: "block", location: l.slot, message: `logo version for ${img.on} ground used on a ${dark ? "dark" : "light"} ground` });
      }
    }
  }
  return out;
};

/** accessibility: alt texts, reading order (DOM order = slot order), AA contrast is in colorsRule. */
export const accessibilityRule: Rule = (ctx) => {
  const out: Finding[] = [];
  const { layout, template } = ctx;
  if (!layout) return out;
  for (const s of layout.slots) {
    if (s.image && s.image.kind !== "wordmark" && s.kind !== "logo" && (s.image.alt == null || s.image.alt.trim() === "")) {
      out.push({ id: "a11y.alt", severity: "block", location: s.slot, message: "image without alt text" });
    }
  }
  if (template) {
    const order = template.def.slots.map((s) => s.id);
    const seen = layout.slots.filter((s) => s.page === 1 && s.kind !== "logo").map((s) => s.slot.replace(/\[.*$/, ""));
    const idx = seen.map((s) => order.indexOf(s)).filter((i) => i >= 0);
    for (let i = 1; i < idx.length; i++) if (idx[i]! < idx[i - 1]!) {
      out.push({ id: "a11y.reading-order", severity: "warn", location: "page", message: "DOM order differs from the template's slot order (screen readers follow DOM order)" });
      break;
    }
  }
  return out;
};
