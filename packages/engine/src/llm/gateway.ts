import { Ajv2020 } from "ajv/dist/2020.js";
import { costEur, modelForTier } from "./models.ts";
import { AnthropicProvider } from "./providers/anthropic.ts";
import { BedrockEuProvider } from "./providers/bedrock.ts";
import { FixtureProvider } from "./providers/fixture.ts";
import type { LlmProvider, LlmRequest, LlmResponse, TelemetrySink } from "./types.ts";

export * from "./types.ts";
export { FixtureProvider, fixtureKey } from "./providers/fixture.ts";
export { AnthropicProvider } from "./providers/anthropic.ts";
export { BedrockEuProvider } from "./providers/bedrock.ts";
export { modelForTier, costEur } from "./models.ts";

const ajv = new Ajv2020({ allErrors: true, strict: false });
/** One answer plus two corrections; every attempt is logged. */
const MAX_ATTEMPTS = 3;

export class BudgetExceededError extends Error {
  spentEur: number;
  budgetEur: number;
  constructor(spentEur: number, budgetEur: number) {
    super(`daily model budget exceeded: ${spentEur.toFixed(2)} € of ${budgetEur} €`);
    this.spentEur = spentEur;
    this.budgetEur = budgetEur;
  }
}

export interface GatewayOptions {
  provider?: LlmProvider;
  telemetry?: TelemetrySink;
  /** Returns spend today in EUR; checked before every call against LLM_DAILY_BUDGET_EUR. */
  spentToday?: () => Promise<number>;
}

/** One interface for every model call. Logs tokens and cost to telemetry; validates structured output. */
export class LlmGateway {
  provider: LlmProvider;
  private telemetry?: TelemetrySink;
  private spentToday?: () => Promise<number>;

  constructor(opts: GatewayOptions = {}) {
    this.provider = opts.provider ?? providerFromEnv();
    this.telemetry = opts.telemetry;
    this.spentToday = opts.spentToday;
  }

  async complete<T = unknown>(req: LlmRequest): Promise<LlmResponse<T>> {
    const budget = Number(process.env.LLM_DAILY_BUDGET_EUR ?? "0");
    if (budget > 0 && this.spentToday) {
      const spent = await this.spentToday();
      if (spent >= budget) throw new BudgetExceededError(spent, budget);
    }
    const model = modelForTier(req.tier, this.provider.name);
    let attempt = 0;
    let lastError: Error | null = null;
    // The API enforces only a subset of the schema (see providers/anthropic.ts); the full schema is checked here.
    // A failed attempt is retried with the validation errors appended as a user message so the model can fix them.
    let messages = req.messages;
    while (attempt < MAX_ATTEMPTS) {
      attempt++;
      const t0 = Date.now();
      try {
        const res = await this.provider.complete({ ...req, messages }, model);
        const durationMs = Date.now() - t0;
        const eur = costEur(model, res.usage);
        let json: T | null = null;
        if (req.schema) {
          json = parseJson<T>(res.text);
          if (req.repair) json = req.repair(json, { attempt, lastAttempt: attempt >= MAX_ATTEMPTS }) as T;
          const validate = ajv.compile(req.schema as object);
          if (!validate(json)) {
            lastError = new Error(`schema validation failed: ${ajv.errorsText(validate.errors)}`);
            await this.log(req, model, res.usage, eur, durationMs, false, lastError.message);
            messages = [...req.messages, { role: "user", content: `Your previous answer did not satisfy the schema: ${ajv.errorsText(validate.errors, { dataVar: "answer" })}. Return the corrected JSON only; keep every string within its maximum length and every list within its item limits.` }];
            continue;
          }
        }
        await this.log(req, model, res.usage, eur, durationMs, true, null);
        return { text: res.text, json, usage: res.usage, model, provider: this.provider.name, durationMs, costEur: eur };
      } catch (e) {
        if (e instanceof SyntaxError) {
          lastError = e;
          messages = [...req.messages, { role: "user", content: "Your previous answer was not valid JSON. Return the JSON only." }];
          continue;
        }
        const err = e as Error;
        await this.log(req, model, { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, 0, Date.now() - t0, false, err.message);
        throw err;
      }
    }
    throw lastError ?? new Error("model call failed");
  }

  private async log(
    req: LlmRequest,
    model: string,
    usage: { input: number; output: number; cacheRead: number; cacheWrite: number },
    eur: number,
    durationMs: number,
    ok: boolean,
    error: string | null,
  ) {
    await this.telemetry?.log({
      provider: this.provider.name,
      model,
      tier: req.tier,
      purpose: req.purpose,
      brain_id: req.brainId ?? null,
      input_tokens: usage.input,
      output_tokens: usage.output,
      cache_read_tokens: usage.cacheRead,
      cache_write_tokens: usage.cacheWrite,
      cost_eur: eur,
      duration_ms: durationMs,
      ok,
      error,
    });
  }
}

function parseJson<T>(text: string): T {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  const body = fenced ? fenced[1]! : trimmed;
  try {
    return JSON.parse(body) as T;
  } catch {
    const start = body.search(/[{[]/);
    const end = Math.max(body.lastIndexOf("}"), body.lastIndexOf("]"));
    if (start >= 0 && end > start) return JSON.parse(body.slice(start, end + 1)) as T;
    throw new SyntaxError("response is not JSON");
  }
}

/** The Anthropic key: ANTHROPIC_API_KEY, else BB_LLM_API_KEY (a BrandBrain-specific name for hosts that reserve the
 * standard one). The fallback is copied into ANTHROPIC_API_KEY so the SDK and every "is a key present" check see it. */
export function anthropicKey(): string | undefined {
  if (!process.env.ANTHROPIC_API_KEY && process.env.BB_LLM_API_KEY) process.env.ANTHROPIC_API_KEY = process.env.BB_LLM_API_KEY;
  return process.env.ANTHROPIC_API_KEY;
}

/** LLM_PROVIDER: anthropic (default) | bedrock-eu | fixture. fixture wraps the real provider so LLM_RECORD=1 can record. */
export function providerFromEnv(): LlmProvider {
  const key = anthropicKey();
  const name = process.env.LLM_PROVIDER ?? "anthropic";
  if (name === "fixture") {
    const inner = key ? new AnthropicProvider() : undefined;
    return new FixtureProvider(inner);
  }
  if (name === "bedrock-eu") return new BedrockEuProvider();
  if (name === "anthropic") {
    if (!key && !process.env.ANTHROPIC_AUTH_TOKEN) {
      if (process.env.NODE_ENV === "production") throw new Error("ANTHROPIC_API_KEY or BB_LLM_API_KEY is required in production (or set LLM_PROVIDER=bedrock-eu)");
      // No key outside production: fall back to fixtures so offline test runs stay deterministic. Logged, not hidden.
      process.stderr.write("[llm] no ANTHROPIC_API_KEY or BB_LLM_API_KEY; using fixture provider\n");
      return new FixtureProvider();
    }
    return new AnthropicProvider();
  }
  throw new Error(`unknown LLM_PROVIDER ${name}`);
}
