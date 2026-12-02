// biome-ignore lint/style/useNodejsImportProtocol: the node: scheme breaks Next.js' webpack build for route handlers
import { readFile } from "fs/promises";
import { loadEngine } from "@/lib/engine";

/** Pinned brand fonts (OFL) for the brand book page: /api/fonts/inter-400.woff2 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!/^[a-z0-9-]+\.woff2$/.test(file)) return new Response("not found", { status: 404 });
  const engine = await loadEngine();
  try {
    const bytes = await readFile(`${engine.FONT_DIR}/${file}`);
    return new Response(bytes, { headers: { "content-type": "font/woff2", "cache-control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("not found", { status: 404 });
  }
}
