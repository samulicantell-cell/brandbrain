import { afterEach, describe, expect, it } from "vitest";
import { anthropicKey, providerFromEnv } from "../src/llm/gateway.ts";

const saved = { a: process.env.ANTHROPIC_API_KEY, b: process.env.BB_LLM_API_KEY, p: process.env.LLM_PROVIDER };
afterEach(() => {
  for (const [k, v] of [["ANTHROPIC_API_KEY", saved.a], ["BB_LLM_API_KEY", saved.b], ["LLM_PROVIDER", saved.p]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe("LLM key fallback", () => {
  it("uses BB_LLM_API_KEY when ANTHROPIC_API_KEY is absent", () => {
    delete process.env.ANTHROPIC_API_KEY;
    process.env.BB_LLM_API_KEY = "sk-test-fallback";
    expect(anthropicKey()).toBe("sk-test-fallback");
    process.env.LLM_PROVIDER = "anthropic";
    expect(providerFromEnv().name).toBe("anthropic");
  });
  it("prefers ANTHROPIC_API_KEY", () => {
    process.env.ANTHROPIC_API_KEY = "sk-test-primary";
    process.env.BB_LLM_API_KEY = "sk-test-fallback";
    expect(anthropicKey()).toBe("sk-test-primary");
  });
  it("falls back to fixtures with neither", () => {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.BB_LLM_API_KEY;
    process.env.LLM_PROVIDER = "anthropic";
    expect(providerFromEnv().name).toBe("fixture");
  });
});
