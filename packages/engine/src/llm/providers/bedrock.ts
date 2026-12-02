import { BedrockRuntimeClient, ConverseCommand, type Message } from "@aws-sdk/client-bedrock-runtime";
import type { LlmProvider, LlmRequest, ProviderResult } from "../types.ts";

/** Bedrock EU via the Converse API. Selected with LLM_PROVIDER=bedrock-eu. Region from AWS_REGION (default eu-central-1). */
export class BedrockEuProvider implements LlmProvider {
  name = "bedrock-eu";
  private client: BedrockRuntimeClient;
  constructor(client?: BedrockRuntimeClient) {
    this.client = client ?? new BedrockRuntimeClient({ region: process.env.AWS_REGION ?? "eu-central-1" });
  }
  async complete(req: LlmRequest, model: string): Promise<ProviderResult> {
    const system = [{ text: req.system }, { cachePoint: { type: "default" as const } }];
    if (req.instructions) system.push({ text: req.instructions });
    const messages: Message[] = req.messages.map((m) => ({ role: m.role, content: [{ text: m.content }] }));
    if (req.schema) {
      messages.push({
        role: "user",
        content: [{ text: `Respond with JSON only, valid against this schema:\n${JSON.stringify(req.schema)}` }],
      });
    }
    const res = await this.client.send(
      new ConverseCommand({ modelId: model, system, messages, inferenceConfig: { maxTokens: req.maxTokens ?? 8000 } }),
    );
    const text = (res.output?.message?.content ?? []).map((c) => c.text ?? "").join("");
    const u = res.usage;
    return {
      text,
      usage: {
        input: u?.inputTokens ?? 0,
        output: u?.outputTokens ?? 0,
        cacheRead: u?.cacheReadInputTokens ?? 0,
        cacheWrite: u?.cacheWriteInputTokens ?? 0,
      },
    };
  }
}
