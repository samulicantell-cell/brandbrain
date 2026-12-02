/**
 * Read-only MCP server for published brain bundles. Stateless Streamable HTTP: one McpServer + transport per
 * request, responses cached per brain version, token-bucket rate limit per IP, no write tools, no auth.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { type Brain, type Language, checkText } from "engine";
import { z } from "zod";

export interface LoadedBrain {
  brain: Brain;
  version: number;
  verified: boolean;
}
export interface BrainMcpOptions {
  loadBrain: (id: string) => Promise<LoadedBrain | null>;
  /** requests per minute per IP (default 120) */
  ratePerMinute?: number;
  version?: string;
}

export const TOOL_NAMES = ["get_brand", "get_tokens", "get_voice", "get_examples", "get_facts", "check_text"] as const;

/** Token bucket per client IP. */
class RateLimiter {
  private buckets = new Map<string, { tokens: number; at: number }>();
  private perMinute: number;
  constructor(perMinute: number) {
    this.perMinute = perMinute;
  }
  take(ip: string): boolean {
    const now = Date.now();
    const b = this.buckets.get(ip) ?? { tokens: this.perMinute, at: now };
    b.tokens = Math.min(this.perMinute, b.tokens + ((now - b.at) / 60_000) * this.perMinute);
    b.at = now;
    if (b.tokens < 1) {
      this.buckets.set(ip, b);
      return false;
    }
    b.tokens -= 1;
    this.buckets.set(ip, b);
    if (this.buckets.size > 10_000) this.buckets.clear();
    return true;
  }
}

const td = new TextDecoder();
const text = (b: Uint8Array | undefined) => (b ? td.decode(b) : "");

/** Tool payloads per brain version: computed once, served from memory afterwards. */
export class ToolCache {
  private map = new Map<string, unknown>();
  get<T>(key: string, make: () => T): T {
    if (!this.map.has(key)) {
      if (this.map.size > 5000) this.map.clear();
      this.map.set(key, make());
    }
    return this.map.get(key) as T;
  }
}

