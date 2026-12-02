import { currentSession } from "@/lib/auth";
import { loadEngine } from "@/lib/engine";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";

/** Import a brain folder zip (canonical format) and publish it. Body: the zip bytes. */
export async function POST(req: Request) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "unauthenticated" }, { status: 401 });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.byteLength > 20_000_000) return Response.json({ error: "zip larger than 20 MB" }, { status: 413 });
  try {
    const engine = await loadEngine();
    const stores = await getStores();
    const r = await engine.importZip(bytes, stores);
    return Response.json({ id: r.id, version: r.version });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 422 });
  }
}
