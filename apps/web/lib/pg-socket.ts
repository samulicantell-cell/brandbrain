import { getStores } from "./stores";

declare global {
  // eslint-disable-next-line no-var
  var __bbPgSocket: Promise<void> | undefined;
}

export function startPgSocket(): Promise<void> {
  if (!globalThis.__bbPgSocket) {
    globalThis.__bbPgSocket = (async () => {
      const stores = await getStores();
      const pg = (stores.brains.db as { raw?: unknown }).raw;
      if (!pg) return;
      const { PGLiteSocketServer } = await import(/* webpackIgnore: true */ "@electric-sql/pglite-socket");
      const port = Number(process.env.PG_SOCKET_PORT ?? "5433");
      // biome-ignore lint/suspicious/noExplicitAny: pglite instance type is opaque here
      const server = new PGLiteSocketServer({ db: pg as any, port, host: "127.0.0.1" });
      await server.start();
      process.stderr.write(`[dev] PGlite available on postgres://postgres@127.0.0.1:${port}/postgres for the worker\n`);
    })().catch((e) => {
      process.stderr.write(`[dev] pglite socket not started: ${(e as Error).message}\n`);
    });
  }
  return globalThis.__bbPgSocket;
}
