/**
 * Dev storage has one PGlite owner: this process. It exposes PGlite over the Postgres wire protocol on
 * PG_SOCKET_PORT (default 5433) so the worker (and tests) can share the same database without Docker.
 * It also seeds the example brains when the store is empty.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if ((process.env.BB_STORAGE ?? "dev") !== "dev" || process.env.PG_SOCKET_URL) return;
  const { startPgSocket } = await import("./lib/pg-socket");
  await startPgSocket();
  const { seedBrains } = await import("./lib/seed");
  await seedBrains();
}
