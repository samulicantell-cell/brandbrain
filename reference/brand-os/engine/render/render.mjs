#!/usr/bin/env node
// Recipe -> PNG + phone composite.
//   npm run render -- restore-1 [more ids]   |   npm run render -- --all      (CLIENT=adalyon by default)
//   flags: --no-grain   --ref (diff against the frozen v17 component)
//          --svg (diff against the screen's reference SVG, data.source; wording mapped back with the client's legacy vocabulary)
// Output: out/<client>/screens/<id>.png (@3x) and <id>-phone.png (composite on the phone backdrop)
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
import { readFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderField, closeField } from "./field.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const CLIENT = process.env.CLIENT || "adalyon";
const ROOT = join(REPO, "clients", CLIENT);            // client content: screens/, tokens/, render-entry.jsx
const OUT = join(REPO, "out", CLIENT, "screens");
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
let ids = args.filter((a) => !a.startsWith("--"));
if (flag("--all") || ids.length === 0) ids = readdirSync(join(ROOT, "screens/data")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));

const { tokens } = await import(pathToFileURL(join(ROOT, "tokens/tokens.js")));
const C = tokens.color.app;
const { w: W, h: H } = tokens.layout.canvas;
const P = tokens.phone;
const SCALE = P.scale;

// 1 · bundle components for Node
mkdirSync(join(OUT, ".build"), { recursive: true });
const bundle = join(OUT, ".build/entry.mjs");
await build({
  entryPoints: [join(ROOT, "render-entry.jsx")], bundle: true, platform: "node", format: "esm",
  jsx: "automatic", outfile: bundle, logLevel: "error", packages: "external",
});
const R = await import(pathToFileURL(bundle).href + `?t=${Date.now()}`);

const faces = (tokens.font.faces || []).map((f) => `@font-face{font-family:"${f.family}";src:url("${pathToFileURL(join(ROOT, f.file)).href}");font-weight:${f.weight};font-style:${f.style || "normal"}}`).join("");
const page = (layers, h = H) => `<!doctype html><html><head><meta charset="utf-8"><style>${faces}
html,body{margin:0;background:${C.bg}}#s{position:relative;width:${W}px;height:${h}px;overflow:hidden;background:${C.bg}}
#s>svg{position:absolute;inset:0}</style></head><body><div id="s">${layers.join("")}</div></body></html>`;

// 2 · grain post-process: mono noise, amplitude rises with luminance (tokens.grain)
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
async function grain(buf) {
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  const rnd = mulberry(7), lo = tokens.grain["amplitude-dark"], hi = tokens.grain["amplitude-bright"];
  for (let i = 0; i < data.length; i += info.channels) {
    const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    const n = (rnd() * 2 - 1) * (lo + (hi - lo) * lum);
    for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, data[i + c] + n));
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

// 3 · phone composite on the backdrop (frame details are OPEN in tokens.phone)
async function phone(buf) {
  const sw = W * SCALE, sh = H * SCALE, r = P["screen-radius"] * SCALE, b = P.bezel * SCALE, m = P.margin * SCALE;
  const mask = Buffer.from(`<svg width="${sw}" height="${sh}"><rect width="${sw}" height="${sh}" rx="${r}" fill="#fff"/></svg>`);
  const screen = await sharp(buf).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  const fw = sw + 2 * b, fh = sh + 2 * b;
  const frame = Buffer.from(`<svg width="${fw}" height="${fh}"><rect width="${fw}" height="${fh}" rx="${r + b}" fill="${P["bezel-color"]}"/></svg>`);
  const bg = C[P.backdrop];
  return sharp({ create: { width: fw + 2 * m, height: fh + 2 * m, channels: 4, background: bg } })
    .composite([{ input: frame, left: m, top: m }, { input: screen, left: m + b, top: m + b }])
    .png().toBuffer();
}

async function diff(a, b) {
  const [A, B] = await Promise.all([a, b].map((x) => sharp(x).raw().toBuffer()));
  let n = 0, max = 0;
  for (let i = 0; i < A.length; i++) { const d = Math.abs(A[i] - B[i]); if (d > 8) n++; if (d > max) max = d; }
  return { changedPct: ((n / A.length) * 100).toFixed(3), maxDelta: max };
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE });
const tab = await ctx.newPage();
const shoot = async (html, h = H) => {
  await tab.setViewportSize({ width: W, height: h });
  await tab.setContent(html);
  await tab.evaluate(() => document.fonts.ready);
  return tab.locator("#s").screenshot({ type: "png" });
};

