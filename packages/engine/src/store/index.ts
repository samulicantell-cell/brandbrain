import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { FsBlobStore } from "./fs-blobs.ts";
import { S3BlobStore } from "./s3-blobs.ts";
import { SqlBrainStore } from "./sql-store.ts";
import type { Db, Stores } from "./types.ts";

export * from "./types.ts";
export { SqlBrainStore } from "./sql-store.ts";
export { FsBlobStore } from "./fs-blobs.ts";
export { S3BlobStore } from "./s3-blobs.ts";

/** Repository root (.data lives here in dev). Override with BB_DATA_DIR. */
export function dataDir(): string {
  return resolve(process.env.BB_DATA_DIR ?? join(process.cwd(), ".data"));
}

async function pgliteDb(dir: string | undefined): Promise<Db> {
  // webpackIgnore: these drivers stay external when the engine is bundled by Next.js.
  const { PGlite } = await import(/* webpackIgnore: true */ "@electric-sql/pglite");
  const pg = dir ? await PGlite.create(dir) : await PGlite.create();
  return {
    raw: pg,
    async query<T>(sql: string, params: unknown[] = []) {
      const res = await pg.query<T>(sql, params);
      return res.rows;
    },
    async close() {
      await pg.close();
    },
  };
}

async function postgresDb(url: string): Promise<Db> {
  const { default: pg } = await import(/* webpackIgnore: true */ "pg");
  const pool = new pg.Pool({ connectionString: url, max: 8 });
  pool.on("error", (e) => process.stderr.write(`[db] pool error: ${e.message}\n`));
  return {
    async query<T>(sql: string, params: unknown[] = []) {
      const res = await pool.query(sql, params);
      return res.rows as T[];
    },
    async close() {
      await pool.end();
    },
  };
}

export interface StoreOptions {
  /** "dev" (PGlite + fs) | "prod" (Postgres + S3) | "memory" (PGlite in memory + fs tmp). Default env BB_STORAGE or dev. */
  kind?: "dev" | "prod" | "memory";
  dataDir?: string;
}

/** Build the stores from env. Safe to call once per process. */
export async function createStores(opts: StoreOptions = {}): Promise<Stores> {
  const kind = opts.kind ?? (process.env.BB_STORAGE as StoreOptions["kind"]) ?? "dev";
  if (kind === "prod") {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL required for BB_STORAGE=prod");
    const db = await postgresDb(url);
    const brains = new SqlBrainStore(db, "postgres");
    await brains.migrate();
    const blobs = new S3BlobStore(process.env.S3_BUCKET ?? "brandbrain", {
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.AWS_REGION,
      accessKeyId: process.env.S3_ACCESS_KEY,
      secretAccessKey: process.env.S3_SECRET_KEY,
    });
    return { brains, blobs, kind: "prod", close: () => db.close() };
  }
  const root = opts.dataDir ?? dataDir();
  await mkdir(root, { recursive: true });
  // PG_SOCKET_URL: a dev worker talks to the web process's PGlite over the wire protocol (one owner per data dir).
  const socketUrl = process.env.PG_SOCKET_URL;
  const db =
    kind === "memory" ? await pgliteDb(undefined) : socketUrl ? await postgresDb(socketUrl) : await pgliteDb(join(root, "pg"));
  const brains = new SqlBrainStore(db, kind === "memory" ? "pglite-memory" : socketUrl ? "pglite-socket" : "pglite");
  await brains.migrate();
  const blobs = new FsBlobStore(join(root, "blobs"));
  return { brains, blobs, kind: "dev", close: () => db.close() };
}
