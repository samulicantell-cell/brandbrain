import { currentSession } from "@/lib/auth";
import { FREE_LIMITS, account, budgetStatus } from "@/lib/limits";
import { createRun } from "@/lib/studio";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "unauthenticated" }, { status: 401 });
  const acc = await account(session.email);
  if (acc.studio_used >= FREE_LIMITS.studio) return Response.json({ error: `The free tier includes ${FREE_LIMITS.studio} Studio generations. Studio [PRICE] adds more.` }, { status: 402 });
  const budget = await budgetStatus();
  if (budget.paused) return Response.json({ error: "Generations are paused for today: the daily model budget is spent.", paused: true }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { brainId?: string; template?: string; formatId?: string; lang?: "fi" | "sv" | "en"; brief?: string; channel?: string };
  if (!body.brainId || !body.template || !body.formatId || !body.lang || !body.brief?.trim()) return Response.json({ error: "brainId, template, formatId, lang and brief are required" }, { status: 400 });
  if (body.brief.length > 4000) return Response.json({ error: "brief too long" }, { status: 400 });
  try {
    const stores = await (await import("@/lib/stores")).getStores();
    await stores.brains.db.query("UPDATE accounts SET studio_used = studio_used + 1 WHERE email=$1", [session.email]);
    const run = await createRun({ email: session.email, brainId: body.brainId, template: body.template, formatId: body.formatId, lang: body.lang, brief: body.brief, channel: body.channel });
    return Response.json(run);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 422 });
  }
}
