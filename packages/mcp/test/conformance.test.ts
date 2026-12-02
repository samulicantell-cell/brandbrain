import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { importFolder, skillBundleFiles } from "engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TOOL_NAMES } from "../src/server.ts";
import { ROOT, startTestServer } from "./helpers.ts";

let srv: Awaited<ReturnType<typeof startTestServer>>;
beforeAll(async () => {
  srv = await startTestServer();
});
afterAll(async () => {
  await srv.close();
});

async function client() {
  const c = new Client({ name: "conformance", version: "0.1.0" });
  await c.connect(new StreamableHTTPClientTransport(new URL(srv.url)));
  return c;
}
const parse = <T>(r: unknown) => {
  const x = r as { content?: { text: string }[]; structuredContent?: unknown };
  return (x.structuredContent ?? JSON.parse(x.content![0]!.text)) as T;
};

describe("MCP conformance (official SDK client over Streamable HTTP)", () => {
  it("initialises without auth and lists exactly the six read-only tools", async () => {
    const c = await client();
    const { tools } = await c.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([...TOOL_NAMES].sort());
    for (const t of tools) {
      expect(t.annotations?.readOnlyHint, t.name).toBe(true);
      expect(t.annotations?.destructiveHint, t.name).toBe(false);
      expect(t.name).not.toMatch(/set|put|write|update|delete|create/);
    }
    await c.close();
  });
  it("get_brand returns the core ≤ 200 lines with the unverified status", async () => {
    const c = await client();
    const r = parse<{ brand_md: string; lines: number; status: string; version: number }>(await c.callTool({ name: "get_brand", arguments: {} }));
    expect(r.lines).toBeLessThanOrEqual(200);
    expect(r.brand_md).toContain("## Hard rules");
    expect(r.status).toBe("unverified");
    expect(r.version).toBe(1);
    await c.close();
  });
  it("get_tokens, get_voice, get_examples, get_facts answer with brain data", async () => {
    const c = await client();
    const tokens = parse<{ tokens: { color: { role: unknown } } }>(await c.callTool({ name: "get_tokens", arguments: {} }));
    expect(tokens.tokens.color.role).toBeTruthy();
    const voice = parse<{ channels: { channel: string; say: string[] }[]; available_languages: string[] }>(await c.callTool({ name: "get_voice", arguments: { language: "fi", channel: "Instagram" } }));
    expect(voice.available_languages).toContain("fi");
    expect(voice.channels[0]?.say.length).toBeGreaterThan(0);
    const ex = parse<{ examples: unknown[] }>(await c.callTool({ name: "get_examples", arguments: { kind: "all" } }));
    expect(Array.isArray(ex.examples)).toBe(true);
    const facts = parse<{ claims: { source_url: string }[] }>(await c.callTool({ name: "get_facts", arguments: {} }));
    expect(facts.claims.length).toBeGreaterThan(0);
    expect(facts.claims.every((x) => x.source_url.startsWith("http"))).toBe(true);
    await c.close();
  });
  it("check_text runs the text rules and returns the autofixed text", async () => {
    const c = await client();
    const r = parse<{ blocks: number; fixed_text: string; findings: { id: string }[] }>(await c.callTool({ name: "check_text", arguments: { text: 'Maailman parhaat saunatekstiilit! Hinta 89€ "heti"', language: "fi" } }));
    expect(r.blocks).toBeGreaterThan(0);
    expect(r.findings.map((f) => f.id)).toEqual(expect.arrayContaining(["claims.unsourced", "locale.nbsp-unit", "locale.quotes"]));
    expect(r.fixed_text).toContain("89 €");
    await c.close();
  });
  it("rejects bad input, unknown brains and has no write surface", async () => {
    const c = await client();
    const bad = await c.callTool({ name: "get_voice", arguments: { language: "de" } });
    expect(bad.isError).toBe(true);
    await c.close();
    const res = await fetch(srv.url.replace(/\/mcp\/.*$/, "/mcp/doesnotexist000000000000"), { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) });
    expect(res.status).toBe(404);
    const info = await (await fetch(srv.url)).json();
    expect(info).toMatchObject({ status: "unverified", transport: "streamable-http" });
  });
  it("rate-limits per IP", async () => {
    const limited = await startTestServer(5);
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 8; i++) statuses.push((await fetch(limited.url)).status);
      expect(statuses.filter((s) => s === 429).length).toBeGreaterThanOrEqual(3);
    } finally {
      await limited.close();
    }
  });
  it("exports the halla Skill folder for the skill lint (out/halla-skill)", () => {
    const { brain } = importFolder(`${ROOT}/brains/halla`);
    const dir = join(ROOT, "out/halla-skill");
    for (const [p, bytes] of skillBundleFiles(brain)) {
      mkdirSync(dirname(join(dir, p)), { recursive: true });
      writeFileSync(join(dir, p), bytes);
    }
    expect(skillBundleFiles(brain).has("references/voice/fi.md")).toBe(true);
  });
});
