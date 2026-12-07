/** Helpers over DTCG tokens: flatten, resolve references, derive CSS variables (--bb-*). */

export interface FlatToken {
  path: string;
  type: string | undefined;
  value: unknown;
  description?: string;
}

export function flattenTokens(tokens: Record<string, unknown>): FlatToken[] {
  const out: FlatToken[] = [];
  const walk = (node: Record<string, unknown>, path: string[], inherited: string | undefined) => {
    const type = (node.$type as string | undefined) ?? inherited;
    if ("$value" in node) {
      out.push({ path: path.join("."), type, value: node.$value, description: node.$description as string | undefined });
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (k.startsWith("$") || typeof v !== "object" || v === null) continue;
      walk(v as Record<string, unknown>, [...path, k], type);
    }
  };
  walk(tokens, [], undefined);
  return out;
}

/** Resolve {a.b.c} references (max depth 10). */
export function resolveTokens(tokens: Record<string, unknown>): Map<string, FlatToken> {
  const flat = new Map(flattenTokens(tokens).map((t) => [t.path, t]));
  const resolve = (v: unknown, depth = 0): unknown => {
    if (typeof v === "string") {
      const m = v.match(/^\{([a-zA-Z0-9_.-]+)\}$/);
      if (m) {
        if (depth > 10) throw new Error(`token reference loop at ${v}`);
        const t = flat.get(m[1]!);
        if (!t) throw new Error(`unknown token reference ${v}`);
        return resolve(t.value, depth + 1);
      }
    }
    return v;
  };
  const out = new Map<string, FlatToken>();
  for (const [p, t] of flat) out.set(p, { ...t, value: resolve(t.value) });
  return out;
}

/** Token value → CSS string. */
export function cssValue(t: FlatToken): string {
  const v = t.value;
  if (Array.isArray(v)) {
    if (t.type === "cubicBezier") return `cubic-bezier(${v.join(", ")})`;
    return v.map((s) => (typeof s === "string" && /\s/.test(s) ? `"${s}"` : String(s))).join(", ");
  }
  if (typeof v === "object" && v !== null) {
    const o = v as Record<string, unknown>;
    if ("value" in o && "unit" in o) return `${o.value}${o.unit}`;
    return "";
  }
  return String(v);
}

/** Every token as a --bb-<path> custom property; nested dimension scales expand to --bb-<path>-<key>. */
export function tokensToCss(tokens: Record<string, unknown>, selector = ":root"): string {
  const lines: string[] = [];
  for (const [path, t] of resolveTokens(tokens)) {
    const name = `--bb-${path.replace(/\./g, "-")}`;
    if (typeof t.value === "object" && t.value !== null && !Array.isArray(t.value) && !("value" in (t.value as object))) {
      for (const [k, v] of Object.entries(t.value as Record<string, unknown>)) lines.push(`  ${name}-${k}: ${String(v)};`);
      continue;
    }
    const css = cssValue(t);
    if (css) lines.push(`  ${name}: ${css};`);
  }
  return `${selector} {\n${lines.join("\n")}\n}\n`;
}

/** Colour roles (background/text/accent/action) resolved to hex. */
export function colorRoles(tokens: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, t] of resolveTokens(tokens)) {
    const m = path.match(/^color\.role\.([a-z-]+)$/);
    if (m && typeof t.value === "string") out[m[1]!] = t.value.toUpperCase();
  }
  return out;
}

export function allColors(tokens: Record<string, unknown>): string[] {
  const set = new Set<string>();
  for (const t of resolveTokens(tokens).values())
    if (t.type === "color" && typeof t.value === "string" && t.value.startsWith("#")) set.add(t.value.toUpperCase());
  return [...set];
}

export function fontFamilies(tokens: Record<string, unknown>): { heading: string[]; body: string[]; all: string[] } {
  const r = resolveTokens(tokens);
  const fam = (p: string) => {
    const v = r.get(p)?.value;
    return Array.isArray(v) ? (v as string[]) : typeof v === "string" ? [v] : [];
  };
  const heading = fam("typography.heading");
  const body = fam("typography.body");
  // `all` = the primary family of every fontFamily token; fallbacks are not brand fonts
  const all = new Set<string>();
  for (const t of r.values()) {
    if (t.type !== "fontFamily") continue;
    const first = Array.isArray(t.value) ? (t.value as string[])[0] : String(t.value);
    if (first) all.add(first);
  }
  return { heading, body, all: [...all] };
}
