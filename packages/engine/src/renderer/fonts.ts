import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const FONT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../fonts");

/** Pinned font files per family (OFL). Add a family here and in fonts/ to make it renderable. */
export const FONT_FILES: Record<string, { file: string; weight: number; style?: "italic" }[]> = {
  Inter: [400, 500, 600, 700].map((w) => ({ file: `inter-${w}.woff2`, weight: w })),
  Fraunces: [400, 500, 600].map((w) => ({ file: `fraunces-${w}.woff2`, weight: w })),
  "DM Sans": [400, 500, 700].map((w) => ({ file: `dm-sans-${w}.woff2`, weight: w })),
  Antonio: [{ file: "antonio-700.woff2", weight: 700 }],
  "Instrument Serif": [
    { file: "instrument-serif-400.woff2", weight: 400 },
    { file: "instrument-serif-400-italic.woff2", weight: 400, style: "italic" },
  ],
};

const cache = new Map<string, string>();

export function availableFonts(): string[] {
  return Object.keys(FONT_FILES);
}

/** @font-face rules (base64 data URIs) for the families used, from the pinned files only. */
export function fontFaceCss(families: string[], brainFontFiles: Map<string, Uint8Array> = new Map()): string {
  const out: string[] = [];
  for (const fam of new Set(families)) {
    const faces = FONT_FILES[fam];
    if (faces) {
      for (const f of faces) {
        const p = join(FONT_DIR, f.file);
        if (!existsSync(p)) continue;
        let data = cache.get(p);
        if (!data) {
          data = readFileSync(p).toString("base64");
          cache.set(p, data);
        }
        out.push(`@font-face{font-family:"${fam}";font-weight:${f.weight};font-style:${f.style ?? "normal"};font-display:block;src:url(data:font/woff2;base64,${data}) format("woff2")}`);
      }
      continue;
    }
    // brain-supplied font files: assets/fonts/<family>-<weight>[-italic].(woff2|woff|ttf|otf)
    for (const [path, bytes] of brainFontFiles) {
      const m = path.match(/assets\/fonts\/([^/]+?)-(\d{3})(-italic)?\.(woff2|woff|ttf|otf)$/i);
      if (!m || m[1]!.toLowerCase().replace(/[-_]/g, " ") !== fam.toLowerCase()) continue;
      const mime = { woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf" }[m[4]!.toLowerCase()] ?? "font/ttf";
      out.push(`@font-face{font-family:"${fam}";font-weight:${m[2]};font-style:${m[3] ? "italic" : "normal"};font-display:block;src:url(data:${mime};base64,${Buffer.from(bytes).toString("base64")})}`);
    }
  }
  return out.join("\n");
}

/** Is this family renderable (pinned or supplied by the brain)? */
export function fontAvailable(fam: string, brainFiles: Map<string, Uint8Array>): boolean {
  if (FONT_FILES[fam]) return true;
  for (const p of brainFiles.keys()) if (p.toLowerCase().includes(`assets/fonts/${fam.toLowerCase().replace(/\s+/g, "-")}-`)) return true;
  return false;
}
