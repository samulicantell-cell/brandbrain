import type { Tier } from "./types.ts";

/** Model per tier. Override with LLM_MODEL_SMALL / LLM_MODEL_DEFAULT / LLM_MODEL_LARGE. */
export function modelForTier(tier: Tier, provider: string): string {
  const env = process.env[`LLM_MODEL_${tier.toUpperCase()}`];
  if (env) return env;
  const base = { small: "claude-haiku-5-5", default: "claude-sonnet-5-5", large: "claude-opus-5-5" }[tier];
  // Bedrock (Mantle) model ids carry the anthropic. prefix.
  return provider === "bedrock-eu" ? `eu.anthropic.${base}` : base;
}

/** USD per 1M tokens (Anthropic list prices, 2026-11). cacheRead/cacheWrite as multipliers of input. */
const PRICES_USD: Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
};

export function usdToEur(usd: number): number {
  return usd * Number(process.env.LLM_USD_EUR_RATE ?? "0.92");
}

export function costEur(model: string, usage: { input: number; output: number; cacheRead: number; cacheWrite: number }): number {
  const key = Object.keys(PRICES_USD).find((k) => model.includes(k));
  const p = key ? PRICES_USD[key]! : PRICES_USD["claude-sonnet-5-5"]!;
  const usd =
    (usage.input * p.input + usage.output * p.output + usage.cacheRead * p.cacheRead + usage.cacheWrite * p.cacheWrite) /
    1_000_000;
  return usdToEur(usd);
}
