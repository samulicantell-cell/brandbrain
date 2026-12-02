/** Colour math for the checker and the renderer (WCAG 2.x relative luminance and contrast). No model, no deps. */

export function parseColor(s: string): [number, number, number, number] | null {
  const t = s.trim().toLowerCase();
  const hex = t.match(/^#([0-9a-f]{3,8})$/);
  if (hex) {
    let h = hex[1]!;
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
    const n = Number.parseInt(h.slice(0, 6), 16);
    const a = h.length === 8 ? Number.parseInt(h.slice(6, 8), 16) / 255 : 1;
    return [n >> 16, (n >> 8) & 255, n & 255, a];
  }
  const rgb = t.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/);
  if (rgb) {
    const a = rgb[4] ? (rgb[4].endsWith("%") ? Number.parseFloat(rgb[4]) / 100 : Number.parseFloat(rgb[4])) : 1;
    return [Math.round(+rgb[1]!), Math.round(+rgb[2]!), Math.round(+rgb[3]!), a];
  }
  if (t === "transparent") return [0, 0, 0, 0];
  if (t === "white") return [255, 255, 255, 1];
  if (t === "black") return [0, 0, 0, 1];
  return null;
}

export function toHex(c: [number, number, number, number?] | string): string {
  const v = typeof c === "string" ? parseColor(c) : c;
  if (!v) return "";
  return `#${[v[0], v[1], v[2]].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

export function luminance(c: string): number {
  const v = parseColor(c);
  if (!v) return 0;
  const [r, g, b] = [v[0], v[1], v[2]].map((n) => {
    const s = n / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Composite a translucent colour over a background. */
export function over(fg: string, bg: string): string {
  const f = parseColor(fg);
  const b = parseColor(bg);
  if (!f || !b) return bg;
  const a = f[3];
  return toHex([f[0] * a + b[0] * (1 - a), f[1] * a + b[1] * (1 - a), f[2] * a + b[2] * (1 - a), 1]);
}

/** The token colour with the best contrast against `base`. */
export function bestOn(base: string, candidates: string[]): string {
  let best = candidates[0] ?? "#FFFFFF";
  let bestC = 0;
  for (const c of candidates) {
    const k = contrast(base, c);
    if (k > bestC) {
      bestC = k;
      best = c;
    }
  }
  return best;
}
