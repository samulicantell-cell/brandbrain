import { currentSession } from "@/lib/auth";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "unauthenticated" }, { status: 401 });
  const stores = await getStores();
  const run = new URL(req.url).searchParams.get("run");
  const rows = await stores.brains.db.query(
    `SELECT id, brain_id, brief_id, variant, decision, reason, actor, payload, created_at FROM decisions WHERE actor=$1 ${run ? "AND brief_id=$2" : ""} ORDER BY created_at DESC LIMIT 100`,
    run ? [session.email, run] : [session.email],
  );
  return Response.json(rows);
}
