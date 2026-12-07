import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const stores = await getStores();
    const db = await stores.brains.health();
    const body = { ok: db.ok, storage: stores.kind, db: db.kind, blobs: stores.blobs.kind, llm: process.env.LLM_PROVIDER ?? "anthropic" };
    return Response.json(body, { status: db.ok ? 200 : 503 });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 503 });
  }
}
