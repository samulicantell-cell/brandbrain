/**
 * Queue consumer: crawl, extract, render, check. Polls the jobs table.
 * Dev: connects to the web process's PGlite over PG_SOCKET_URL (default postgres://postgres@127.0.0.1:5433/postgres).
 * Prod: Postgres + S3 via BB_STORAGE=prod.
 */
import { createStores, type Stores } from "engine";
import { handlers } from "./handlers.ts";

const POLL_MS = Number(process.env.WORKER_POLL_MS ?? "1000");

async function connect(): Promise<Stores> {
  if ((process.env.BB_STORAGE ?? "dev") === "dev" && !process.env.PG_SOCKET_URL) {
    process.env.PG_SOCKET_URL = "postgres://postgres@127.0.0.1:5433/postgres";
  }
  let delay = 500;
  for (let i = 0; i < 60; i++) {
    try {
      return await createStores();
    } catch (e) {
      process.stderr.write(`[worker] waiting for database (${(e as Error).message})\n`);
      await new Promise((r) => setTimeout(r, delay));
      delay = Math.min(delay * 1.5, 5000);
    }
  }
  throw new Error("worker could not connect to the database");
}

export async function runOnce(stores: Stores): Promise<boolean> {
  const job = await stores.brains.claimJob(Object.keys(handlers));
  if (!job) return false;
  const handler = handlers[job.kind];
  try {
    if (!handler) throw new Error(`no handler for ${job.kind}`);
    const result = await handler(job.payload, stores);
    await stores.brains.finishJob(job.id, result);
  } catch (e) {
    await stores.brains.finishJob(job.id, null, (e as Error).message);
  }
  return true;
}

async function main() {
  const stores = await connect();
  process.stdout.write(`[worker] ready (${stores.kind}); handlers: ${Object.keys(handlers).join(", ")}\n`);
  let stopping = false;
  const stop = () => {
    stopping = true;
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  while (!stopping) {
    const did = await runOnce(stores);
    if (!did) await new Promise((r) => setTimeout(r, POLL_MS));
  }
  await stores.close();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    process.stderr.write(`${(e as Error).stack}\n`);
    process.exit(1);
  });
}
