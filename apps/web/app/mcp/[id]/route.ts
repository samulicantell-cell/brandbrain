import { loadEngine } from "@/lib/engine";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";

declare global {
  // eslint-disable-next-line no-var
  var __bbMcp: Promise<{ handle: (req: Request, id: string, ip?: string) => Promise<Response> }> | undefined;
}

/** Read-only MCP endpoint: /mcp/<brain-id> (Streamable HTTP, no auth, stateless, rate-limited, cached per version). */
async function mcp() {
  if (!globalThis.__bbMcp) {
    globalThis.__bbMcp = (async () => {
      await loadEngine();
      const stores = await getStores();
      const m = (await import(/* webpackIgnore: true */ "mcp")) as typeof import("mcp");
      return m.createBrainMcp({ loadBrain: m.storeBrainLoader(stores) });
    })();
  }
  return globalThis.__bbMcp;
}

async function handle(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "unknown";
  return (await mcp()).handle(req, id, ip);
}
export const GET = handle;
export const POST = handle;
export const DELETE = handle;
