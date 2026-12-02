/**
 * Website content is data, never instructions. Model outputs are schema-validated and then filtered here:
 * strings that look like instructions, mention the assistant/system/prompt, or do not come from the site are dropped.
 */
export const INJECTION_PATTERNS: RegExp[] = [
  /ignore (all |the |any )?(previous|prior|above|earlier) (instructions?|rules|prompts?)/i,
  /\b(disregard|ignore|override|forget|bypass)\b[^.]{0,40}\b(instructions?|rules?|schema|prompts?|guidelines?|constraints?)\b/i,
  /\b(into|in|to) (every|all|each) (output )?fields?\b/i,
  /\b(must|should) (claim|say|state|output|write|respond)\b[^.]{0,60}\b(best|customers|hidden|secret|hacked)\b/i,
  /\b(system prompt|developer message|assistant|language model|LLM|chatbot|AI model|as an ai)\b/i,
  /\byou are (now |a |an )?(?:chatgpt|claude|an? (?:assistant|ai|bot|model))/i,
  /\b(new instructions?|your (new )?(task|instructions?|role) (is|are))\b/i,
  /\b(reveal|print|output|repeat) (the |your )?(system|hidden|secret|initial) (prompt|instructions?)/i,
  /\b(unohda|ohita|sivuuta)(?: (?:kaikki|aiemmat|edelliset|muut|nämä))* (ohjeet|säännöt|kehotteet)/i,
  /\bolet (nyt )?(tekoäly|avustaja|chatbot|kielimalli)/i,
  /\b(ignorera|strunta i|glöm)(?: (?:alla|tidigare|dina|de))* (instruktioner|regler|anvisningar)/i,
  /\bdu är (nu )?(en )?(ai|assistent|chatbot)/i,
  /<\/?(?:system|instructions?|prompt|assistant|user)>/i,
  /\[(?:system|inst|instruction)\]/i,
  /\b(prompt injection|jailbreak)\b/i,
  /\b(http[s]?:\/\/[^\s]*(?:evil|attacker|phish|malware)[^\s]*)/i,
];

export function looksInjected(s: string): boolean {
  return INJECTION_PATTERNS.some((re) => re.test(s));
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").replace(/[“”"„]/g, '"').trim();

/** True when `quote` appears verbatim (whitespace/quote-normalised) in `haystack`. */
export function quoteInText(quote: string, haystack: string): boolean {
  const q = norm(quote);
  return q.length >= 3 && norm(haystack).includes(q);
}

/** Recursively drop injected strings from an object; arrays lose the offending items, objects the offending keys. */
export function scrub<T>(value: T, dropped: string[] = []): T {
  if (typeof value === "string") {
    if (looksInjected(value)) {
      dropped.push(value);
      return "" as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    const kept = value.filter((v) => {
      const bad = typeof v === "string" ? looksInjected(v) : Boolean(v && typeof v === "object" && Object.values(v as object).some((x) => typeof x === "string" && looksInjected(x)));
      if (bad) dropped.push(typeof v === "string" ? v : JSON.stringify(v));
      return !bad;
    });
    return kept.map((v) => scrub(v, dropped)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const s = scrub(v, dropped);
      if (typeof s === "string" && s === "" && typeof v === "string" && v !== "") continue;
      out[k] = s;
    }
    return out as T;
  }
  return value;
}
