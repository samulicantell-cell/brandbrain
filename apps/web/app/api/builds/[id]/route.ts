import { loadEngine } from "@/lib/engine";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const engine = await loadEngine();
  const stores = await getStores();
  const p = await engine.readProgress(stores, id);
  if (!p) return Response.json({ error: "not found" }, { status: 404 });
  if (p.status === "done" && p.brainId) {
    const row = await stores.brains.getBrain(p.brainId);
    if (row && !(row.meta as { build_id?: string }).build_id) await stores.brains.updateBrain(p.brainId, { meta: { ...row.meta, build_id: id } });
  }
  return Response.json(p, { headers: { "cache-control": "no-store" } });
}
