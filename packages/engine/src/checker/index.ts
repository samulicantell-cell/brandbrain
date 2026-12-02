import type { Brain, Language } from "../brain/types.ts";
import type { SlotValues, Template } from "../templates/index.ts";
import { claimsRule } from "./rules/claims.ts";
import { legalRule } from "./rules/legal.ts";
import { localeRule } from "./rules/locale.ts";
import { termsRule } from "./rules/terms.ts";
import { accessibilityRule, colorsRule, layoutRule, logoRule, typographyRule } from "./rules/visual.ts";
import type { CheckContext, CheckReport, Finding, Rule } from "./types.ts";

export * from "./types.ts";
export { checkVoice } from "./voice.ts";
export { localeFixes, hyphenationHint } from "./rules/locale.ts";
export { claimCandidates, SUPERLATIVES } from "./rules/claims.ts";
export { AI_ISMS_EN, AI_ISMS_FI, AI_ISMS_SV, neverSayPhrases } from "./rules/terms.ts";

/** Text rules: run on slot texts or on free text (MCP check_text). */
export const TEXT_RULES: Rule[] = [localeRule, termsRule, claimsRule, legalRule];
/** Visual rules: need a LayoutReport from the renderer. */
export const VISUAL_RULES: Rule[] = [colorsRule, typographyRule, layoutRule, logoRule, accessibilityRule];

/** Flatten slot values to slot → text (lists become slot[i] / slot[i].key). */
export function slotTexts(slots: SlotValues): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(slots)) {
    if (typeof v === "string") {
      if (k.endsWith("_alt") || k.endsWith("_crop") || v.startsWith("placeholder") || v.startsWith("data:") || /^assets\//.test(v)) continue;
      out[k] = v;
    } else if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (typeof item === "string") {
          if (!item.startsWith("placeholder")) out[`${k}[${i}]`] = item;
        } else if (item && typeof item === "object") for (const [kk, vv] of Object.entries(item as Record<string, unknown>)) if (typeof vv === "string") out[`${k}[${i}].${kk}`] = vv;
      });
    }
  }
  return out;
}

/** Autofixes compose: each carries its transform, so later fixes run on the output of earlier ones. */
function applyFixes(texts: Record<string, string>, findings: Finding[]): Record<string, string> {
  const fixed = { ...texts };
  for (const f of findings) {
    if (f.severity !== "autofix" || !(f.location in fixed)) continue;
    const cur = fixed[f.location]!;
    if (f.apply) fixed[f.location] = f.apply(cur);
    else if (f.fix && cur === texts[f.location]) fixed[f.location] = f.fix;
  }
  return fixed;
}

export function runRules(rules: Rule[], ctx: CheckContext): CheckReport {
  const findings = rules.flatMap((r) => r(ctx));
  const fixedTexts = applyFixes(ctx.texts, findings);
  return {
    findings,
    blocks: findings.filter((f) => f.severity === "block").length,
    warns: findings.filter((f) => f.severity === "warn").length,
    autofixes: findings.filter((f) => f.severity === "autofix").length,
    fixedTexts,
  };
}

/** Full check of a rendered piece (text rules + visual rules). */
export function check(ctx: CheckContext): CheckReport {
  return runRules([...TEXT_RULES, ...VISUAL_RULES], ctx);
}

/** check_text(text, brain): the text rules, for MCP and the Studio editor. */
export function checkText(text: string | Record<string, string>, brain: Brain, lang: Language, template?: Template): CheckReport {
  const texts = typeof text === "string" ? { text } : text;
  return runRules(TEXT_RULES, { brain, lang, texts, template });
}
