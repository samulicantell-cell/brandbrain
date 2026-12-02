import type { Finding, Rule } from "../types.ts";

/** Finnish consumer and marketing law reminders. Warn only; a human decides. */
export const legalRule: Rule = (ctx) => {
  const out: Finding[] = [];
  if (ctx.lang !== "fi") return out;
  const all = Object.values(ctx.texts).join("\n");
  const lower = all.toLowerCase();
  const flags = ctx.flags ?? {};
  if (flags.paid && !/\b(mainos|kaupallinen yhteistyö|sponsoroitu|yhteistyössä)\b/i.test(all)) {
    out.push({ id: "legal.ad-label", severity: "warn", location: "page", message: "Maksettu mainos: merkitse ”Mainos” tai ”Kaupallinen yhteistyö” (KSL 2 luku, markkinoinnin tunnistettavuus)." });
  }
  const discount = flags.discount || /(-\s?\d+\s?%|alennus|ale\b|tarjous|säästä|nyt vain)/i.test(all);
  if (discount && !/(alin hinta|30 päivä|30 vrk|edellisen 30)/i.test(lower)) {
    out.push({ id: "legal.lowest-price", severity: "warn", location: "page", message: "Alennusmarkkinointi: ilmoita alin hinta edeltävän 30 päivän ajalta (KSL 2:11, hintamerkintäasetus)." });
  }
  if (flags.b2bEmail || /(uutiskirje|sähköpostimarkkinointi)/i.test(lower)) {
    const missing: string[] = [];
    if (!/(oy|ry|ab|oyj|ky|tmi)\b/i.test(lower)) missing.push("yrityksen nimi");
    if (!/(peru|peruuta|lopeta tilaus|unsubscribe)/i.test(lower)) missing.push("peruutusohje");
    if (!/(osoite|katu|tie \d|postinumero|\d{5})/i.test(lower)) missing.push("osoite");
    if (missing.length) out.push({ id: "legal.b2b-email", severity: "warn", location: "page", message: `B2B-sähköposti: puuttuu ${missing.join(", ")} (SVPL 200 §, tietosuoja-asetus).` });
  }
  if (flags.aiImage && !/(tekoäly|ai-generoitu|generoitu)/i.test(lower)) {
    out.push({ id: "legal.ai-label", severity: "warn", location: "page", message: "Tekoälyllä tuotettu kuva tai video: merkitse se (EU AI Act 50 art.)." });
  }
  return out;
};
