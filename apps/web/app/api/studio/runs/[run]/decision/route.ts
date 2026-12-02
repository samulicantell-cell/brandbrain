import { currentSession } from "@/lib/auth";
import { getRun, logDecision } from "@/lib/studio";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ run: string }> }) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "unauthenticated" }, { status: 401 });
  const { run: runId } = await params;
  const run = await getRun(runId);
  if (!run || run.email !== session.email) return Response.json({ error: "not found" }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { variant?: string; decision?: "approve" | "edit" | "discard"; reason?: string };
  if (!body.variant || !["approve", "edit", "discard"].includes(body.decision ?? "")) return Response.json({ error: "variant and decision required" }, { status: 400 });
  if (body.decision !== "approve" && !body.reason?.trim()) return Response.json({ error: "a reason is required for edit and discard" }, { status: 400 });
  const id = await logDecision(run, { variant: body.variant, decision: body.decision!, reason: body.reason?.trim(), actor: session.email });
  return Response.json({ ok: true, id });
}
