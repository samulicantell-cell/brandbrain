import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { validateSchema } from "./schemas.ts";
import type { Brain, Claim, Language, Meta, Names, Terms } from "./types.ts";

const td = new TextDecoder();
export const text = (b: Uint8Array | undefined) => (b ? td.decode(b) : "");

/** Read every file of a folder into a map of slash-separated relative paths. */
export function readFolder(dir: string, skip = /(^|\/)(node_modules|\.git|\.DS_Store)(\/|$)/): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>();
  const walk = (d: string) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      const rel = relative(dir, p).split("\\").join("/");
      if (skip.test(rel)) continue;
      if (statSync(p).isDirectory()) walk(p);
      else files.set(rel, new Uint8Array(readFileSync(p)));
    }
  };
  walk(dir);
  return files;
}

function parseJson<T>(files: Map<string, Uint8Array>, path: string): T | null {
  const b = files.get(path);
  if (!b) return null;
  return JSON.parse(text(b)) as T;
}

/** Build a Brain from files already in the canonical format. Throws if the core is missing. */
export function brainFromFiles(files: Map<string, Uint8Array>): Brain {
  const brandMd = text(files.get("brand.md"));
  if (!brandMd) throw new Error("brand.md missing");
  const meta = parseJson<Meta>(files, "meta.json");
  if (!meta) throw new Error("meta.json missing");
  const tokens = parseJson<Record<string, unknown>>(files, "tokens.json") ?? {};
  const voice: Partial<Record<Language, string>> = {};
  for (const lang of ["fi", "sv", "en"] as Language[]) {
    const v = files.get(`voice/${lang}.md`);
    if (v) voice[lang] = text(v);
  }
  return {
    slug: meta.name,
    files,
    brandMd,
    tokens,
    meta,
    claims: parseJson<Claim[]>(files, "facts/claims.json") ?? [],
    names: parseJson<Names>(files, "facts/names.json"),
    terms: parseJson<Terms>(files, "voice/terms.json"),
    voice,
  };
}

export function loadBrain(dir: string): Brain {
  return brainFromFiles(readFolder(dir));
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

export const BRAND_MD_MAX_LINES = 200;
export const HARD_RULES_MIN = 10;
export const HARD_RULES_MAX = 20;

/** The numbered items under the "Hard rules" heading. */
export function hardRules(brandMd: string): string[] {
  const m = brandMd.match(/^##\s+Hard rules[^\n]*\n([\s\S]*?)(?=^##\s|\s*$(?![\s\S]))/m);
  if (!m) return [];
  return m[1]!
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^\d+[.)]\s+\S/.test(l))
    .map((l) => l.replace(/^\d+[.)]\s+/, ""));
}

/** Deterministic validation of a brain: schemas, size limits, rule count, sources on claims. */
export function validateBrain(brain: Brain): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const lines = brain.brandMd.split("\n").length;
  if (lines > BRAND_MD_MAX_LINES) errors.push(`brand.md has ${lines} lines (max ${BRAND_MD_MAX_LINES})`);
  const rules = hardRules(brain.brandMd);
  if (rules.length < HARD_RULES_MIN || rules.length > HARD_RULES_MAX)
    errors.push(`brand.md has ${rules.length} hard rules (need ${HARD_RULES_MIN}–${HARD_RULES_MAX})`);
  for (const [name, data] of [
    ["meta", brain.meta],
    ["tokens", brain.tokens],
    ["claims", brain.claims],
  ] as const) {
    const r = validateSchema(name, data);
    errors.push(...r.errors);
  }
  if (brain.names) errors.push(...validateSchema("names", brain.names).errors);
  for (const [path, bytes] of brain.files) {
    const m = path.match(/^templates\/[^/]+\/template\.json$/);
    if (m) {
      try {
        errors.push(...validateSchema("template", JSON.parse(text(bytes))).errors.map((e) => `${path}: ${e}`));
      } catch (e) {
        errors.push(`${path}: ${(e as Error).message}`);
      }
    }
  }
  for (const c of brain.claims) if (!c.source_url) errors.push(`claim "${c.claim}" has no source_url`);
  if (!brain.voice.fi && !brain.voice.sv && !brain.voice.en) warnings.push("no voice module (voice/<lang>.md)");
  if (!brain.files.has("SKILL.md")) warnings.push("SKILL.md not generated yet");
  return { ok: errors.length === 0, errors, warnings };
}
