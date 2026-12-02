/**
 * Import a hand-written brain folder into the canonical format.
 * - Canonical folders (brand.md + meta.json) are loaded, completed and validated.
 * - Free-form folders (Markdown + optional tokens) are normalised: brand.md ≤ 200 lines with 10–20 hard rules,
 *   tokens.json (DTCG) proposed from an existing tokens file or from colours/fonts named in the text,
 *   voice/<lang>.md proposed from "we say / never say" lines, meta.json with confidence: confirmed for what the
 *   human wrote and medium for what we inferred (listed in open_points). Originals are kept under source/.
 */
import { basename } from "node:path";
import { brainFromFiles, readFolder, text } from "./load.ts";
import { attachGenerated } from "./skill.ts";
import type { Brain, Confidence, Language, Meta } from "./types.ts";

const te = new TextEncoder();
const KNOWN_FONTS = [
  "Inter", "Fraunces", "DM Sans", "Antonio", "Instrument Serif", "Roboto", "Helvetica Neue", "Helvetica", "Arial",
  "Georgia", "Montserrat", "Open Sans", "Lato", "Poppins", "Source Sans", "Playfair Display", "Work Sans", "IBM Plex Sans",
  "Space Grotesk", "Manrope", "Barlow", "Oswald", "Raleway", "Nunito", "Merriweather", "PT Sans", "Fira Sans", "Rubik",
];

export interface ImportReport {
  brain: Brain;
  proposals: string[];
  mode: "canonical" | "handwritten";
}

export function importFolder(dir: string): ImportReport {
  const files = readFolder(dir);
  const slug = slugify(basename(dir));
  if (files.has("brand.md") && files.has("meta.json")) {
    const brain = brainFromFiles(files);
    const proposals = completeCanonical(brain);
    attachGenerated(brain);
    return { brain, proposals, mode: "canonical" };
  }
  return importHandwritten(files, slug);
}

function completeCanonical(brain: Brain): string[] {
  const proposals: string[] = [];
  const conf = brain.meta.confidence ?? {};
  for (const field of ["colors", "typography", "voice", "claims", "rules"]) if (!conf[field]) conf[field] = "confirmed";
  brain.meta.confidence = conf;
  if (!brain.files.has("facts/names.json")) {
    const names = { brand: brain.meta.display_name, names: [{ canonical: brain.meta.display_name, kind: "brand", never_translate: true }] };
    brain.names = names;
    brain.files.set("facts/names.json", te.encode(`${JSON.stringify(names, null, 2)}\n`));
    proposals.push("facts/names.json created with the brand name");
  }
  if (!brain.files.has("voice/terms.json")) {
    const terms = proposeTerms(brain.brandMd);
    brain.terms = terms;
    brain.files.set("voice/terms.json", te.encode(`${JSON.stringify(terms, null, 2)}\n`));
    proposals.push(`voice/terms.json proposed (${terms.banned?.length ?? 0} banned words)`);
  }
  if (!brain.files.has("CHANGELOG.md")) brain.files.set("CHANGELOG.md", te.encode("# Changelog\n"));
  brain.files.set("meta.json", te.encode(`${JSON.stringify(brain.meta, null, 2)}\n`));
  return proposals;
}

