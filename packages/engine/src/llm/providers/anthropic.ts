import Anthropic from "@anthropic-ai/sdk";
import { transformJSONSchema } from "@anthropic-ai/sdk/lib/transform-json-schema";
import type { LlmProvider, LlmRequest, ProviderResult } from "../types.ts";

/**
 * The structured-output endpoint accepts a subset of JSON Schema (no minLength/maxLength, no minItems above 1,
 * no maxItems, additionalProperties only false). The SDK's transform strips those keywords and repeats them in the
 * property description so the model still sees them; the gateway validates the answer against the full schema.
 */
export function apiSchema(schema: Record<string, unknown>): Record<string, unknown> {
  return transformJSONSchema(schema);
}

/** Anthropic API direct. The brain core (req.system) is the cached prefix; instructions follow it. */
export class AnthropicProvider implements LlmProvider {
  name = "anthropic";
  private client: Anthropic;
  constructor(client?: Anthropic) {
    this.client = client ?? new Anthropic();
  }
  async complete(req: LlmRequest, model: string): Promise<ProviderResult> {
    const system: Anthropic.TextBlockParam[] = [
      { type: "text", text: req.system, cache_control: { type: "ephemeral" } },
    ];
    if (req.instructions) system.push({ type: "text", text: req.instructions });
    const params: Anthropic.MessageCreateParamsNonStreaming = {
      model,
      max_tokens: req.maxTokens ?? 8000,
      system,
      messages: req.messages.map((m) => ({ role: m.role, content: m.content })),
      output_config: { effort: req.tier === "small" ? "low" : "medium" },
    };
    if (req.schema) {
      params.output_config = {
        ...params.output_config,
        format: { type: "json_schema", schema: apiSchema(req.schema as Record<string, unknown>) },
      };
    }
    const res = await this.client.messages.create(params);
    if (res.stop_reason === "refusal") throw new Error(`model refused: ${res.stop_details?.category ?? "unknown"}`);
    const text = res.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    return {
      text,
      usage: {
        input: res.usage.input_tokens,
        output: res.usage.output_tokens,
        cacheRead: res.usage.cache_read_input_tokens ?? 0,
        cacheWrite: res.usage.cache_creation_input_tokens ?? 0,
      },
    };
  }
}
