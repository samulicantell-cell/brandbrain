#!/usr/bin/env node
/**
 * brainctl import <folder> [--ci] [--out <dir>]   normalise, validate, save draft and publish v<n>
 * brainctl publish <folder>                        publish a canonical folder as a new version
 * brainctl export <slug> [--version n] [--to file.zip]
 * brainctl validate <folder>
 * Storage: BB_STORAGE / BB_DATA_DIR as everywhere else (dev = PGlite under .data/).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { exportZip, importFolder, loadBrain, publish, validateBrain } from "../brain/index.ts";
import { createStores } from "../store/index.ts";

const args = process.argv.slice(2);
const cmd = args[0];
const flag = (f: string) => args.includes(f);
const opt = (f: string) => {
  const i = args.indexOf(f);
  return i >= 0 ? args[i + 1] : undefined;
};
const positional = args.slice(1).filter((a, i, all) => !a.startsWith("--") && !(i > 0 && all[i - 1]!.startsWith("--") && !["--ci"].includes(all[i - 1]!)));

function writeFolder(dir: string, files: Map<string, Uint8Array>) {
  for (const [p, b] of files) {
    const f = join(dir, p);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, b);
  }
}

async function main() {
  if (!cmd || flag("--help")) {
    console.log("usage: brainctl import|publish|export|skill|validate <path> [--ci] [--out dir] [--version n] [--to file|dir]");
    process.exit(cmd ? 0 : 2);
  }
  const target = positional[0];
  if (!target) throw new Error("path required");
  if (cmd === "validate") {
    const brain = loadBrain(resolve(target));
    const v = validateBrain(brain);
    for (const e of v.errors) console.error(`✗ ${e}`);
    for (const w of v.warnings) console.error(`! ${w}`);
    console.log(v.ok ? `✓ ${brain.slug} valid` : `✗ ${brain.slug} invalid`);
    process.exit(v.ok ? 0 : 1);
  }
  if (cmd === "import" || cmd === "publish") {
    const report = cmd === "import" ? importFolder(resolve(target)) : { brain: loadBrain(resolve(target)), proposals: [], mode: "canonical" as const };
    const { brain } = report;
    const v = validateBrain(brain);
    for (const p of report.proposals) console.log(`→ ${p}`);
    for (const e of v.errors) console.error(`✗ ${e}`);
    for (const w of v.warnings) console.error(`! ${w}`);
    if (!v.ok) {
      console.error(`✗ ${brain.slug}: invalid, not published`);
      process.exit(1);
    }
    const out = opt("--out") ?? join("out", "brains", brain.slug);
    writeFolder(out, brain.files);
    if (report.mode === "canonical") {
      // complete the human's folder with the generated and proposed files (never brand.md / tokens.json / meta.json)
      const back = new Map([...brain.files].filter(([p]) => ["SKILL.md", "AGENTS.md", "facts/names.json", "voice/terms.json", "CHANGELOG.md"].includes(p)));
      writeFolder(resolve(target), back);
    }
    const stores = await createStores();
    try {
      const r = await publish(brain, stores);
      writeFolder(out, brain.files); // meta.json/CHANGELOG/SKILL.md after publish
      console.log(`✓ ${brain.slug} (${report.mode}) published as v${r.version} · id ${r.id} · folder ${out}`);
    } finally {
      await stores.close();
    }
    return;
  }
  if (cmd === "skill") {
    // brainctl skill <folder> [--to dir]: write the Agent Skills bundle (SKILL.md + references/ + assets/)
    const { skillBundleFiles } = await import("../brain/skill.ts");
    const brain = loadBrain(resolve(target));
    const to = opt("--to") ?? join("out", `${brain.slug}-skill`);
    writeFolder(to, skillBundleFiles(brain));
    console.log(`✓ skill bundle for ${brain.slug} → ${to}`);
    return;
  }
  if (cmd === "export") {
    const stores = await createStores();
    try {
      const row = await stores.brains.getBrainBySlug(target);
      if (!row) throw new Error(`no brain with slug ${target}`);
      const version = opt("--version") ? Number(opt("--version")) : undefined;
      const zip = await exportZip(row.id, stores, version);
      const to = opt("--to") ?? join("out", `${target}-v${version ?? row.current_version}.zip`);
      mkdirSync(dirname(to), { recursive: true });
      writeFileSync(to, zip);
      console.log(`✓ exported ${target} v${version ?? row.current_version} → ${to} (${zip.byteLength} bytes)`);
    } finally {
      await stores.close();
    }
    return;
  }
  throw new Error(`unknown command ${cmd}`);
}

main().catch((e) => {
  console.error(`✗ ${(e as Error).message}`);
  process.exit(1);
});
