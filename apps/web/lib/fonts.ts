/** @font-face CSS for the brand book page: pinned families served from /api/fonts/. */
const FILES: Record<string, { file: string; weight: number; style?: string }[]> = {
  Inter: [400, 500, 600, 700].map((w) => ({ file: `inter-${w}.woff2`, weight: w })),
  Fraunces: [400, 500, 600].map((w) => ({ file: `fraunces-${w}.woff2`, weight: w })),
  "DM Sans": [400, 500, 700].map((w) => ({ file: `dm-sans-${w}.woff2`, weight: w })),
  Antonio: [{ file: "antonio-700.woff2", weight: 700 }],
  "Instrument Serif": [{ file: "instrument-serif-400.woff2", weight: 400 }, { file: "instrument-serif-400-italic.woff2", weight: 400, style: "italic" }],
};
export function fontFaceCss(families: string[]): { css: string; missing: string[] } {
  const css: string[] = [];
  const missing: string[] = [];
  for (const f of new Set(families)) {
    const faces = FILES[f];
    if (!faces) {
      if (!/^(system-ui|sans-serif|serif|Georgia|Arial|Helvetica)$/i.test(f)) missing.push(f);
      continue;
    }
    for (const x of faces) css.push(`@font-face{font-family:"${f}";font-weight:${x.weight};font-style:${x.style ?? "normal"};font-display:swap;src:url(/api/fonts/${x.file}) format("woff2")}`);
  }
  return { css: css.join("\n"), missing };
}
