import { currentSession } from "@/lib/auth";
import { brainById } from "@/lib/brandbook";
import { FREE_LIMITS, account } from "@/lib/limits";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";
/** Sample downloads need domain verification (same-domain e-mail or DNS record). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const b = await brainById(id);
  if (!b) return Response.json({ error: "not found" }, { status: 404 });
  if (!b.row.verified) return Response.json({ error: "Sample downloads need a verified brand: sign in with an e-mail on the brand's domain or add the DNS record." }, { status: 403 });
  const session = await currentSession();
  if (!session) return Response.json({ error: "sign in first" }, { status: 401 });
  const acc = await account(session.email);
  if (acc.samples_used >= FREE_LIMITS.samples) return Response.json({ error: `The free tier includes ${FREE_LIMITS.samples} sample downloads.` }, { status: 402 });
  const stores = await getStores();
  const buildId = (b.row.meta as { build_id?: string }).build_id;
  const bytes = buildId ? await stores.blobs.get(`builds/${buildId}/sample-${Number(n)}-brain.png`) : null;
  if (!bytes) return Response.json({ error: "no sample" }, { status: 404 });
  await stores.brains.db.query("UPDATE accounts SET samples_used = samples_used + 1 WHERE email=$1", [session.email]);
  return new Response(Buffer.from(bytes), { headers: { "content-type": "image/png", "content-disposition": `attachment; filename="${b.brain.meta.name}-sample-${n}.png"` } });
}
