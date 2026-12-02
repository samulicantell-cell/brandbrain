import type { Finding, Rule } from "../types.ts";

/**
 * EN AI-isms: words and phrases listed in Wikipedia's "Signs of AI writing" (WP:AISIGNS, retrieved 2026-12-02)
 * and widely reported in corpus studies of LLM text (Liang et al. 2024, "Mapping the Increase of LLM Usage in Scientific Papers").
 */
export const AI_ISMS_EN = [
  "delve", "tapestry", "testament to", "in today's fast-paced world", "it's important to note", "game-changer", "game-changing",
  "unlock", "elevate", "seamless", "seamlessly", "cutting-edge", "leverage", "robust", "revolutionize", "revolutionary",
  "landscape of", "navigate the", "embark on", "a journey", "unleash", "supercharge", "next-level", "dive into", "deep dive",
  "in conclusion", "furthermore", "moreover", "not just", "whether you're", "look no further", "say goodbye to", "ever-evolving",
  "realm", "harness the power", "empower", "holistic", "synergy", "paradigm", "foster", "underscore", "pivotal", "crucial",
];
/** FI list: our own inference from Finnish marketing copy produced by models; not sourced from a published list. */
export const AI_ISMS_FI = [
  "sukella", "sukelletaan", "mullistava", "mullistaa", "saumaton", "saumattomasti", "nykypäivän nopeatempoisessa", "vapauta",
  "avaa potentiaalisi", "täyttä potentiaalia", "kokonaisvaltainen", "räätälöity ratkaisu", "innovatiivinen", "vie seuraavalle tasolle",
  "ota haltuun", "älä missaa", "on tärkeää huomata", "lopuksi", "lisäksi on syytä", "matka kohti", "tulevaisuuden", "voimaannuttaa",
];
/** SV list: our own inference, same caveat as FI. */
export const AI_ISMS_SV = ["sömlös", "sömlöst", "revolutionerande", "frigör", "dyk ner", "banbrytande", "ta nästa steg", "missa inte", "i dagens snabba värld", "helhetslösning"];

const word = (p: string) => new RegExp(`(^|[^\\p{L}])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}])`, "iu");

/** Never-say examples from brand.md / voice/<lang>.md: lines starting "We never say:" / "Emme sano:" / "Vi säger aldrig:". */
export function neverSayPhrases(brain: { brandMd: string; voice: Partial<Record<string, string>> }, lang: string): string[] {
  const src = `${brain.brandMd}\n${brain.voice[lang] ?? ""}`;
  const out = new Set<string>();
  for (const line of src.split("\n")) {
    const m = line.match(/^(?:[-*]\s*)?(?:\*\*)?(?:we never say|emme sano|vi säger aldrig|never say)(?:\*\*)?\s*:\s*(.+)$/i);
    if (!m) continue;
    for (const q of m[1]!.matchAll(/[“"”]([^“"”]+)[“"”]/g)) {
      const phrase = q[1]!.trim().replace(/[!.]+$/, "");
      if (phrase.length > 2) out.add(phrase);
    }
  }
  return [...out];
}


/** Product-name spelling transform (brand spellings, listed misspellings, case of canonical names). */
export function spellingFix(text: string, brain: { terms: { spellings?: Record<string, string> } | null; names: { names: { canonical: string; misspellings?: string[] }[] } | null }): string {
  const spellings = brain.terms?.spellings ?? {};
  const names = brain.names?.names ?? [];
  let fixed = text;
  for (const [wrong, right] of Object.entries(spellings)) {
    if (wrong !== right) fixed = fixed.replace(new RegExp(`(^|[^\\p{L}.@/-])${wrong.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}.@/-])`, "gu"), `$1${right}`);
  }
  for (const n of names) {
    for (const wrong of n.misspellings ?? []) {
      if (wrong === n.canonical) continue;
      const re = new RegExp(`(^|[^\\p{L}.@/-])${wrong.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}.@/-])`, "gu");
      fixed = fixed.replace(re, `$1${n.canonical}`);
    }
    // not inside URLs, e-mails or file names: the boundary must not be . @ / or -
    const ci = new RegExp(`(^|[^\\p{L}.@/-])(${n.canonical.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?=$|[^\\p{L}.@/-])`, "giu");
    fixed = fixed.replace(ci, (m, pre: string, hit: string) => (hit === n.canonical ? m : `${pre}${n.canonical}`));
  }
  return fixed;
}

export const termsRule: Rule = (ctx) => {
  const out: Finding[] = [];
  const banned = [...(ctx.brain.terms?.banned ?? []), ...neverSayPhrases(ctx.brain, ctx.lang)];
  const names = ctx.brain.names?.names ?? [];
  const aiList = ctx.lang === "fi" ? AI_ISMS_FI : ctx.lang === "sv" ? AI_ISMS_SV : AI_ISMS_EN;
  for (const [slot, text] of Object.entries(ctx.texts)) {
    if (!text) continue;
    for (const b of banned) if (word(b).test(text)) out.push({ id: "terms.banned", severity: "block", location: slot, message: `banned phrase "${b}"` });
    const fixed = spellingFix(text, ctx.brain);
    for (const n of names) {
      // Finnish inflection: canonical + unknown suffix when inflections are listed → warn with the listed forms
      if (ctx.lang === "fi" && n.inflections && Object.keys(n.inflections).length) {
        const forms = new Set([n.canonical, ...Object.values(n.inflections)]);
        const re = new RegExp(`(^|[^\\p{L}])(${n.canonical.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\p{L}]+)`, "gu");
        for (const m of fixed.matchAll(re)) {
          if (!forms.has(m[2]!)) out.push({ id: "terms.inflection", severity: "warn", location: slot, message: `"${m[2]}" is not a listed inflection of ${n.canonical} (${[...forms].join(", ")})` });
        }
      }
    }
    if (fixed !== text) out.push({ id: "terms.spelling", severity: "autofix", location: slot, message: `product name spelling: "${text}" → "${fixed}"`, fix: fixed, apply: (t) => spellingFix(t, ctx.brain) });
    const hits = aiList.filter((p) => word(p).test(text));
    if (hits.length) out.push({ id: "terms.ai-ism", severity: "warn", location: slot, message: `${ctx.lang === "en" ? "AI-ism (sourced list)" : "AI-ism (our inference)"}: ${hits.join(", ")}` });
  }
  return out;
};
