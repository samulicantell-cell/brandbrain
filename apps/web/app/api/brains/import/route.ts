import { currentSession } from "@/lib/auth";
import { loadEngine } from "@/lib/engine";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";

/** Import a brain folder zip (canonical format) and publish it. Body: the zip bytes. */
export async function POST(req: Request) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "unauthenticated" }, { status: 401 });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.byteLength > 20_000_000) return Response.json({ error: "zip larger than 20 MB" }, { status: 413 });
  try {
    const engine = await loadEngine();
    const stores = await getStores();
    const files = engine.unzipFiles(bytes);
    const brain = engine.brainFromFiles(files);
    const existing = await stores.brains.getBrainBySlug(brain.meta.name);
    if (existing && existing.owner_email?.toLowerCase() !== session.email.toLowerCase()) {
      // a public slug is not a capability: give the upload its own slug instead of replacing the other brain
      let slug = brain.meta.name;
      for (let n = 2; await stores.brains.getBrainBySlug(slug); n++) slug = `${brain.meta.name}-${n}`;
      brain.meta = { ...brain.meta, name: slug };
      brain.slug = slug;
    }
    brain.meta = { ...brain.meta, status: "draft" };
    const r = await engine.publish(brain, stores);
    await stores.brains.updateBrain(r.id, { owner_email: existing?.owner_email ?? session.email });
    return Response.json({ id: r.id, version: r.version, slug: brain.meta.name });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 422 });
  }
}
