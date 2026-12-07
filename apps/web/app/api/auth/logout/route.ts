import { cookies } from "next/headers";
import { SESSION_COOKIE, currentSession } from "@/lib/auth";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";
export async function POST() {
  const s = await currentSession();
  if (s) {
    const stores = await getStores();
    await stores.brains.db.query("DELETE FROM sessions WHERE token=$1", [s.token]);
  }
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}
