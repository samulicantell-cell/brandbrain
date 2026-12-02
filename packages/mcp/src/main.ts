/** Standalone MCP server (Docker / separate deploy): GET|POST /mcp/:id. The web app also serves the same handler at /mcp/[id]. */
import { serve } from "@hono/node-server";
import { createStores } from "engine";
import { Hono } from "hono";
import { storeBrainLoader } from "./loader.ts";
import { createBrainMcp } from "./server.ts";

const stores = await createStores();
const mcp = createBrainMcp({ loadBrain: storeBrainLoader(stores) });
const app = new Hono();
app.get("/healthz", (c) => c.json({ ok: true }));
app.all("/mcp/:id", (c) => mcp.handle(c.req.raw, c.req.param("id"), c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"));
const port = Number(process.env.MCP_PORT ?? 3300);
serve({ fetch: app.fetch, port }, () => process.stdout.write(`[mcp] listening on :${port}\n`));
