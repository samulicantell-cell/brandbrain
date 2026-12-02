import { createServer } from "node:http";
import { resolve } from "node:path";
import { createStores, importFolder, publish, type Stores } from "engine";
import { createBrainMcp } from "../src/server.ts";
import { storeBrainLoader } from "../src/loader.ts";

export const ROOT = resolve(import.meta.dirname, "../../..");

/** In-process MCP server over a memory store with halla published. */
export async function startTestServer(ratePerMinute = 100_000): Promise<{ url: string; brainId: string; stores: Stores; close: () => Promise<void> }> {
  const stores = await createStores({ kind: "memory" });
  const { brain } = importFolder(`${ROOT}/brains/halla`);
  const { id } = await publish(brain, stores);
  const mcp = createBrainMcp({ loadBrain: storeBrainLoader(stores), ratePerMinute });
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const url = new URL(req.url ?? "/", "http://localhost");
    const m = url.pathname.match(/^\/mcp\/([^/]+)$/);
    if (!m) {
      res.writeHead(404);
      res.end();
      return;
    }
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const request = new Request(`http://localhost${url.pathname}`, { method: req.method, headers: req.headers as Record<string, string>, body: body && req.method !== "GET" ? body : undefined });
    const response = await mcp.handle(request, m[1]!, req.socket.remoteAddress ?? "test");
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as { port: number }).port;
  return { url: `http://127.0.0.1:${port}/mcp/${id}`, brainId: id, stores, close: async () => { await new Promise<void>((r) => server.close(() => r())); await stores.close(); } };
}
