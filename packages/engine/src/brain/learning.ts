/**
 * Learning loop. A correction is a candidate in learnings/. It becomes a rule only when the same observation
 * occurs a second time AND the regression suite still passes. brand.md is never rewritten wholesale: one line is
 * added to Hard rules (or a word to terms.json) and the change is logged in CHANGELOG.md.
 */
import { hardRules } from "./load.ts";
import type { Brain } from "./types.ts";

const te = new TextEncoder();
const td = new TextDecoder();

export interface Learning {
  id: string;
  observation: string;
  kind: "rule" | "term";
  proposed: string;
  date: string;
  count: number;
  promoted: boolean;
}

export function listLearnings(brain: Brain): Learning[] {
  const out: Learning[] = [];
  for (const [p, b] of brain.files) if (/^learnings\/.+\.json$/.test(p)) out.push(JSON.parse(td.decode(b)) as Learning);
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

/** Record an observation. Same observation (normalised) → count + 1 on the existing candidate. */
export function addLearning(brain: Brain, input: { observation: string; kind: "rule" | "term"; proposed: string; date?: string }): Learning {
  const key = normalise(input.observation);
  const existing = listLearnings(brain).find((l) => normalise(l.observation) === key && !l.promoted);
  const date = input.date ?? new Date().toISOString().slice(0, 10);
  const learning: Learning = existing
    ? { ...existing, count: existing.count + 1, date }
    : { id: `${date}-${slug(input.observation)}`, observation: input.observation, kind: input.kind, proposed: input.proposed, date, count: 1, promoted: false };
  brain.files.set(`learnings/${learning.id}.json`, te.encode(`${JSON.stringify(learning, null, 2)}\n`));
  return learning;
}

/**
 * Promote candidates seen ≥ 2 times if `regression` passes on the edited brain. Returns the promoted learnings.
 * Edits are line edits; every one is logged in CHANGELOG.md.
 */
export async function promoteLearnings(brain: Brain, regression: (b: Brain) => Promise<boolean> | boolean): Promise<Learning[]> {
  const promoted: Learning[] = [];
  for (const l of listLearnings(brain)) {
    if (l.promoted || l.count < 2) continue;
    const before = { brandMd: brain.brandMd, terms: brain.terms, files: new Map(brain.files) };
    applyLineEdit(brain, l);
    if (!(await regression(brain))) {
      brain.brandMd = before.brandMd;
      brain.terms = before.terms;
      brain.files = before.files;
      continue;
    }
    l.promoted = true;
    brain.files.set(`learnings/${l.id}.json`, te.encode(`${JSON.stringify(l, null, 2)}\n`));
    logChange(brain, `Promoted learning ${l.id}: ${l.kind === "rule" ? "hard rule" : "term"} "${l.proposed}" (seen ${l.count}×).`);
    promoted.push(l);
  }
  return promoted;
}

function applyLineEdit(brain: Brain, l: Learning) {
  if (l.kind === "rule") {
    const rules = hardRules(brain.brandMd);
    if (rules.length >= 20) throw new Error("Hard rules already at 20; merge before adding");
    const n = rules.length + 1;
    const lines = brain.brandMd.split("\n");
    const start = lines.findIndex((x) => /^##\s+Hard rules/.test(x));
    if (start < 0) throw new Error("brand.md has no Hard rules section");
    let end = start + 1;
    while (end < lines.length && !/^##\s/.test(lines[end]!)) end++;
    while (end > start + 1 && !lines[end - 1]!.trim()) end--;
    lines.splice(end, 0, `${n}. ${l.proposed}`);
    brain.brandMd = lines.join("\n");
    brain.files.set("brand.md", te.encode(brain.brandMd));
  } else {
    const terms = brain.terms ?? { banned: [], glossary: {}, spellings: {} };
    terms.banned = [...new Set([...(terms.banned ?? []), l.proposed])];
    brain.terms = terms;
    brain.files.set("voice/terms.json", te.encode(`${JSON.stringify(terms, null, 2)}\n`));
  }
}

export function logChange(brain: Brain, line: string) {
  const prev = td.decode(brain.files.get("CHANGELOG.md") ?? te.encode("# Changelog\n"));
  const date = new Date().toISOString().slice(0, 10);
  brain.files.set("CHANGELOG.md", te.encode(`${prev.trimEnd()}\n\n## ${date}\n- ${line}\n`));
}

function normalise(s: string) {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
function slug(s: string) {
  return normalise(s).replace(/\s+/g, "-").slice(0, 40);
}