for (const id of ids) {
  const f = join(ROOT, "screens/data", `${id}.json`);
  if (!existsSync(f)) { console.error(`✗ ${id}: no screens/data/${id}.json`); process.exitCode = 1; continue; }
  const data = JSON.parse(readFileSync(f, "utf8"));
  let fieldSrc = null;
  if (data.field?.values) {
    const png = await renderField(data.field.values, { seed: data.field.seed, palette: data.field.palette }, tokens.field.still);
    fieldSrc = `data:image/png;base64,${png.toString("base64")}`;
    // small copy for browser previews (design system, glance): 360 px wide JPEG next to the screen
    await sharp(png).resize({ width: 360 }).jpeg({ quality: 82 }).toFile(join(OUT, `${id}-field.jpg`));
  }
  if (data.photo) {                                   // a brand photo on the screen (You): client-relative path → data URI
    const f = join(ROOT, data.photo), ext = f.split(".").pop() === "png" ? "png" : "jpeg";
    data.photoSrc = `data:image/${ext};base64,${readFileSync(f).toString("base64")}`;
  }
  // a scrollable screen (data.height > canvas.h) renders tall: the full content, nav at the foot; the phone composite shows the first viewport
  const h = data.height || H;
  const clean = await shoot(page([R.haloSVG(), R.screenSVG(data, fieldSrc)], h), h);
  const final = flag("--no-grain") ? clean : await grain(clean);
  await sharp(final).toFile(join(OUT, `${id}.png`));
  // the first viewport of a tall screen carries the nav and its scrim from the foot, as the app shows it (6 Nov 2026) → <id>-first.png + the phone composite
  let first = h === H ? final : await sharp(final).extract({ left: 0, top: 0, width: W * SCALE, height: H * SCALE }).png().toBuffer();
  if (h !== H && data.nav && data.layout !== "day") {
    const NV = tokens.layout.nav, top = NV.y + NV.h - NV.scrim.h;                         // where the scrim starts (canvas coordinates)
    const foot = await sharp(final).extract({ left: 0, top: (h - H + top) * SCALE, width: W * SCALE, height: (H - top) * SCALE }).png().toBuffer();
    first = await sharp(first).composite([{ input: foot, left: 0, top: top * SCALE }]).png().toBuffer();
    await sharp(first).toFile(join(OUT, `${id}-first.png`));
  }
  await sharp(await phone(first)).toFile(join(OUT, `${id}-phone.png`));
  let note = "";
  if (flag("--svg") && data.source) {
    const svgFile = join(ROOT, data.source);
    const legacy = R.legacy ? R.legacy(data) : data;
    const mine = await shoot(page([R.haloSVG(), R.screenSVG(legacy)]));
    const ref = await shoot(page([readFileSync(svgFile, "utf8").replace(/<\?xml[^>]*>/, "")]));
    await sharp(ref).toFile(join(OUT, `${id}-svgref.png`));
    await sharp(mine).toFile(join(OUT, `${id}-legacy.png`));
    const d = await diff(mine, ref);
    // heat map: changed pixels in accent over a dimmed reference
    const [A, B] = await Promise.all([mine, ref].map((x) => sharp(x).raw().toBuffer({ resolveWithObject: true })));
    const out = Buffer.from(B.data);
    for (let i = 0; i < out.length; i += B.info.channels) {
      const dd = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
      if (dd > 40) { out[i] = 231; out[i + 1] = 254; out[i + 2] = 85; } else { out[i] >>= 2; out[i + 1] >>= 2; out[i + 2] >>= 2; }
    }
    await sharp(out, { raw: B.info }).png().toFile(join(OUT, `${id}-svgdiff.png`));
    note += ` · vs v17 SVG: ${d.changedPct}% pixels differ`;
  }
  if (flag("--ref")) {
    const ref = await shoot(page([R.referenceSVG(data)]));
    await sharp(ref).toFile(join(OUT, `${id}-ref.png`));
    const d = await diff(clean, ref);
    note += ` · vs v17 JSX: ${d.changedPct}% pixels differ (max Δ ${d.maxDelta})`;
  }
  console.log(`✓ ${id} → out/${CLIENT}/screens/${id}.png, ${id}-phone.png${note}`);
}
await browser.close();
await closeField();
