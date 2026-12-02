import { loadEngine } from "@/lib/engine";
import { enqueue } from "@/lib/jobs";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";
/** Owner deletion request: audit row without content + a deletion job (removes brain, versions, cache, share links within 24 h). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { brainId?: string; email?: string; reason?: string };
  if (!body.brainId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email ?? "")) return Response.json({ error: "brainId and a valid e-mail are required" }, { status: 400 });
  const stores = await getStores();
  const row = await stores.brains.getBrain(body.brainId);
  if (!row) return Response.json({ error: "not found" }, { status: 404 });
  const engine = await loadEngine();
  await stores.brains.db.query("INSERT INTO audit (id, action, subject, actor) VALUES ($1,'deletion.requested',$2,$3)", [engine.newId(24), body.brainId, body.email!.toLowerCase()]);
  const job = await enqueue("deletion", { brainId: body.brainId, requestedBy: body.email!.toLowerCase(), requestedAt: new Date().toISOString() });
  return Response.json({ ok: true, jobId: job.id, within: "24 h" });
}
