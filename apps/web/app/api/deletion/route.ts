import { currentSession } from "@/lib/auth";
import { loadEngine } from "@/lib/engine";
import { enqueue } from "@/lib/jobs";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";
/**
 * Owner deletion request: the signed-in e-mail must be the brain's owner or on the brand's domain (the magic link
 * proves the address). Writes an audit row without content and queues the deletion job (brain, versions, cache,
 * share links; runs within 24 h, inline in a single-process deploy).
 */
export async function POST(req: Request) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "Sign in with the owner's e-mail first (magic link)." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { brainId?: string; email?: string; reason?: string };
  if (!body.brainId) return Response.json({ error: "brainId is required" }, { status: 400 });
  const stores = await getStores();
  const row = await stores.brains.getBrain(body.brainId);
  if (!row || row.status === "deleted") return Response.json({ error: "not found" }, { status: 404 });
  if (!isOwner(session.email, row.owner_email, row.domain)) return Response.json({ error: "Only the owner can request deletion: sign in with an e-mail on the brand's domain." }, { status: 403 });
  body.email = session.email;
  const engine = await loadEngine();
  await stores.brains.db.query("INSERT INTO audit (id, action, subject, actor) VALUES ($1,'deletion.requested',$2,$3)", [engine.newId(24), body.brainId, body.email!.toLowerCase()]);
  const job = await enqueue("deletion", { brainId: body.brainId, requestedBy: body.email!.toLowerCase(), requestedAt: new Date().toISOString() });
  return Response.json({ ok: true, jobId: job.id, within: "24 h" });
}

export function isOwner(email: string, owner: string | null, domain: string | null): boolean {
  const e = email.toLowerCase();
  if (owner && owner.toLowerCase() === e) return true;
  const d = (domain ?? "").toLowerCase();
  const ed = e.split("@")[1] ?? "";
  return d !== "" && (ed === d || ed.endsWith(`.${d}`));
}
