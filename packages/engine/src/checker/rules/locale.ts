import type { Finding, Rule } from "../types.ts";

const NBSP = " ";
const NNBSP = " ";

/** Pure text transforms per language; each returns the fixed text or null when nothing changes. Exported for tests. */
export const localeFixes: Record<string, (text: string, lang: string) => string | null> = {
  // order matters: dates first so their hyphens never become dashes
  "locale.date": (t, lang) => {
    // FI/SV: d.m.yyyy ; "12/02/2026" or "2026-12-02" in prose → 2.12.2026 (FI/SV) or 2 December 2026 (EN)
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const out = t
      .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (_m, y: string, mo: string, d: string) =>
        lang === "en" ? `${+d} ${months[+mo - 1]} ${y}` : `${+d}.${+mo}.${y}`,
      )
      .replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (_m, a: string, b: string, y: string) =>
        lang === "en" ? `${+b} ${months[+a - 1] ?? a} ${y}` : `${+b}.${+a}.${y}`,
      )
      .replace(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g, (m, d: string, mo: string, y: string) => (lang === "en" ? m : `${+d}.${+mo}.${y}`));
    return out !== t ? out : null;
  },
  "locale.quotes": (t, lang) => {
    // FI/SV use ”…” for both; EN uses “…”. Apostrophes stay.
    let out = t;
    const hasStraight = /"/.test(out);
    const hasEnPair = /[“]/.test(out);
    if (lang === "fi" || lang === "sv") {
      out = out.replace(/[“„"]([^"”“„]*)["”]/g, "”$1”").replace(/"/g, "”");
    } else {
      let open = true;
      out = out.replace(/"/g, () => {
        const c = open ? "“" : "”";
        open = !open;
        return c;
      });
    }
    return out !== t && (hasStraight || (hasEnPair && lang !== "en")) ? out : null;
  },
  "locale.dash": (t) => {
    // ranges 8-10, 10–16 → en dash; spaced hyphen as a dash → en dash; "--" → en dash
    const out = t
      // ranges only: short digit groups (8-16, 10-12), never phone numbers, ISO dates or codes
      .replace(/(?<![\d-])(\d{1,3})\s?-\s?(\d{1,3})(?![\d-])/g, "$1–$2")
      .replace(/(\S)\s+-\s+(\S)/g, "$1 – $2")
      .replace(/--/g, "–");
    return out !== t ? out : null;
  },
  "locale.nbsp-unit": (t, lang) => {
    // 17% → 17 % ; 89€ / 89 € → 89 € (nbsp); 90s → 90 s (not in EN where 17% is correct, but € and units still get nbsp)
    let out = t;
    if (lang !== "en") out = out.replace(/(\d)[   ]?%/g, `$1${NBSP}%`);
    else out = out.replace(/(\d) %/g, `$1${NBSP}%`);
    out = out.replace(/(\d)[   ]?(€|kr|km|kg|cm|mm|ml|cl|kW|kWh|°C)(?![A-Za-z])/g, `$1${NBSP}$2`);
    out = out.replace(/(\d) (s|min|h|vrk)\b/g, `$1${NBSP}$2`);
    return out !== t ? out : null;
  },
  "locale.thousands": (t, lang) => {
    if (lang === "en") return null;
    // 10000 → 10 000 (nbsp); never inside years, phone numbers or decimals
    const out = t.replace(/(?<![\d.,:+-])(\d{1,3})(\d{3})(\d{3})?(?![\d.,:])/g, (m, a: string, b: string, c?: string) => {
      if (!c && m.length === 4 && +m >= 1900 && +m <= 2100) return m;
      return c ? `${a}${NNBSP}${b}${NNBSP}${c}` : `${a}${NNBSP}${b}`;
    });
    return out !== t ? out : null;
  },
};

/** Soft-hyphen hints: words over 18 letters with no U+00AD get a hint at a vowel-consonant boundary near the middle. */
export function hyphenationHint(word: string): string {
  if (word.includes("­") || word.length < 16) return word;
  const mid = Math.floor(word.length / 2);
  const vowels = /[aeiouyäöåAEIOUYÄÖÅ]/;
  for (let d = 0; d < word.length / 2; d++) {
    for (const i of [mid - d, mid + d]) {
      if (i > 2 && i < word.length - 2 && vowels.test(word[i - 1]!) && !vowels.test(word[i]!) && vowels.test(word[i + 1]!)) {
        return `${word.slice(0, i)}­${word.slice(i)}`;
      }
    }
  }
  return `${word.slice(0, mid)}­${word.slice(mid)}`;
}

export const localeRule: Rule = (ctx) => {
  const out: Finding[] = [];
  for (const [slot, text] of Object.entries(ctx.texts)) {
    if (!text) continue;
    for (const [id, fn] of Object.entries(localeFixes)) {
      const fixed = fn(text, ctx.lang);
      if (fixed) out.push({ id, severity: "autofix", location: slot, message: `${id.split(".")[1]}: "${text}" → "${fixed}"`, fix: fixed, apply: (t) => fn(t, ctx.lang) ?? t });
    }
    if (ctx.lang === "fi" || ctx.lang === "sv") {
      const long = text.split(/\s+/).filter((w) => w.replace(/[^\p{L}]/gu, "").length >= 16 && !w.includes("­"));
      if (long.length) {
        const hint = (t: string) => t.split(/(\s+)/).map((w) => (w.replace(/[^\p{L}]/gu, "").length >= 16 ? hyphenationHint(w) : w)).join("");
        out.push({ id: "locale.hyphenation", severity: "autofix", location: slot, message: `long word without a hyphenation hint: ${long.join(", ")}`, fix: hint(text), apply: hint });
      }
    }
  }
  return out;
};
