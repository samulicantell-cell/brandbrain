import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";

/** Published brains (Studio and MCP read only published versions). */
export async function GET() {
  const stores = await getStores();
  const rows = await stores.brains.listBrains();
  return Response.json(rows.filter((r) => r.status === "published").map((r) => ({ id: r.id, slug: r.slug, display_name: r.display_name, version: r.current_version, verified: r.verified, languages: (r.meta as { languages?: string[] }).languages ?? [] })));
}
