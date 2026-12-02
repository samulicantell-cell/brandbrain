import { currentSession } from "@/lib/auth";
import { editVariant, getOutput, getRun } from "@/lib/studio";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ run: string; v: string }> };

/** GET → PNG preview (?page=n) ; PATCH { slots?, variant? } → limited edit, re-check, re-render. */
export async function GET(req: Request, { params }: Params) {
  const { run, v } = await params;
  const page = Number(new URL(req.url).searchParams.get("page") ?? "1");
  const bytes = await getOutput(run, v, page);
  if (!bytes) return new Response("not found", { status: 404 });
  return new Response(Buffer.from(bytes), { headers: { "content-type": "image/png", "cache-control": "no-store" } });
}

export async function PATCH(req: Request, { params }: Params) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "unauthenticated" }, { status: 401 });
  const { run: runId, v } = await params;
  const run = await getRun(runId);
  if (!run || run.email !== session.email) return Response.json({ error: "not found" }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { slots?: Record<string, unknown>; variant?: string };
  try {
    const updated = await editVariant(run, v, body);
    return Response.json(updated);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 422 });
  }
}
