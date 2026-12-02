#!/usr/bin/env node
// QA a screen against the client's machine-readable rules (```json qa-rules``` in clients/<c>/brand/principles.md).
//   npm run qa -- <id> [more ids] | --all            (CLIENT=adalyon by default)
// Generic checks here: header lines/length, copy (banned · verdict · superseded phrases), accent roles
// (every accent-coloured element needs a data-role from accent.allowedRoles; accent.openRoles only warn),
// text overflow (canvas + the surface the text sits on). Data-shape checks live in clients/<c>/qa.checks.mjs.
// Exit 1 on any ✗. Report also written to out/<c>/screens/<id>-qa.json.
import { build } from "esbuild";
import { chromium } from "playwright";
import { readFileSync, readdirSync, mkdirSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const CLIENT = process.env.CLIENT || "adalyon";
const ROOT = join(REPO, "clients", CLIENT);
const OUT = join(REPO, "out", CLIENT, "screens");
const args = process.argv.slice(2);
let ids = args.filter((a) => !a.startsWith("--"));
if (args.includes("--all") || !ids.length) ids = readdirSync(join(ROOT, "screens/data")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));

// rules
const md = readFileSync(join(ROOT, "brand/principles.md"), "utf8");
const block = md.match(/```json qa-rules\n([\s\S]*?)```/);
if (!block) { console.error("✗ no ```json qa-rules``` block in brand/principles.md"); process.exit(1); }
const rules = JSON.parse(block[1]);
const { tokens } = await import(pathToFileURL(join(ROOT, "tokens/tokens.js")));
const { w: W, h: H } = tokens.layout.canvas;

// components
mkdirSync(join(OUT, ".build"), { recursive: true });
const bundle = join(OUT, ".build/qa-entry.mjs");
await build({ entryPoints: [join(ROOT, "render-entry.jsx")], bundle: true, platform: "node", format: "esm", jsx: "automatic", outfile: bundle, logLevel: "error", packages: "external" });
const R = await import(pathToFileURL(bundle).href + `?t=${Date.now()}`);
const hookFile = join(ROOT, "qa.checks.mjs");
const hook = existsSync(hookFile) ? await import(pathToFileURL(hookFile)) : null;

// helpers
const SKIP_KEYS = new Set(["id", "source", "legacy", "audience", "layout", "icon", "type", "anchor", "$status", "$note"]);
function strings(o, path = "", acc = []) {
  if (typeof o === "string") acc.push([path, o]);
  else if (Array.isArray(o)) o.forEach((v, i) => strings(v, `${path}.${i}`, acc));
  else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) if (!SKIP_KEYS.has(k)) strings(v, path ? `${path}.${k}` : k, acc);
  return acc;
}
const hasPhrase = (text, p) => new RegExp(`(^|[^\\p{L}])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}])`, "iu").test(text);
const hex2rgb = (h) => { const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };

const browser = await chromium.launch();
const tab = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
let failed = 0;

