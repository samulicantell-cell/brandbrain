import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";

/** Inline preview of sample n (1–3), ?kind=brain|plain. Downloads go through /api/brains/<id>/samples/<n>/download. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const kind = new URL(req.url).searchParams.get("kind") === "plain" ? "plain" : "brain";
  const stores = await getStores();
  const bytes = await stores.blobs.get(`builds/${id}/sample-${Number(n)}-${kind}.png`);
  if (!bytes) return new Response("not found", { status: 404 });
  return new Response(Buffer.from(bytes), { headers: { "content-type": "image/png", "cache-control": "public, max-age=3600" } });
}
