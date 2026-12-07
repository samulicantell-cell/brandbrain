/** Guideline pass: PDF / PPTX → text, colour swatches (hex codes in text, PPTX theme colours), font names. Deterministic. */
import { unzipSync } from "fflate";

export interface GuidelineFacts {
  kind: "pdf" | "pptx";
  text: string;
  colors: string[];
  fonts: string[];
  pages: number;
}

const FONT_HINT = /\b(Inter|Fraunces|DM Sans|Antonio|Instrument Serif|Roboto|Montserrat|Open Sans|Lato|Poppins|Source Sans( Pro|3)?|Playfair Display|Work Sans|IBM Plex (Sans|Serif|Mono)|Space Grotesk|Manrope|Barlow|Oswald|Raleway|Nunito( Sans)?|Merriweather|PT (Sans|Serif)|Fira (Sans|Code)|Rubik|Helvetica( Neue)?|Arial|Georgia|Garamond|Futura|Gotham|Proxima Nova|Avenir( Next)?|Circular|Graphik|Söhne|Calibri|Segoe UI|Ubuntu|Karla|Archivo|Outfit|Sora|Figtree|Plus Jakarta Sans|Public Sans|Red Hat (Display|Text)|Libre Franklin|Libre Baskerville|Lora|Noto (Sans|Serif)|Crimson|Cormorant|EB Garamond|Bebas Neue|League Spartan|Exo 2|Titillium Web|Quicksand|Josefin Sans|Cabin|Mulish|Hind|Heebo|Assistant|Inconsolata|JetBrains Mono)\b/g;

export function colorsFromText(text: string): string[] {
  const out = new Map<string, number>();
  for (const m of text.matchAll(/#\s?([0-9a-fA-F]{6})\b/g)) {
    const hex = `#${m[1]!.toUpperCase()}`;
    out.set(hex, (out.get(hex) ?? 0) + 1);
  }
  // "RGB 31 61 46" / "R31 G61 B46"
  for (const m of text.matchAll(/\bR(?:GB)?[:\s]*(\d{1,3})\s*[,/ ]\s*G?[:\s]*(\d{1,3})\s*[,/ ]\s*B?[:\s]*(\d{1,3})\b/gi)) {
    const [r, g, b] = [+m[1]!, +m[2]!, +m[3]!];
    if ([r, g, b].every((v) => v <= 255)) {
      const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
      out.set(hex, (out.get(hex) ?? 0) + 1);
    }
  }
  return [...out.entries()].sort((a, b) => b[1] - a[1]).map(([h]) => h);
}

export function fontsFromText(text: string): string[] {
  const out = new Map<string, number>();
  for (const m of text.matchAll(FONT_HINT)) out.set(m[0], (out.get(m[0]) ?? 0) + 1);
  return [...out.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f);
}

/** PDF: text per page via pdfjs; font names from the page's font resources. */
export async function parsePdf(bytes: Uint8Array): Promise<GuidelineFacts> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: bytes, useSystemFonts: true, disableFontFace: true }).promise;
  const texts: string[] = [];
  const fontNames = new Map<string, number>();
  const n = Math.min(doc.numPages, 80);
  for (let i = 1; i <= n; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    texts.push(content.items.map((it) => ("str" in it ? it.str : "")).join(" "));
    try {
      const ops = await page.getOperatorList();
      for (const [i2, fn] of ops.fnArray.entries()) {
        if (fn === pdfjs.OPS.setFont) {
          const fontKey = ops.argsArray[i2]?.[0] as string;
          const font = page.commonObjs.has(fontKey) ? (page.commonObjs.get(fontKey) as { name?: string }) : null;
          const name = font?.name?.replace(/^[A-Z]{6}\+/, "").replace(/[-_](Regular|Bold|Italic|Light|Medium|SemiBold|Black|Roman|MT|PS)+$/i, "");
          if (name) fontNames.set(name, (fontNames.get(name) ?? 0) + 1);
        }
      }
    } catch {}
  }
  const text = texts.join("\n");
  const fonts = [...new Set([...[...fontNames.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f.replace(/([a-z])([A-Z])/g, "$1 $2")), ...fontsFromText(text)])];
  return { kind: "pdf", text, colors: colorsFromText(text), fonts, pages: doc.numPages };
}

/** PPTX: slide XML text, theme + explicit srgbClr colours, latin typefaces. */
export function parsePptx(bytes: Uint8Array): GuidelineFacts {
  const files = unzipSync(bytes);
  const td = new TextDecoder();
  const texts: string[] = [];
  const colors = new Map<string, number>();
  const fonts = new Map<string, number>();
  let pages = 0;
  for (const [path, data] of Object.entries(files)) {
    if (!path.endsWith(".xml")) continue;
    const xml = td.decode(data);
    if (/ppt\/slides\/slide\d+\.xml$/.test(path)) {
      pages++;
      texts.push([...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]!).join(" "));
    }
    const weight = path.includes("theme") ? 3 : 1;
    for (const m of xml.matchAll(/<a:srgbClr val="([0-9A-Fa-f]{6})"/g)) {
      const hex = `#${m[1]!.toUpperCase()}`;
      if (hex === "#000000" || hex === "#FFFFFF") continue;
      colors.set(hex, (colors.get(hex) ?? 0) + weight);
    }
    for (const m of xml.matchAll(/<a:latin typeface="([^"]+)"/g)) {
      const f = m[1]!;
      if (/^\+/.test(f)) continue;
      fonts.set(f, (fonts.get(f) ?? 0) + weight);
    }
  }
  const text = texts.join("\n");
  return { kind: "pptx", text, colors: [...colors.entries()].sort((a, b) => b[1] - a[1]).map(([h]) => h), fonts: [...fonts.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f), pages };
}

export async function parseGuideline(bytes: Uint8Array, filename: string): Promise<GuidelineFacts> {
  if (/\.pptx$/i.test(filename)) return parsePptx(bytes);
  return parsePdf(bytes);
}
