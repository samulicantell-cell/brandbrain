import { brainById } from "@/lib/brandbook";
import { loadEngine } from "@/lib/engine";

export const dynamic = "force-dynamic";
/** Agent Skills zip: SKILL.md + references/ + assets/. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await brainById(id);
  if (!b) return new Response("not found", { status: 404 });
  const engine = await loadEngine();
  const files = engine.skillBundleFiles(b.brain);
  const prefixed = new Map([...files].map(([p, bytes]) => [`${b.brain.meta.name}-brand/${p}`, bytes]));
  const zip = engine.zipFiles(prefixed);
  return new Response(Buffer.from(zip), { headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${b.brain.meta.name}-skill.zip"` } });
}
