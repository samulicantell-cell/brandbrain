import { hardRules } from "./load.ts";
import { colorRoles, fontFamilies } from "./tokens.ts";
import type { Brain } from "./types.ts";

const te = new TextEncoder();

/**
 * SKILL.md in the Agent Skills format: frontmatter name/description, the core inline, modules referenced by path
 * (progressive disclosure). Generated, never hand-edited.
 */
export function generateSkillMd(brain: Brain, modulePrefix = ""): string {
  const m = (p: string) => `${modulePrefix}${p}`;
  const name = `${brain.meta.name}-brand`.slice(0, 64);
  const oneLine = firstParagraph(brain.brandMd).replace(/\s+/g, " ").trim();
  const description = truncate(
    `Brand rules, voice and tokens for ${brain.meta.display_name}. Use when writing, designing or checking anything for ${brain.meta.display_name}: copy, posts, ads, slides, pages. ${oneLine}`,
    1024,
  );
  const roles = colorRoles(brain.tokens);
  const fonts = fontFamilies(brain.tokens);
  const modules: string[] = [];
  for (const lang of ["fi", "sv", "en"] as const) if (brain.voice[lang]) modules.push(`- Voice (${lang}): \`${m(`voice/${lang}.md`)}\``);
  if (brain.terms) modules.push(`- Glossary, banned words, spellings: \`${m("voice/terms.json")}\``);
  if (brain.claims.length) modules.push(`- Claims with sources: \`${m("facts/claims.json")}\` (only these numbers and superlatives may be used)`);
  if (brain.names) modules.push(`- Canonical names and Finnish inflections: \`${m("facts/names.json")}\``);
  if (brain.files.has("facts/offers.md")) modules.push(`- Offers and prices: \`${m("facts/offers.md")}\``);
  modules.push(`- Design tokens (DTCG): \`${m("tokens.json")}\``);
  if ([...brain.files.keys()].some((f) => f.startsWith("assets/"))) modules.push("- Logos and fonts: `assets/`");

  const rules = hardRules(brain.brandMd);
  const status = brain.meta.verified ? "verified" : "unverified";
  return `---
name: ${name}
description: ${yamlString(description)}
license: Proprietary brand content; distribution controlled by the brand owner.
metadata:
  brain: ${brain.meta.name}
  version: ${brain.meta.version}
  status: ${status}
  languages: ${brain.meta.languages.join(", ")}
---

# ${brain.meta.display_name}

${oneLine}

## Hard rules (always apply)
${rules.map((r, i) => `${i + 1}. ${r}`).join("\n")}

## Colours and type
- Background ${roles.background ?? "—"} · Text ${roles.text ?? "—"} · Accent ${roles.accent ?? "—"} · Action ${roles.action ?? "—"}
- Headings: ${fonts.heading.join(", ") || "—"} · Body: ${fonts.body.join(", ") || "—"}

## How to use this skill
1. Read the core below. It is the whole brand on one page.
2. Load a module only when the task needs it (progressive disclosure):
${modules.join("\n")}
3. Every number or superlative must come from \`${m("facts/claims.json")}\` with its source. If it is not there, do not say it.
4. Finnish and Swedish typography: quotation marks ”…”, en dash –, a non-breaking space before % and units (17 %, 89 €).

## Core
${stripTitle(brain.brandMd).trim()}
`;
}

/** AGENTS.md: short pointer file for agents that look for it. */
export function generateAgentsMd(brain: Brain): string {
  return `# ${brain.meta.display_name} — agent instructions

Read \`SKILL.md\` first; it holds the brand on one page and lists the modules by path.
- Rules live in \`brand.md\`; tokens in \`tokens.json\`; voice in \`voice/\`; facts in \`facts/\`.
- Never invent a claim. Every number and superlative needs a source in \`facts/claims.json\`.
- Do not edit \`SKILL.md\` or \`AGENTS.md\`: they are generated. Corrections go to \`learnings/\`.
- Brain version ${brain.meta.version}, status ${brain.meta.status}${brain.meta.verified ? ", verified" : ", unverified"}.
`;
}

/** Write SKILL.md and AGENTS.md into the brain's files. */
export function attachGenerated(brain: Brain): Brain {
  brain.files.set("SKILL.md", te.encode(generateSkillMd(brain)));
  brain.files.set("AGENTS.md", te.encode(generateAgentsMd(brain)));
  return brain;
}

/** Skill zip layout: SKILL.md + references/ (modules) + assets/. */
export function skillBundleFiles(brain: Brain): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  out.set("SKILL.md", te.encode(generateSkillMd(brain, "references/")));
  out.set("references/brand.md", te.encode(brain.brandMd));
  out.set("references/tokens.json", te.encode(`${JSON.stringify(brain.tokens, null, 2)}\n`));
  for (const [p, b] of brain.files) {
    if (p.startsWith("voice/") || p.startsWith("facts/") || p.startsWith("examples/")) out.set(`references/${p}`, b);
    if (p.startsWith("assets/")) out.set(p, b);
  }
  return out;
}

function firstParagraph(md: string): string {
  const lines = md.split("\n");
  let i = 0;
  while (i < lines.length && (lines[i]!.startsWith("#") || !lines[i]!.trim())) i++;
  const out: string[] = [];
  while (i < lines.length && lines[i]!.trim() && !lines[i]!.startsWith("#")) out.push(lines[i++]!);
  return out.join(" ");
}
function stripTitle(md: string): string {
  return md.replace(/^#\s[^\n]*\n/, "");
}
function truncate(s: string, n: number): string {
  return s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`;
}
function yamlString(s: string): string {
  return JSON.stringify(s);
}
