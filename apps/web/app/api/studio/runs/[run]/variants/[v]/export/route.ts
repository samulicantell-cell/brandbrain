import { currentSession } from "@/lib/auth";
import { loadEngine } from "@/lib/engine";
import { getStores } from "@/lib/stores";
import { getOutput, getRun } from "@/lib/studio";

export const dynamic = "force-dynamic";

/** Export PNG (or PDF for pdf templates). A variant with checker blocks cannot be exported. */
export async function GET(_req: Request, { params }: { params: Promise<{ run: string; v: string }> }) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "unauthenticated" }, { status: 401 });
  const { run: runId, v } = await params;
  const run = await getRun(runId);
  const variant = run?.variants.find((x) => x.id === v);
  if (!run || !variant || run.email !== session.email) return Response.json({ error: "not found" }, { status: 404 });
  if (variant.report.blocks > 0) return Response.json({ error: `checker blocks export (${variant.report.blocks} block${variant.report.blocks > 1 ? "s" : ""})` }, { status: 409 });
  const engine = await loadEngine();
  const isPdf = engine.loadTemplate(run.template).def.export === "pdf";
  const bytes = await getOutput(run.id, v, 1, isPdf ? "pdf" : "png");
  if (!bytes) return Response.json({ error: "output missing" }, { status: 404 });
  const stores = await getStores();
  await stores.brains.db.query("UPDATE accounts SET studio_used = studio_used + 1 WHERE email=$1", [session.email]);
  await stores.brains.db.query("INSERT INTO ledger (id, brain_id, kind, amount, note) VALUES ($1,$2,'studio.export',1,$3)", [engine.newId(24), run.brainId, `${run.id}/${v}`]);
  const name = `${run.brainSlug}-${run.template}-${run.formatId.replace(/[^a-z0-9]/gi, "x")}-${v}.${isPdf ? "pdf" : "png"}`;
  return new Response(Buffer.from(bytes), { headers: { "content-type": isPdf ? "application/pdf" : "image/png", "content-disposition": `attachment; filename="${name}"` } });
}