export function importHandwritten(files: Map<string, Uint8Array>, slug: string): ImportReport {
  const proposals: string[] = [];
  const mdFiles = [...files.keys()].filter((p) => p.endsWith(".md"));
  const mainPath = pickMain(mdFiles);
  const main = text(files.get(mainPath));
  const allMd = mdFiles.map((p) => text(files.get(p))).join("\n\n");
  const title = (main.match(/^#\s+(.+)$/m)?.[1] ?? slug).replace(/\s+brand brain$/i, "").trim();
  const displayName = title.split(/[·—-]/)[0]!.trim() || slug;
  const lang = detectLanguage(main);
  const oneLine = firstParagraph(main);

  // tokens: existing file or proposed from the text
  const tokenPath = [...files.keys()].find((p) => /(^|\/)tokens\.json$/.test(p));
  const conf: Record<string, Confidence> = {};
  const openPoints: string[] = [];
  let tokens: Record<string, unknown>;
  if (tokenPath) {
    tokens = toDtcg(JSON.parse(text(files.get(tokenPath))), allMd);
    conf.colors = "confirmed";
    conf.typography = tokens.typography && Object.keys(tokens.typography as object).length > 1 ? "confirmed" : "medium";
    proposals.push(`tokens.json converted to DTCG from ${tokenPath}`);
  } else {
    const found = findColors(allMd);
    const fonts = findFonts(allMd);
    tokens = tokensFromText(found, fonts, allMd);
    conf.colors = found.length ? "confirmed" : "low";
    conf.typography = fonts.length ? "confirmed" : "low";
    proposals.push(`tokens.json proposed from text: ${found.length} colours, ${fonts.length} fonts`);
  }
  const roles = (tokens.color as Record<string, unknown>)?.role;
  if (roles) {
    conf.color_roles = "medium";
    openPoints.push("Colour roles (background / text / accent / action) were inferred from the text. Confirm them.");
  }

  // voice
  const voice = proposeVoice(allMd, lang);
  if (voice) {
    files.set(`voice/${lang}.md`, te.encode(voice));
    conf.voice = "confirmed";
    proposals.push(`voice/${lang}.md proposed from the text's own examples`);
  } else {
    conf.voice = "low";
    openPoints.push("No we-say / never-say examples found. Add voice/<lang>.md.");
  }
  const terms = proposeTerms(allMd);

  // rules
  const rules = proposeRules(allMd);
  conf.rules = rules.length >= 10 ? "confirmed" : "medium";
  if (rules.length < 10) openPoints.push(`Only ${rules.length} rule-like statements found; filler rules added for the minimum. Review the Hard rules.`);
  while (rules.length < 10) rules.push(`Follow the written guideline in source/${mainPath} where this page is silent.`);

  const brandMd = composeBrandMd({ displayName, oneLine, main, allMd, rules, lang });

  // move originals under source/
  const out = new Map<string, Uint8Array>();
  for (const [p, b] of files) {
    if (p.startsWith("voice/")) out.set(p, b);
    else if (/\.(woff2?|ttf|otf|svg|png|jpg|jpeg)$/i.test(p)) out.set(`assets/${basename(p)}`, b);
    else out.set(`source/${p}`, b);
  }
  const meta: Meta = {
    name: slug,
    display_name: displayName,
    languages: lang === "fi" ? ["fi", "sv", "en"] : ["en"],
    status: "draft",
    version: 0,
    sources: [{ kind: "handwritten", file: mainPath, date: new Date().toISOString().slice(0, 10) }],
    confidence: { ...conf, claims: "low", logo: files.has("assets") ? "confirmed" : "low" },
    open_points: [...openPoints, "No sourced claims: numbers and superlatives are blocked until facts/claims.json has sources."],
  };
  const names = { brand: displayName, names: [{ canonical: displayName, kind: "brand", never_translate: true }, ...proposeProductNames(allMd, displayName)] };
  out.set("brand.md", te.encode(brandMd));
  out.set("tokens.json", te.encode(`${JSON.stringify(tokens, null, 2)}\n`));
  out.set("meta.json", te.encode(`${JSON.stringify(meta, null, 2)}\n`));
  out.set("facts/claims.json", te.encode("[]\n"));
  out.set("facts/names.json", te.encode(`${JSON.stringify(names, null, 2)}\n`));
  out.set("voice/terms.json", te.encode(`${JSON.stringify(terms, null, 2)}\n`));
  out.set("CHANGELOG.md", te.encode(`# Changelog\n\n## v0 — ${meta.sources[0]!.date}\n- Imported from hand-written brain (${mainPath}).\n`));
  const brain = brainFromFiles(out);
  attachGenerated(brain);
  return { brain, proposals, mode: "handwritten" };
}

// ---------- heuristics (deterministic, no model) ----------

function pickMain(md: string[]): string {
  const order = ["brand.md", "CLAUDE.md", "brand-book.md", "README.md"];
  for (const o of order) {
    const hit = md.find((p) => basename(p).toLowerCase() === o.toLowerCase());
    if (hit) return hit;
  }
  return md.sort((a, b) => a.length - b.length)[0] ?? "brand.md";
}

export function detectLanguage(s: string): Language {
  const fi = (s.match(/\b(ja|ei|on|aina|vain|koskaan|myös|tai|kun|että|seuran|väri|teksti)\b/gi) ?? []).length;
  const sv = (s.match(/\b(och|inte|alltid|bara|aldrig|också|eller|när|att)\b/gi) ?? []).length;
  const en = (s.match(/\b(and|the|never|always|only|with|that|when|not)\b/gi) ?? []).length;
  if (fi >= sv && fi >= en) return "fi";
  return sv > en ? "sv" : "en";
}

function firstParagraph(md: string): string {
  const lines = md.split("\n");
  let i = 0;
  while (i < lines.length && (lines[i]!.startsWith("#") || !lines[i]!.trim())) i++;
  const out: string[] = [];
  while (i < lines.length && lines[i]!.trim() && !lines[i]!.startsWith("#") && !lines[i]!.startsWith("|")) out.push(lines[i++]!.trim());
  return out.join(" ").replace(/\s+/g, " ").slice(0, 400);
}

export function findColors(md: string): { name: string; hex: string; note: string }[] {
  const out: { name: string; hex: string; note: string }[] = [];
  const seen = new Set<string>();
  for (const m of md.matchAll(/([A-Za-zÀ-ÿ][\wÀ-ÿ-]*)?\s*[=:]?\s*(#[0-9A-Fa-f]{6})\b/g)) {
    const hex = m[2]!.toUpperCase();
    if (seen.has(hex)) continue;
    seen.add(hex);
    const rawName = (m[1] ?? "").toLowerCase();
    let name = slugify(rawName && !/^(ja|and|or|tai|on|is|the|hex|value)$/.test(rawName) ? rawName : `color-${out.length + 1}`);
    if (out.some((c) => c.name === name)) name = `${name}-${out.length + 1}`;
    const lineStart = md.lastIndexOf("\n", m.index!) + 1;
    const lineEnd = md.indexOf("\n", m.index!);
    out.push({ name, hex, note: md.slice(lineStart, lineEnd < 0 ? undefined : lineEnd).trim().slice(0, 160) });
  }
  return out;
}

export function findFonts(md: string): string[] {
  const out: string[] = [];
  for (const f of KNOWN_FONTS) if (new RegExp(`\\b${f.replace(/\s/g, "\\s")}\\b`, "i").test(md) && !out.includes(f)) out.push(f);
  return out;
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

function tokensFromText(colors: { name: string; hex: string; note: string }[], fontsIn: string[], md = ""): Record<string, unknown> {
  // the font named on a line about headlines leads; the one named with body/meta/UI words follows
  const roleFont = (re: RegExp) => fontsIn.find((f) => md.split("\n").some((l) => new RegExp(`\\b${f}\\b`, "i").test(l) && re.test(l)));
  const headingFont = roleFont(/otsik|headline|heading|title|rubrik|display/i);
  const bodyFont = roleFont(/leipä|body|meta|\bui\b|copy|brödtext/i);
  const fonts = [...new Set([headingFont, bodyFont, ...fontsIn].filter((f): f is string => Boolean(f)))];
  const color: Record<string, unknown> = {};
  for (const c of colors) color[c.name] = { $type: "color", $value: c.hex, $description: c.note };
  if (colors.length) {
    const byLum = [...colors].sort((a, b) => luminance(a.hex) - luminance(b.hex));
    const darkest = byLum[0]!;
    const lightest = byLum[byLum.length - 1]!;
    // background = the first-mentioned main colour; text = the far end of the luminance range; accent = next distinct
    const background = colors[0]!;
    const textC = luminance(background.hex) < 0.4 ? lightest : darkest;
    const accent = colors.find((c) => c !== background && c !== textC) ?? textC;
    color.role = {
      background: { $type: "color", $value: `{color.${background.name}}` },
      text: { $type: "color", $value: `{color.${textC.name}}` },
      accent: { $type: "color", $value: `{color.${accent.name}}` },
      action: { $type: "color", $value: `{color.${accent.name}}` },
    };
  }
  const heading = fonts[0] ?? "Inter";
  const body = bodyFont ?? fonts.find((f) => f !== heading && /sans|inter|roboto|dm|work|manrope/i.test(f)) ?? fonts[fonts.length - 1] ?? "Inter";
  return {
    $schema: "https://www.designtokens.org/schema/2025.10.json",
    color,
    typography: {
      heading: { $type: "fontFamily", $value: [heading, heading.match(/serif/i) ? "Georgia" : "system-ui", heading.match(/serif/i) ? "serif" : "sans-serif"] },
      body: { $type: "fontFamily", $value: [body, "system-ui", "sans-serif"] },
      ...(fonts[1] && fonts[1] !== body && fonts[1] !== heading ? { accent: { $type: "fontFamily", $value: [fonts[1]] } } : {}),
      scale: { $type: "dimension", $value: { xs: "12px", sm: "14px", md: "16px", lg: "22px", xl: "32px", xxl: "48px" } },
    },
    space: { unit: { $type: "dimension", $value: "8px" } },
    radius: { card: { $type: "dimension", $value: "16px" }, button: { $type: "dimension", $value: "999px" } },
    motion: {
      fast: { $type: "duration", $value: "110ms" },
      base: { $type: "duration", $value: "220ms" },
      slow: { $type: "duration", $value: "400ms" },
      ease: { $type: "cubicBezier", $value: [0.2, 0, 0.1, 1] },
    },
  };
}

/** Convert a loose token tree (values with $value, maybe $status/$note, no $type) into DTCG. */
export function toDtcg(raw: Record<string, unknown>, md: string): Record<string, unknown> {
  const inferType = (v: unknown, key: string): string | undefined => {
    if (typeof v === "string") {
      if (/^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/.test(v)) return "color";
      if (/^-?[0-9.]+(px|rem|pt)$/.test(v)) return "dimension";
      if (/^[0-9.]+m?s$/.test(v)) return "duration";
      if (/font|family/i.test(key)) return "fontFamily";
      return "string";
    }
    if (typeof v === "number") return /radius|size|width|height|gap|pad|margin|x$|y$|w$|h$/i.test(key) ? "dimension" : "number";
    if (Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === "number")) return "cubicBezier";
    if (Array.isArray(v) && v.every((n) => typeof n === "string")) return "fontFamily";
    return undefined;
  };
  const conv = (node: unknown, key: string): unknown => {
    if (typeof node !== "object" || node === null || Array.isArray(node)) return node;
    const o = node as Record<string, unknown>;
    if ("$value" in o) {
      let value = o.$value;
      let type = (o.$type as string | undefined) ?? inferType(value, key);
      if (type === "dimension" && typeof value === "number") value = `${value}px`;
      if (type === "string" || type === undefined) {
        type = typeof value === "number" ? "number" : "string";
      }
      const desc = [o.$note, o.$status ? `status: ${o.$status}` : null].filter(Boolean).join(" · ");
      const t: Record<string, unknown> = { $type: type, $value: value };
      if (desc) t.$description = String(desc);
      return t;
    }
    const g: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(o)) {
      if (k.startsWith("$")) {
        if (k === "$description" || k === "$type") g[k] = v;
        continue;
      }
      if (typeof v === "object" && v !== null && !Array.isArray(v)) g[slugify(k)] = conv(v, k);
      else if (v !== undefined && typeof v !== "object") {
        const type = inferType(v, k);
        g[slugify(k)] = { $type: type === "string" && typeof v === "number" ? "number" : type ?? "string", $value: type === "dimension" && typeof v === "number" ? `${v}px` : v };
      } else if (Array.isArray(v) && inferType(v, k)) g[slugify(k)] = { $type: inferType(v, k), $value: v };
    }
    return g;
  };
  const out = conv(raw, "") as Record<string, unknown>;
  out.$schema = "https://www.designtokens.org/schema/2025.10.json";
  const meta = raw.$meta as Record<string, unknown> | undefined;
  if (meta?.name) out.$description = String(meta.name);
  if (!out.color) out.color = {};
  // colour roles from common keys
  const colorGroup = out.color as Record<string, unknown>;
  const flat: Record<string, string> = {};
  const walk = (n: Record<string, unknown>, path: string[]) => {
    for (const [k, v] of Object.entries(n)) {
      if (k.startsWith("$") || typeof v !== "object" || v === null) continue;
      const o = v as Record<string, unknown>;
      if ("$value" in o && o.$type === "color") flat[[...path, k].join(".")] = String(o.$value);
      else walk(o, [...path, k]);
    }
  };
  walk(colorGroup, []);
  const pick = (re: RegExp) => Object.keys(flat).find((k) => re.test(k));
  if (!colorGroup.role && Object.keys(flat).length) {
    const bg = pick(/(^|\.)(bg|background|ground)$/) ?? Object.keys(flat)[0]!;
    const tx = pick(/(^|\.)text$/) ?? pick(/text/) ?? bg;
    const ac = pick(/(^|\.)accent$/) ?? pick(/primary|brand/) ?? tx;
    colorGroup.role = {
      background: { $type: "color", $value: `{color.${bg}}` },
      text: { $type: "color", $value: `{color.${tx}}` },
      accent: { $type: "color", $value: `{color.${ac}}` },
      action: { $type: "color", $value: `{color.${ac}}` },
    };
  }
  if (!out.typography) {
    const fonts = findFonts(md);
    const faces = (raw.font as Record<string, unknown> | undefined)?.faces as { family: string }[] | undefined;
    const families = [...new Set([...(faces ?? []).map((f) => f.family), ...fonts])];
    out.typography = {
      heading: { $type: "fontFamily", $value: [families[0] ?? "Inter", "system-ui", "sans-serif"] },
      body: { $type: "fontFamily", $value: [families.find((f) => /sans|inter|dm/i.test(f)) ?? families[families.length - 1] ?? "Inter", "system-ui", "sans-serif"] },
      scale: { $type: "dimension", $value: { xs: "12px", sm: "14px", md: "16px", lg: "22px", xl: "32px", xxl: "48px" } },
    };
  }
  return out;
}


/** Rule-like statements: imperative bullets with a modal/negation marker, ranked; notes and questions are skipped. */
export function proposeRules(md: string): string[] {
  const STRONG = /\b(never|always|only|must|aina|vain|koskaan|ainoa|aldrig|alltid|bara)\b|\bei\b|^no\s|\bno\b/i;
  const WEAK = /\b(not|inte|don't|avoid|vältä)\b/i;
  const NOISE = /interview|came up|needs .*call|source:|moved from|status:|\?|→|TODO|open\)|working\)|raised in|quotes?\b|permission|handover|snapshot|read the|repo wins|\bsee\b.*§/i;
  const scored: { line: string; score: number; i: number }[] = [];
  const seen = new Set<string>();
  let i = 0;
  for (const raw of md.split("\n")) {
    i++;
    const t = raw.trim();
    if (!t || t.startsWith("```") || t.startsWith("|") || t.startsWith("#") || t.startsWith("*") || t.startsWith(">")) continue;
    const line = t.replace(/^[-*]\s+/, "").replace(/^\d+[.)]\s+/, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
    if (line.length < 8 || line.length > 220) continue;
    let score = 0;
    if (STRONG.test(line)) score += 2;
    if (WEAK.test(line)) score += 1;
    if (!score) continue;
    if (NOISE.test(line)) score -= 3;
    if (line.length <= 120) score += 1;
    if (/`[^`]+\.md`/.test(line)) score -= 1;
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    scored.push({ line, score, i });
  }
  return scored
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, 20)
    .sort((a, b) => a.i - b.i)
    .map((r) => r.line);
}

function proposeVoice(md: string, lang: Language): string | null {
  const say: string[] = [];
  const never: string[] = [];
  for (const line of md.split("\n")) {
    const l = line.trim();
    const m = l.match(/^(?:[-*]\s*)?(?:\*\*)?(we say|sanomme|vi säger)(?:\*\*)?\s*[:：]?\s*(.+)$/i);
    const n = l.match(/^(?:[-*]\s*)?(?:\*\*)?(we never say|emme sano|never say|vi säger aldrig)(?:\*\*)?\s*[:：]?\s*(.+)$/i);
    if (n) never.push(...splitQuoted(n[2]!));
    else if (m) say.push(...splitQuoted(m[2]!));
    // "X", ei "Y" / "X", not "Y" pattern (preferred, not that) anywhere in the line
    const fi = l.match(/[“"]([^"”]+)[”"],\s*(?:ei|not|inte)\s*[“"]([^"”]+)[”"]/);
    if (fi) {
      say.push(fi[1]!);
      never.push(fi[2]!);
    }
  }
  if (!say.length && !never.length) return null;
  const h = { fi: ["ääni", "Sanomme", "Emme sano"], sv: ["röst", "Vi säger", "Vi säger aldrig"], en: ["voice", "We say", "We never say"] }[lang];
  const section = (channel: string) =>
    `## ${channel}\n${h[1]}: ${say.map((s) => `"${s}"`).join(" · ") || "—"}\n${h[2]}: ${never.map((s) => `"${s}"`).join(" · ") || "—"}\n`;
  return `# ${h[0]} (${lang})\n\n${section("Instagram")}\n${section(lang === "fi" ? "Verkkosivu" : lang === "sv" ? "Webb" : "Web")}\n${section(lang === "fi" ? "Uutiskirje" : lang === "sv" ? "Nyhetsbrev" : "Newsletter")}`;
}

function splitQuoted(s: string): string[] {
  const q = [...s.matchAll(/[“"”]([^“"”]+)[“"”]/g)].map((m) => m[1]!.trim());
  return q.length ? q : [s.replace(/^[“"”]|[“"”]$/g, "").trim()];
}

export function proposeTerms(md: string): { banned: string[]; glossary: Record<string, string>; spellings: Record<string, string> } {
  const banned = new Set<string>();
  for (const line of md.split("\n")) {
    const l = line.replace(/\*\*/g, "");
    const m = l.match(/(?:never say|emme sano|never use|ei koskaan|banned|kielletty|never)\s*[:：]?\s*(.+)$/i);
    if (m) for (const w of splitQuoted(m[1]!)) if (w.length < 60 && !/\s{2}/.test(w)) banned.add(w.replace(/[!.]+$/, "").trim());
    const n = l.match(/\bnever\s+([a-z/]+)(?:[,.]|$)/i);
    if (n && n[1]!.length < 25) for (const w of n[1]!.split("/")) banned.add(w.trim());
  }
  return { banned: [...banned].filter(Boolean).slice(0, 40), glossary: {}, spellings: {} };
}

function proposeProductNames(md: string, brand: string) {
  const out: { canonical: string; kind: string; never_translate: boolean }[] = [];
  for (const m of md.matchAll(new RegExp(`\\b${escapeRe(brand)}\\s+([A-ZÅÄÖ][a-zåäö]+)\\b`, "g"))) {
    const n = `${brand} ${m[1]}`;
    if (!out.some((o) => o.canonical === n)) out.push({ canonical: n, kind: "product", never_translate: true });
  }
  return out.slice(0, 10);
}

function composeBrandMd(a: { displayName: string; oneLine: string; main: string; allMd: string; rules: string[]; lang: Language }): string {
  const h = {
    fi: { who: "Kenelle", promise: "Lupaus", voice: "Ääni", rules: "Hard rules" },
    sv: { who: "För vem", promise: "Löfte", voice: "Röst", rules: "Hard rules" },
    en: { who: "Who, for whom", promise: "Promise", voice: "Voice", rules: "Hard rules" },
  }[a.lang];
  const section = (re: RegExp, max = 12) => {
    const m = a.allMd.match(re);
    if (!m) return "";
    return m[1]!
      .split("\n")
      .filter((l) => l.trim() && !l.startsWith("```") && !l.trim().startsWith("|"))
      .slice(0, max)
      .join("\n")
      .trim();
  };
  const who = section(/^##+\s+(?:Who[^\n]*|Audience[^\n]*|Kenelle[^\n]*|Kohderyhm[^\n]*|Audiences?)\n([\s\S]*?)(?=\n##|\n*$)/im, 8);
  const promise = section(/^##+\s+(?:Promise[^\n]*|Lupaus[^\n]*|Principles in brief|Three rules[^\n]*)\n([\s\S]*?)(?=\n##|\n*$)/im, 8);
  const voice = section(/^##+\s+(?:Voice[^\n]*|Ääni[^\n]*|Tone[^\n]*|Röst[^\n]*)\n([\s\S]*?)(?=\n##|\n*$)/im, 10);
  const lines = [
    `# ${a.displayName}`,
    "",
    a.oneLine || `${a.displayName}.`,
    "",
    `## ${h.who}`,
    who || "—",
    "",
    `## ${h.promise}`,
    promise || "—",
    "",
    `## ${h.voice}`,
    voice || "—",
    "",
    `## ${h.rules}`,
    ...a.rules.slice(0, 20).map((r, i) => `${i + 1}. ${r}`),
    "",
  ];
  return `${lines.join("\n").split("\n").slice(0, 200).join("\n").trimEnd()}\n`;
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63) || "brain";
}
function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
