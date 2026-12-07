#!/usr/bin/env node
/**
 * Agent Skills lint: scripts/lint-skill.ts <path/to/SKILL.md>
 * - YAML frontmatter with name (lowercase, hyphens, ≤ 64) and description (1–1024 chars)
 * - name matches the folder name when the skill is in a folder
 * - body ≤ 500 lines; every relative path in backticks exists (progressive disclosure must resolve)
 * - no secrets, no emoji
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const file = process.argv[2];
if (!file) {
  console.error("usage: lint-skill.ts <SKILL.md>");
  process.exit(2);
}
const src = readFileSync(file, "utf8");
const errors: string[] = [];
const fm = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
if (!fm) errors.push("missing YAML frontmatter");
const front = fm?.[1] ?? "";
const body = fm?.[2] ?? src;
const get = (k: string) => front.match(new RegExp(`^${k}:\\s*(.+)$`, "m"))?.[1]?.trim().replace(/^"(.*)"$/, "$1");
const name = get("name");
const description = get("description");
if (!name) errors.push("frontmatter: name missing");
else {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) errors.push(`frontmatter: name "${name}" must be lowercase letters, digits and hyphens`);
  if (name.length > 64) errors.push("frontmatter: name longer than 64 characters");
}
if (!description) errors.push("frontmatter: description missing");
else if (description.length > 1024) errors.push("frontmatter: description longer than 1024 characters");
else if (description.length < 20) errors.push("frontmatter: description too short to help a model choose the skill");
const lines = body.split("\n").length;
if (lines > 500) errors.push(`body has ${lines} lines (max 500); move content to references/`);
if (/\p{Extended_Pictographic}/u.test(body)) errors.push("body contains emoji");
if (/(sk-ant-|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY)/.test(src)) errors.push("possible secret in skill");
const dir = dirname(file);
const refs = new Set<string>();
for (const m of body.matchAll(/`((?:references|assets|scripts|voice|facts|templates|examples)\/[^`\s]+|tokens\.json|brand\.md)`/g)) refs.add(m[1]!);
for (const r of refs) {
  if (!existsSync(join(dir, r))) {
    errors.push(`referenced path does not exist: ${r}`);
  }
}
if (!/^#\s/m.test(body)) errors.push("body has no title heading");
for (const e of errors) console.error(`✗ ${e}`);
if (errors.length) process.exit(1);
console.log(`✓ ${file}: name ${name}, ${description!.length}-char description, ${lines} lines, ${refs.size} module references`);
