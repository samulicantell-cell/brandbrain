import type { Claim } from "../../brain/types.ts";
import type { Finding, Rule } from "../types.ts";

export const SUPERLATIVES: Record<string, string[]> = {
  en: ["best", "world's", "worlds", "leading", "#1", "no. 1", "number one", "fastest", "largest", "biggest", "cheapest", "most popular", "first", "only", "unique", "unmatched", "award-winning", "guaranteed"],
  fi: ["paras", "parhaat", "parhaita", "maailman", "johtava", "nopein", "suurin", "halvin", "suosituin", "ainoa", "ainutlaatuinen", "ykkönen", "palkittu", "taattu", "markkinoiden"],
  sv: ["bäst", "bästa", "världens", "ledande", "snabbast", "störst", "största", "billigast", "populärast", "enda", "unik", "prisbelönt", "garanterad", "marknadens"],
};

/** Slots whose numbers are facts of the piece itself, not claims: dates, times, places, contacts, sources, page counters. */
const EXEMPT_SLOTS = /^(time|date|place|contact|source|pager|cta|keyword|type)(\[|$)/;

/** Deterministic candidate extraction: numbers with their unit and superlatives. A model may add candidates; it never decides. */
/** Dates and clock times are facts of the piece, not claims. */
const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december|tammikuu(?:ta)?|helmikuu(?:ta)?|maaliskuu(?:ta)?|huhtikuu(?:ta)?|toukokuu(?:ta)?|kesäkuu(?:ta)?|heinäkuu(?:ta)?|elokuu(?:ta)?|syyskuu(?:ta)?|lokakuu(?:ta)?|marraskuu(?:ta)?|joulukuu(?:ta)?|januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december";
const DATE_TIME = new RegExp(
  String.raw`\b\d{1,2}\.?\s(?:${MONTHS})(?:\s\d{4})?\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b|\b\d{1,2}\.\d{1,2}\.(?!\d)|\b\d{1,2}[.:]\d{2}(?![\d.])(?:[–-]\d{1,2}[.:]\d{2})?|\b(?:klo|kl\.|at)\s\d{1,2}(?:[.:]\d{2})?`,
  "gi",
);

export function claimCandidates(text: string, lang: string): { kind: "number" | "superlative"; value: string }[] {
  const out: { kind: "number" | "superlative"; value: string }[] = [];
  text = text.replace(DATE_TIME, " ");
  for (const m of text.matchAll(/\d+(?:[.,]\d+)?(?:[   ]?(?:%|€|kr|x|×))?/g)) out.push({ kind: "number", value: m[0].replace(/[  ]/g, " ").trim() });
  const list = SUPERLATIVES[lang] ?? SUPERLATIVES.en!;
  for (const s of list) {
    const re = new RegExp(`(^|[^\\p{L}])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}])`, "iu");
    if (re.test(text)) out.push({ kind: "superlative", value: s });
  }
  return out;
}

function claimCovers(c: Claim, cand: { kind: string; value: string }): boolean {
  const hay = `${c.claim} ${c.quote ?? ""} ${(c.numbers ?? []).join(" ")}`.toLowerCase();
  if (cand.kind === "number") {
    const n = cand.value.replace(/[^\d.,]/g, "").replace(",", ".");
    return (c.numbers ?? []).some((x) => x.replace(",", ".") === n) || new RegExp(`(^|[^\\d])${n.replace(".", "[.,]")}(?![\\d])`).test(hay);
  }
  return hay.includes(cand.value.toLowerCase());
}

export const claimsRule: Rule = (ctx) => {
  const out: Finding[] = [];
  const offers = new TextDecoder().decode(ctx.brain.files.get("facts/offers.md") ?? new Uint8Array());
  const offerNumbers = new Set([...offers.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0].replace(",", ".")));
  for (const [slot, text] of Object.entries(ctx.texts)) {
    if (!text || EXEMPT_SLOTS.test(slot)) continue;
    for (const cand of claimCandidates(text, ctx.lang)) {
      if (cand.kind === "number") {
        const n = cand.value.replace(/[^\d.,]/g, "").replace(",", ".");
        if (/^(19|20)\d{2}$/.test(n)) continue; // years are not claims
        if (offerNumbers.has(n)) continue; // public prices from facts/offers.md
      }
      if (!ctx.brain.claims.some((c) => claimCovers(c, cand))) {
        out.push({ id: "claims.unsourced", severity: "block", location: slot, message: `${cand.kind} "${cand.value}" has no matching claim in facts/claims.json` });
      }
    }
  }
  return out;
};
