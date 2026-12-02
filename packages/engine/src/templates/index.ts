import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateSchema } from "../brain/schemas.ts";
import type { Brain, Language } from "../brain/types.ts";

export { renderTemplate, escapeHtml } from "./engine.ts";

export const TEMPLATE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../templates");

export interface TemplateFormat {
  id: string;
  width: number;
  height: number;
  unit?: "px" | "mm";
  pages?: { min: number; max: number };
  safe_zone?: { top?: number; bottom?: number; left?: number; right?: number };
}
export interface Slot {
  id: string;
  type: "text" | "image" | "logo" | "number" | "list" | "url" | "date";
  required: boolean;
  max_chars?: number;
  max_lines?: number;
  min_items?: number;
  max_items?: number;
  per_page?: boolean;
  description?: string;
}
export interface TemplateDef {
  id: string;
  name: string;
  description?: string;
  export: "png" | "pdf";
  formats: TemplateFormat[];
  slots: Slot[];
  variants?: string[];
}
export interface Template {
  def: TemplateDef;
  dir: string;
  layoutHtml: string;
  layoutCss: string;
  variants: Record<string, string>;
  fixtures: Record<string, Fixture>;
}
export type SlotValues = Record<string, unknown>;
export interface Fixture {
  lang: Language;
  slots: SlotValues;
  note?: string;
}

const cache = new Map<string, Template>();

export function listTemplateIds(dir = TEMPLATE_DIR): string[] {
  return readdirSync(dir).filter((d) => existsSync(join(dir, d, "template.json"))).sort();
}

/** Load a template folder. Brand-specific variants in brain.templates/<id>/variants/ override engine variants. */
export function loadTemplate(id: string, brain?: Brain, dir = TEMPLATE_DIR): Template {
  const key = `${dir}/${id}`;
  let t = cache.get(key);
  if (!t) {
    const root = join(dir, id);
    if (!existsSync(join(root, "template.json"))) throw new Error(`template ${id} not found`);
    const def = JSON.parse(readFileSync(join(root, "template.json"), "utf8")) as TemplateDef;
    const v = validateSchema("template", def);
    if (!v.ok) throw new Error(`template ${id}: ${v.errors.join("; ")}`);
    const variants: Record<string, string> = {};
    const vdir = join(root, "variants");
    if (existsSync(vdir)) for (const f of readdirSync(vdir).sort()) if (f.endsWith(".css")) variants[f.replace(/\.css$/, "")] = readFileSync(join(vdir, f), "utf8");
    const fixtures: Record<string, Fixture> = {};
    const fdir = join(root, "fixtures");
    if (existsSync(fdir)) for (const f of readdirSync(fdir).sort()) if (f.endsWith(".json")) fixtures[f.replace(/\.json$/, "")] = JSON.parse(readFileSync(join(fdir, f), "utf8")) as Fixture;
    t = { def, dir: root, layoutHtml: readFileSync(join(root, "layout.html"), "utf8"), layoutCss: readFileSync(join(root, "layout.css"), "utf8"), variants, fixtures };
    cache.set(key, t);
  }
  if (brain) {
    const extra = { ...t.variants };
    const td = new TextDecoder();
    for (const [p, b] of brain.files) {
      const m = p.match(new RegExp(`^templates/${id}/variants/([a-z0-9-]+)\\.css$`));
      if (m) extra[`brand-${m[1]}`] = td.decode(b);
    }
    return { ...t, variants: extra };
  }
  return t;
}

export function getFormat(t: Template, formatId: string): TemplateFormat {
  const f = t.def.formats.find((x) => x.id === formatId);
  if (!f) throw new Error(`template ${t.def.id} has no format ${formatId}`);
  return f;
}

/** Pixel size of a format (A4 at 96 dpi for mm). */
export function formatPx(f: TemplateFormat): { width: number; height: number } {
  if (f.unit === "mm") return { width: Math.round((f.width / 25.4) * 96), height: Math.round((f.height / 25.4) * 96) };
  return { width: f.width, height: f.height };
}

export interface SlotError {
  slot: string;
  message: string;
}

/** Deterministic slot validation: required, max_chars, list sizes. Line counts are measured by the renderer. */
export function validateSlots(t: Template, slots: SlotValues): SlotError[] {
  const errors: SlotError[] = [];
  const cnt = (s: string) => [...s.replace(/­/g, "")].length;
  for (const s of t.def.slots) {
    const v = slots[s.id];
    const empty = v == null || v === "" || (Array.isArray(v) && v.length === 0);
    if (empty) {
      if (s.required) errors.push({ slot: s.id, message: "required" });
      continue;
    }
    if (s.type === "list") {
      if (!Array.isArray(v)) {
        errors.push({ slot: s.id, message: "must be a list" });
        continue;
      }
      if (s.min_items && v.length < s.min_items) errors.push({ slot: s.id, message: `at least ${s.min_items} items` });
      if (s.max_items && v.length > s.max_items) errors.push({ slot: s.id, message: `at most ${s.max_items} items` });
      for (const [i, item] of v.entries()) {
        const strings = typeof item === "string" ? [item] : Object.values(item as Record<string, string>).filter((x) => typeof x === "string");
        for (const str of strings) if (s.max_chars && cnt(str) > s.max_chars) errors.push({ slot: `${s.id}[${i}]`, message: `${cnt(str)} chars > ${s.max_chars}` });
      }
      continue;
    }
    if (typeof v === "string" && s.max_chars && cnt(v) > s.max_chars) errors.push({ slot: s.id, message: `${cnt(v)} chars > ${s.max_chars}` });
  }
  for (const k of Object.keys(slots)) if (!t.def.slots.some((s) => s.id === k) && !k.endsWith("_alt") && !k.endsWith("_crop")) errors.push({ slot: k, message: "unknown slot" });
  return errors;
}