for (const id of ids) {
  const f = join(ROOT, "screens/data", `${id}.json`);
  if (!existsSync(f)) { console.error(`✗ ${id}: no screens/data/${id}.json`); failed++; continue; }
  const data = JSON.parse(readFileSync(f, "utf8"));
  const res = [];
  const add = (level, check, msg) => res.push({ level, check, msg });

  // header
  const hd = data.header || [];
  if (rules["header.lines"] && hd.length !== rules["header.lines"]) add("✗", "header.lines", `${hd.length} lines, rule ${rules["header.lines"]}`);
  hd.forEach((l, i) => l.length > rules["header.maxChars"]
    ? add("✗", "header.maxChars", `line ${i + 1} "${l}" = ${l.length} chars > ${rules["header.maxChars"]}`)
    : add("✓", "header.maxChars", `line ${i + 1} ${l.length}/${rules["header.maxChars"]}`));

  // copy
  const S = strings(data);
  for (const [key, lvl] of [["copy.bannedPhrases", "✗"], ["copy.verdictWords", "✗"], ["copy.supersededPhrases", "✗"]]) {
    const hits = [];
    for (const p of rules[key] || []) for (const [path, t] of S) if (hasPhrase(t, p)) hits.push(`"${p}" in ${path}: "${t}"`);
    hits.length ? hits.forEach((h) => add(lvl, key, h)) : add("✓", key, "none");
  }

  // data-shape checks from the client
  if (hook?.default) for (const r of hook.default(data, rules, { tokens, R })) add(r.level, r.check, r.msg);

  // rendered checks
  await tab.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}</style></head><body>${R.screenSVG(data)}</body></html>`);
  await tab.evaluate(() => document.fonts.ready);
  const found = await tab.evaluate(({ accent, W, H, surfaces }) => {
    const out = { accent: [], overflow: [] };
    const svg = document.querySelector("svg");
    const paint = (el, p) => { const v = getComputedStyle(el)[p]; return v && v !== "none" ? v : null; };
    // accent
    for (const el of svg.querySelectorAll("path,rect,circle,ellipse,line,polyline,polygon,text,tspan")) {
      const isAcc = [paint(el, "fill"), paint(el, "stroke")].includes(accent);
      if (!isAcc) continue;
      const role = el.closest("[data-role]")?.getAttribute("data-role") || null;
      out.accent.push({ tag: el.tagName, role, text: el.tagName === "text" ? el.textContent : null });
    }
    // surfaces: filled shapes with a surface colour or gradient (cards, rows, tiles, tabs, nav)
    // (data-surface="none" marks a filled shape that is not a surface, e.g. the area under a curve)
    const boxes = [...svg.querySelectorAll("path,rect")].filter((el) => {
      const f = el.getAttribute("fill") || "";
      if (el.getAttribute("data-surface") === "none") return false;
      return surfaces.includes(f) || f.startsWith("url(");
    }).map((el) => { const b = el.getBBox(); return { x: b.x, y: b.y, r: b.x + b.width, b: b.y + b.height, a: b.width * b.height }; })
      .filter((b) => b.a > 2000);
    for (const t of svg.querySelectorAll("text")) {
      if (!t.textContent.trim()) continue;
      const b = t.getBBox(), box = { x: b.x, y: b.y, r: b.x + b.width, b: b.y + b.height };
      const label = t.textContent.trim();
      if (box.x < 0 || box.r > W || box.y < 0 || box.b > (svg.viewBox.baseVal.height || H)) { out.overflow.push({ label, where: "canvas", box }); continue; }
      const cx = (t.getAttribute("text-anchor") === "end") ? box.r - 1 : (t.getAttribute("text-anchor") === "middle") ? (box.x + box.r) / 2 : box.x + 1;
      const cy = (box.y + box.b) / 2;
      const host = boxes.filter((s) => cx >= s.x && cx <= s.r && cy >= s.y && cy <= s.b).sort((a, b) => a.a - b.a)[0];
      if (host && (box.x < host.x || box.r > host.r)) out.overflow.push({ label, where: "surface", box, host });
    }
    return out;
  }, { accent: hex2rgb(rules["accent.hex"]), W, H, surfaces: [tokens.color.app.surface] });

  const allowed = rules["accent.allowedRoles"] || [], open = rules["accent.openRoles"] || [];
  const byRole = {};
  for (const a of found.accent) (byRole[a.role ?? "(none)"] ||= []).push(a);
  for (const [role, els] of Object.entries(byRole)) {
    const what = `${els.length} element(s)${els.find((e) => e.text) ? ` incl. "${els.find((e) => e.text).text}"` : ""}`;
    if (allowed.includes(role)) add("✓", "accent.role", `${role}: ${what}`);
    else if (open.includes(role)) add("⚠", "accent.role", `${role}: ${what} — role is OPEN (${rules["accent.openRoles.$status"]?.split(" — ")[0] || "open"})`);
    else add("✗", "accent.role", `${role}: ${what} — accent outside ${allowed.join(" · ")}`);
  }
  if (rules["text.noOverflow"]) {
    found.overflow.length
      ? found.overflow.forEach((o) => add("✗", "text.noOverflow", `"${o.label}" runs ${o.where === "canvas" ? "off the canvas" : `out of its surface (text ${o.box.x.toFixed(0)}–${o.box.r.toFixed(0)}, surface ${o.host.x.toFixed(0)}–${o.host.r.toFixed(0)})`}`))
      : add("✓", "text.noOverflow", "all text inside canvas and its surface");
  }

  const errs = res.filter((r) => r.level === "✗").length, warns = res.filter((r) => r.level === "⚠").length;
  failed += errs ? 1 : 0;
  console.log(`\n${errs ? "✗" : "✓"} ${id}  ${errs} error(s), ${warns} open/warning(s)`);
  for (const r of res.filter((r) => r.level !== "✓" || args.includes("--verbose"))) console.log(`  ${r.level} ${r.check}: ${r.msg}`);
  writeFileSync(join(OUT, `${id}-qa.json`), JSON.stringify({ id, errors: errs, warnings: warns, results: res }, null, 2));
}
await browser.close();
process.exit(failed ? 1 : 0);
