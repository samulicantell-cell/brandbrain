import { brainById } from "@/lib/brandbook";

export const dynamic = "force-dynamic";
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await brainById(id);
  if (!b) return new Response("not found", { status: 404 });
  return new Response(JSON.stringify(b.brain.tokens, null, 2), { headers: { "content-type": "application/json", "content-disposition": `attachment; filename="${b.brain.meta.name}-tokens.json"` } });
}
