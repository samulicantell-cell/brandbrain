import { currentSession } from "@/lib/auth";
import { createRun } from "@/lib/studio";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "unauthenticated" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { brainId?: string; template?: string; formatId?: string; lang?: "fi" | "sv" | "en"; brief?: string; channel?: string };
  if (!body.brainId || !body.template || !body.formatId || !body.lang || !body.brief?.trim()) return Response.json({ error: "brainId, template, formatId, lang and brief are required" }, { status: 400 });
  if (body.brief.length > 4000) return Response.json({ error: "brief too long" }, { status: 400 });
  try {
    const run = await createRun({ email: session.email, brainId: body.brainId, template: body.template, formatId: body.formatId, lang: body.lang, brief: body.brief, channel: body.channel });
    return Response.json(run);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 422 });
  }
}
