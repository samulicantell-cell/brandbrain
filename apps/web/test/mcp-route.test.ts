import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { beforeAll, expect, it } from "vitest";

const ROOT = resolve(process.cwd(), "../..");
let id = "";
beforeAll(async () => {
  process.env.BB_STORAGE = "dev";
  process.env.BB_DATA_DIR = mkdtempSync(join(tmpdir(), "bb-mcp-"));
  const { getStores } = await import("../lib/stores");
  const { loadEngine } = await import("../lib/engine");
  const engine = await loadEngine();
  const stores = await getStores();
  const { brain } = engine.importFolder(`${ROOT}/brains/halla`);
  id = (await engine.publish(brain, stores)).id;
});

it("/mcp/<id> answers GET with server info and POST initialize with a JSON-RPC result", async () => {
  const { GET, POST } = await import("../app/mcp/[id]/route");
  const params = Promise.resolve({ id });
  const info = await GET(new Request(`http://localhost/mcp/${id}`), { params });
  expect(info.status).toBe(200);
  expect(await info.json()).toMatchObject({ status: "unverified", transport: "streamable-http" });
  const init = await POST(
    new Request(`http://localhost/mcp/${id}`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } } }) }),
    { params },
  );
  expect(init.status).toBe(200);
  const body = (await init.json()) as { result: { serverInfo: { name: string }; capabilities: { tools?: unknown } } };
  expect(body.result.serverInfo.name).toBe("brandbrain-halla");
  expect(body.result.capabilities.tools).toBeTruthy();
  const missing = await GET(new Request("http://localhost/mcp/nope"), { params: Promise.resolve({ id: "nope" }) });
  expect(missing.status).toBe(404);
});
