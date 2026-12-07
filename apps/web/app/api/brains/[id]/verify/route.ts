import { resolveTxt } from "node:dns/promises";
import { currentSession } from "@/lib/auth";
import { brainById } from "@/lib/brandbook";
import { loadEngine } from "@/lib/engine";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";

/** Test hook: BB_DNS_STUB='{"example.com":["brandbrain-verify=abc"]}' replaces real DNS lookups; "__auto__" answers as if the record were published. */
async function txtRecords(domain: string, expected: string): Promise<string[]> {
  const stub = process.env.BB_DNS_STUB;
  if (stub === "__auto__" && process.env.NODE_ENV !== "production") return [expected];
  if (stub && stub !== "__auto__") return (JSON.parse(stub) as Record<string, string[]>)[domain] ?? [];
  try {
    return (await resolveTxt(domain)).map((r) => r.join(""));
  } catch {
    return [];
  }
}

/** GET → current verification state and the DNS token to publish; POST → check the DNS TXT record now. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "sign in first" }, { status: 401 });
  const { id } = await params;
  const b = await brainById(id);
  if (!b) return Response.json({ error: "not found" }, { status: 404 });
  const stores = await getStores();
  const engine = await loadEngine();
  let rows = await stores.brains.db.query<{ method: string; token: string; verified_at: string | null }>("SELECT method, token, verified_at FROM verifications WHERE brain_id=$1", [id]);
  if (!rows[0]) {
    await stores.brains.db.query("INSERT INTO verifications (brain_id, method, token) VALUES ($1,'dns',$2)", [id, engine.newId(24)]);
    rows = await stores.brains.db.query("SELECT method, token, verified_at FROM verifications WHERE brain_id=$1", [id]);
  }
  const v = rows[0]!;
  return Response.json({ verified: b.row.verified, domain: b.row.domain, method: v.method, dns_record: { type: "TXT", host: b.row.domain, value: `brandbrain-verify=${v.token}` }, verified_at: v.verified_at });
}

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "sign in first" }, { status: 401 });
  const { id } = await params;
  const b = await brainById(id);
  if (!b?.row.domain) return Response.json({ error: "not found" }, { status: 404 });
  const stores = await getStores();
  const rows = await stores.brains.db.query<{ token: string }>("SELECT token FROM verifications WHERE brain_id=$1", [id]);
  const token = rows[0]?.token;
  if (!token) return Response.json({ error: "request the record first (GET)" }, { status: 400 });
  const records = await txtRecords(b.row.domain, `brandbrain-verify=${token}`);
  const found = records.some((r) => r.trim() === `brandbrain-verify=${token}`);
  if (!found) return Response.json({ verified: false, domain: b.row.domain, looked_for: `brandbrain-verify=${token}`, found: records.length }, { status: 409 });
  await stores.brains.db.query("UPDATE verifications SET method='dns', verified_at=now() WHERE brain_id=$1", [id]);
  await stores.brains.updateBrain(id, { verified: true, owner_email: b.row.owner_email ?? session.email });
  const engine = await loadEngine();
  await stores.brains.db.query("INSERT INTO audit (id, action, subject, actor) VALUES ($1,'verified.dns',$2,$3)", [engine.newId(24), id, session.email]);
  return Response.json({ verified: true, method: "dns" });
}
