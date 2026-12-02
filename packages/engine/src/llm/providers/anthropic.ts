import Anthropic from "@anthropic-ai/sdk";
import type { LlmProvider, LlmRequest, ProviderResult } from "../types.ts";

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
        format: { type: "json_schema", schema: req.schema as Record<string, unknown> },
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
