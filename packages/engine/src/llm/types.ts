import type { JSONSchemaType } from "ajv";

export type Tier = "small" | "default" | "large";

export interface LlmMessage {
  role: "user" | "assistant";
  content: string;
}

export interface LlmRequest {
  tier: Tier;
  /** Stable prefix (brain core). Sent byte-identical and marked cacheable. */
  system: string;
  /** Volatile instructions appended after the cached prefix. */
  instructions?: string;
  messages: LlmMessage[];
  maxTokens?: number;
  /** JSON Schema for structured output. Response is validated; invalid → retries with the errors as feedback → error. */
  schema?: Record<string, unknown> | JSONSchemaType<unknown>;
  /** Deterministic repair applied to the parsed JSON before validation (e.g. trim a text to its slot limit). */
  repair?: (json: unknown, info: { attempt: number; lastAttempt: boolean }) => unknown;
  purpose: string;
  brainId?: string | null;
}

export interface LlmUsage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export interface LlmResponse<T = unknown> {
  text: string;
  json: T | null;
  usage: LlmUsage;
  model: string;
  provider: string;
  durationMs: number;
  costEur: number;
}

export interface ProviderResult {
  text: string;
  usage: LlmUsage;
}

export interface LlmProvider {
  name: string;
  complete(req: LlmRequest, model: string): Promise<ProviderResult>;
}

export interface TelemetrySink {
  log(row: {
    provider: string;
    model: string;
    tier: string;
    purpose: string;
    brain_id: string | null;
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    cache_write_tokens: number;
    cost_eur: number;
    duration_ms: number;
    ok: boolean;
    error: string | null;
  }): Promise<void>;
}
