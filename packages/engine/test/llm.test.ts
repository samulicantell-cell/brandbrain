import { describe, expect, it } from "vitest";
import { FixtureProvider, LlmGateway, costEur, modelForTier } from "../src/llm/index.ts";

describe("LlmGateway", () => {
  it("routes tiers to models and prices calls", () => {
    expect(modelForTier("small", "anthropic")).toBe("claude-haiku-5-5");
    expect(modelForTier("default", "anthropic")).toBe("claude-sonnet-5-5");
    expect(modelForTier("large", "bedrock-eu")).toMatch(/^eu\.anthropic\.claude-opus/);
    expect(costEur("claude-sonnet-5-5", { input: 1_000_000, output: 0, cacheRead: 0, cacheWrite: 0 })).toBeCloseTo(2 * 0.92);
  });
  it("logs every call to telemetry and validates structured output", async () => {
    const log: unknown[] = [];
    const gw = new LlmGateway({
      provider: new FixtureProvider(undefined, { echo: () => '{"a": 1}' }),
      telemetry: { log: async (r) => void log.push(r) },
    });
    const res = await gw.complete<{ a: number }>({
      tier: "small", system: "core", messages: [{ role: "user", content: "hi" }], purpose: "echo",
      schema: { type: "object", properties: { a: { type: "number" } }, required: ["a"] },
    });
    expect(res.json?.a).toBe(1);
    expect(log).toHaveLength(1);
    expect((log[0] as { ok: boolean }).ok).toBe(true);
  });
  it("rejects output that fails the schema after one retry", async () => {
    const gw = new LlmGateway({ provider: new FixtureProvider(undefined, { bad: () => '{"a": "x"}' }) });
    await expect(
      gw.complete({ tier: "small", system: "c", messages: [{ role: "user", content: "x" }], purpose: "bad",
        schema: { type: "object", properties: { a: { type: "number" } }, required: ["a"] } }),
    ).rejects.toThrow(/schema validation failed/);
  });
  it("pauses when the daily budget is spent", async () => {
    process.env.LLM_DAILY_BUDGET_EUR = "1";
    const gw = new LlmGateway({ provider: new FixtureProvider(undefined, { "*": () => "ok" }), spentToday: async () => 2 });
    await expect(gw.complete({ tier: "small", system: "c", messages: [{ role: "user", content: "x" }], purpose: "p" })).rejects.toThrow(/budget/);
    delete process.env.LLM_DAILY_BUDGET_EUR;
  });
});
