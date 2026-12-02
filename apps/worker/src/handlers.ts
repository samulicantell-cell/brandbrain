import type { Stores } from "engine";
import { buildHtml, check, importFolder, loadPublished, loadTemplate, render, slotTexts } from "engine";

export type JobHandler = (payload: Record<string, unknown>, stores: Stores) => Promise<Record<string, unknown>>;

/** Job kinds the worker consumes. crawl/extract arrive with phase 4. */
export const handlers: Record<string, JobHandler> = {
  ping: async (payload) => ({ pong: true, echo: payload }),

  /** Render + check one piece for a published brain; outputs go to blobs renders/<job>/. */
  render: async (payload, stores) => {
    const p = payload as { brainId: string; template: string; formatId: string; variant?: string; lang: "fi" | "sv" | "en"; slots: Record<string, unknown>; key: string; pdf?: boolean };
    const brain = await loadPublished(p.brainId, stores);
    const template = loadTemplate(p.template, brain);
    const built = buildHtml({ template, formatId: p.formatId, variant: p.variant, slots: p.slots, brain, lang: p.lang });
    const r = await render(built, { pdf: p.pdf ?? template.def.export === "pdf" });
    for (const [i, png] of r.pngs.entries()) await stores.blobs.put(`renders/${p.key}-${i + 1}.png`, png, "image/png");
    if (r.pdf) await stores.blobs.put(`renders/${p.key}.pdf`, r.pdf, "application/pdf");
    const report = check({ brain, lang: p.lang, texts: slotTexts(p.slots), slots: p.slots, template, formatId: p.formatId, layout: r.layout });
    return { pages: r.pngs.length, blocks: report.blocks, warns: report.warns, findings: report.findings.map(({ apply, ...f }) => f) };
  },

  /** Import a brain folder from disk (dev/admin use). */
  import: async (payload, stores) => {
    const { publish } = await import("engine");
    const { brain, proposals } = importFolder(String(payload.dir));
    const r = await publish(brain, stores);
    return { id: r.id, version: r.version, proposals };
  },
};
