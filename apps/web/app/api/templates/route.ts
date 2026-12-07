import { loadEngine } from "@/lib/engine";

export const dynamic = "force-dynamic";

export async function GET() {
  const engine = await loadEngine();
  return Response.json(engine.listTemplateIds().map((id) => {
    const t = engine.loadTemplate(id);
    return { id, name: t.def.name, description: t.def.description, export: t.def.export, formats: t.def.formats.map((f) => ({ id: f.id, width: f.width, height: f.height, unit: f.unit ?? "px" })), slots: t.def.slots, variants: t.def.variants ?? ["a"] };
  }));
}