export function toolPayloads(loaded: LoadedBrain, cache: ToolCache) {
  const { brain, version, verified } = loaded;
  const k = `${brain.meta.name}@${version}`;
  const status = verified ? "verified" : "unverified";
  const base = { brain: brain.meta.name, display_name: brain.meta.display_name, version, status };
  return {
    get_brand: () => cache.get(`${k}:brand`, () => ({ ...base, brand_md: brain.brandMd, lines: brain.brandMd.split("\n").length })),
    get_tokens: () => cache.get(`${k}:tokens`, () => ({ ...base, tokens: brain.tokens })),
    get_voice: (language: Language, channel?: string) =>
      cache.get(`${k}:voice:${language}:${channel ?? ""}`, () => {
        const md = brain.voice[language] ?? "";
        const sections = md.split(/^##\s+/m).slice(1).map((s) => {
          const [head, ...rest] = s.split("\n");
          const say: string[] = [];
          const never: string[] = [];
          for (const line of rest) {
            const q = [...line.matchAll(/[“"]([^“”"]+)[”"]/g)].map((m) => m[1]!);
            if (/^(we say|sanomme|vi säger):/i.test(line)) say.push(...q);
            else if (/^(we never say|emme sano|vi säger aldrig|never say):/i.test(line)) never.push(...q);
          }
          return { channel: head!.trim(), say, never };
        });
        const filtered = channel ? sections.filter((s) => s.channel.toLowerCase().includes(channel.toLowerCase())) : sections;
        return { ...base, language, available_languages: (["fi", "sv", "en"] as const).filter((l) => brain.voice[l]), channels: filtered.length ? filtered : sections, terms: brain.terms ?? null };
      }),
    get_examples: (kind: "approved" | "rejected" | "all") =>
      cache.get(`${k}:examples:${kind}`, () => {
        const items: { kind: string; path: string; reason: string; content?: string }[] = [];
        for (const [p, b] of brain.files) {
          const m = p.match(/^examples\/(approved|rejected)\/(.+)$/);
          if (!m || (kind !== "all" && m[1] !== kind)) continue;
          const body = text(b);
          const reason = body.match(/^(?:reason|why|syy):\s*(.+)$/im)?.[1] ?? "";
          items.push({ kind: m[1]!, path: p, reason, content: p.endsWith(".md") ? body.slice(0, 4000) : undefined });
        }
        return { ...base, examples: items };
      }),
    get_facts: () => cache.get(`${k}:facts`, () => ({ ...base, offers_md: text(brain.files.get("facts/offers.md")), claims: brain.claims, names: brain.names })),
    check_text: (t: string, language: Language) => {
      const r = checkText(t, brain, language);
      return { ...base, language, blocks: r.blocks, warns: r.warns, autofixes: r.autofixes, fixed_text: r.fixedTexts.text, findings: r.findings.map(({ apply, ...f }) => f) };
    },
  };
}

export function createBrainMcp(opts: BrainMcpOptions) {
  const limiter = new RateLimiter(opts.ratePerMinute ?? Number(process.env.MCP_RATE_PER_MIN ?? "120"));
  const cache = new ToolCache();

  function buildServer(loaded: LoadedBrain): McpServer {
    const server = new McpServer({ name: `brandbrain-${loaded.brain.meta.name}`, version: opts.version ?? "0.1.0" }, { capabilities: { tools: {} } });
    const p = toolPayloads(loaded, cache);
    const ro = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
    const json = (v: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(v) }], structuredContent: v as Record<string, unknown> });
    server.registerTool("get_brand", { title: "Brand core", description: "The core brand.md (≤ 200 lines): who, for whom, promise, voice, hard rules. Read this first.", annotations: ro }, async () => json(p.get_brand()));
    server.registerTool("get_tokens", { title: "Design tokens", description: "DTCG tokens: colour roles, typography, spacing, radius, motion.", annotations: ro }, async () => json(p.get_tokens()));
    server.registerTool("get_voice", { title: "Voice examples", description: "We say / never say examples for a language and channel (Instagram, Web, Newsletter, LinkedIn).", inputSchema: { language: z.enum(["fi", "sv", "en"]), channel: z.string().max(40).optional() }, annotations: ro }, async ({ language, channel }) => json(p.get_voice(language, channel)));
    server.registerTool("get_examples", { title: "Approved and rejected work", description: "Examples with the reason they were approved or rejected.", inputSchema: { kind: z.enum(["approved", "rejected", "all"]).default("all") }, annotations: ro }, async ({ kind }) => json(p.get_examples(kind)));
    server.registerTool("get_facts", { title: "Offers and claims", description: "Offers, public prices and every claim with its source URL. Use no number or superlative that is not here.", annotations: ro }, async () => json(p.get_facts()));
    server.registerTool("check_text", { title: "Check text", description: "Run the brand's text rules (locale typography, banned terms, product names, unsourced claims, Finnish legal reminders) on a text. Returns findings and the autofixed text.", inputSchema: { text: z.string().min(1).max(20_000), language: z.enum(["fi", "sv", "en"]) }, annotations: ro }, async ({ text: t, language }) => json(p.check_text(t, language)));
    return server;
  }

  /** Handle one HTTP request for /mcp/<brainId>. */
  async function handle(request: Request, brainId: string, ip = "unknown"): Promise<Response> {
    if (!limiter.take(ip)) return Response.json({ error: "rate limit exceeded" }, { status: 429, headers: { "retry-after": "30" } });
    if (!/^[a-z0-9]{16,64}$/.test(brainId)) return Response.json({ error: "not found" }, { status: 404 });
    const loaded = await opts.loadBrain(brainId);
    if (!loaded) return Response.json({ error: "not found" }, { status: 404 });
    if (request.method === "GET" && !(request.headers.get("accept") ?? "").includes("text/event-stream")) {
      return Response.json({ name: `brandbrain-${loaded.brain.meta.name}`, status: loaded.verified ? "verified" : "unverified", version: loaded.version, transport: "streamable-http", tools: TOOL_NAMES, usage: "POST JSON-RPC (MCP) to this URL; no auth; read-only" });
    }
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    const server = buildServer(loaded);
    await server.connect(transport);
    try {
      return await transport.handleRequest(request);
    } finally {
      void server.close().catch(() => undefined);
    }
  }
  return { handle, cache };
}
