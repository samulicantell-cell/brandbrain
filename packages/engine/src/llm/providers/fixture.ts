import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { LlmProvider, LlmRequest, ProviderResult } from "../types.ts";

export const FIXTURE_DIR =
  process.env.LLM_FIXTURE_DIR ?? resolve(dirname(fileURLToPath(import.meta.url)), "../../../fixtures/llm");

export function fixtureKey(req: LlmRequest): string {
  const h = createHash("sha256");
  h.update(JSON.stringify({ purpose: req.purpose, system: req.system, instructions: req.instructions ?? "", messages: req.messages }));
  return `${req.purpose.replace(/[^a-z0-9_-]/gi, "_")}-${h.digest("hex").slice(0, 16)}`;
}

/**
 * Deterministic provider for tests and offline runs. Looks up fixtures/llm/<purpose>-<hash>.json.
 * Optionally wraps a real provider: LLM_RECORD=1 records misses. `handlers` lets tests answer by purpose.
 */
export class FixtureProvider implements LlmProvider {
  name = "fixture";
  private inner?: LlmProvider;
  handlers: Record<string, (req: LlmRequest) => string | Promise<string>>;
  private dir: string;
  constructor(
    inner?: LlmProvider,
    handlers: Record<string, (req: LlmRequest) => string | Promise<string>> = {},
    dir = FIXTURE_DIR,
  ) {
    this.inner = inner;
    this.handlers = handlers;
    this.dir = dir;
  }
  async complete(req: LlmRequest, model: string): Promise<ProviderResult> {
    const key = fixtureKey(req);
    const file = join(this.dir, `${key}.json`);
    if (existsSync(file)) {
      const rec = JSON.parse(readFileSync(file, "utf8")) as { text: string };
      return { text: rec.text, usage: estimateUsage(req, rec.text) };
    }
    const handler = this.handlers[req.purpose] ?? this.handlers["*"];
    if (handler) {
      const text = await handler(req);
      return { text, usage: estimateUsage(req, text) };
    }
    if (this.inner && process.env.LLM_RECORD === "1") {
      const res = await this.inner.complete(req, model);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, `${JSON.stringify({ purpose: req.purpose, model, text: res.text }, null, 2)}\n`);
      return res;
    }
    throw new Error(`no LLM fixture for ${key} (purpose ${req.purpose}); run with a real provider and LLM_RECORD=1`);
  }
}

function estimateUsage(req: LlmRequest, text: string) {
  const chars = req.system.length + (req.instructions?.length ?? 0) + req.messages.reduce((n, m) => n + m.content.length, 0);
  return { input: Math.ceil(chars / 4), output: Math.ceil(text.length / 4), cacheRead: 0, cacheWrite: 0 };
}
