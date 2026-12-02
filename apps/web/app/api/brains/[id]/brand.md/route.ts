import { brainById } from "@/lib/brandbook";

export const dynamic = "force-dynamic";
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await brainById(id);
  if (!b) return new Response("not found", { status: 404 });
  return new Response(b.brain.brandMd, { headers: { "content-type": "text/markdown; charset=utf-8", "content-disposition": `attachment; filename="${b.brain.meta.name}-brand.md"` } });
}
