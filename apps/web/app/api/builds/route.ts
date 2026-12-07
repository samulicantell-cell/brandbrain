import { currentSession } from "@/lib/auth";
import { normalizeUrl, recentBrainForDomain } from "@/lib/brandbook";
import { loadEngine } from "@/lib/engine";
import { enqueue } from "@/lib/jobs";
import { RATE, account, budgetStatus, clientIp, rateLimit } from "@/lib/limits";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";
const FREE_LIMITS_BRAINS = () => Number(process.env.BB_FREE_BRAINS ?? "1");

/** POST { url } → { buildId } (or { brainId } when the same domain was built within 7 days). */
export async function POST(req: Request) {
  const ip = clientIp(req);
  const perIp = await rateLimit(`builds:ip:${ip}`, RATE.buildsPerIpPerHour, 3_600_000);
  if (!perIp.ok) return Response.json({ error: `Too many builds from this address; try again in an hour (${RATE.buildsPerIpPerHour} per hour).` }, { status: 429, headers: { "retry-after": "3600" } });
  const budget = await budgetStatus();
  if (budget.paused) return Response.json({ error: `Free builds are paused for today: the daily model budget (${budget.budget} €) is spent. Existing brand books keep working; builds resume tomorrow.`, paused: true }, { status: 503, headers: { "retry-after": "3600" } });
  const body = (await req.json().catch(() => ({}))) as { url?: string; lang?: "fi" | "sv" | "en" };
  let url: string;
  try {
    url = normalizeUrl(body.url ?? "");
  } catch {
    return Response.json({ error: "Enter a web address, e.g. halla.fi" }, { status: 400 });
  }
  const engine = await loadEngine();
  try {
    await engine.assertPublicUrl(url, { allowLocalhost: process.env.BB_ALLOW_LOCALHOST === "1" });
  } catch (e) {
    return Response.json({ error: `That address cannot be read: ${(e as Error).message}` }, { status: 400 });
  }
  const domain = new URL(url).hostname.replace(/^www\./, "");
  const existing = await recentBrainForDomain(domain);
  if (existing) {
    const meta = existing.meta as { build_id?: string };
    return Response.json({ brainId: existing.id, buildId: meta.build_id ?? null, cached: true });
  }
  const session = await currentSession();
  if (session) {
    const perEmail = await rateLimit(`builds:email:${session.email}`, RATE.buildsPerEmailPerDay, 86_400_000);
    if (!perEmail.ok) return Response.json({ error: "Daily build limit reached for this account." }, { status: 429 });
    const acc = await account(session.email);
    if (acc.brains_used >= FREE_LIMITS_BRAINS()) return Response.json({ error: "The free tier includes one brain per e-mail. Studio [PRICE] adds more." }, { status: 402 });
  }
  const stores = await getStores();
  const buildId = engine.newId(24);
  await stores.blobs.put(`builds/${buildId}/progress.json`, JSON.stringify({ buildId, url, status: "queued", startedAt: new Date().toISOString(), events: [], agents: { researcher: { status: "waiting", line: "Queued" }, writer: { status: "waiting", line: "Waiting" }, designer: { status: "waiting", line: "Waiting" }, checker: { status: "waiting", line: "Waiting" } } }), "application/json");
  await enqueue("build", { buildId, url, email: session?.email, lang: body.lang, allowLocalhost: process.env.BB_ALLOW_LOCALHOST === "1" });
  return Response.json({ buildId, cached: false });
}
