/** Storage abstraction. Metadata lives in BrainStore (SQL), bytes in BlobStore (fs or S3). */

export type BrainStatus = "draft" | "published" | "deleted";

export interface BrainRow {
  id: string;
  slug: string;
  display_name: string;
  domain: string | null;
  owner_email: string | null;
  verified: boolean;
  status: BrainStatus;
  current_version: number;
  meta: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface BrainVersionRow {
  id: string;
  brain_id: string;
  version: number;
  blob_key: string;
  core_hash: string;
  created_at: string;
}

export interface TelemetryRow {
  id?: string;
  ts?: string;
  provider: string;
  model: string;
  tier: string;
  purpose: string;
  brain_id: string | null;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  cost_eur: number;
  duration_ms: number;
  ok: boolean;
  error: string | null;
}

export type JobStatus = "queued" | "running" | "done" | "failed";
export interface JobRow {
  id: string;
  kind: string;
  payload: Record<string, unknown>;
  status: JobStatus;
  attempts: number;
  result: Record<string, unknown> | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

/** Minimal SQL executor shared by PGlite and node-postgres. */
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  close(): Promise<void>;
  /** Underlying driver instance (PGlite or pg.Pool) for integrations such as the dev wire-protocol server. */
  raw?: unknown;
}

export interface BrainStore {
  db: Db;
  createBrain(input: {
    slug: string;
    display_name: string;
    domain?: string | null;
    owner_email?: string | null;
    meta?: Record<string, unknown>;
  }): Promise<BrainRow>;
  getBrain(id: string): Promise<BrainRow | null>;
  getBrainBySlug(slug: string): Promise<BrainRow | null>;
  listBrains(): Promise<BrainRow[]>;
  updateBrain(id: string, patch: Partial<Pick<BrainRow, "display_name" | "domain" | "owner_email" | "verified" | "status" | "current_version" | "meta">>): Promise<BrainRow>;
  deleteBrain(id: string): Promise<void>;
  addVersion(input: { brain_id: string; version: number; blob_key: string; core_hash: string }): Promise<BrainVersionRow>;
  listVersions(brain_id: string): Promise<BrainVersionRow[]>;
  getVersion(brain_id: string, version: number): Promise<BrainVersionRow | null>;
  logTelemetry(row: TelemetryRow): Promise<void>;
  telemetry(filter?: { purpose?: string; brain_id?: string; since?: string }): Promise<TelemetryRow[]>;
  enqueue(kind: string, payload: Record<string, unknown>): Promise<JobRow>;
  claimJob(kinds?: string[]): Promise<JobRow | null>;
  finishJob(id: string, result: Record<string, unknown> | null, error?: string | null): Promise<void>;
  getJob(id: string): Promise<JobRow | null>;
  health(): Promise<{ ok: boolean; kind: string }>;
}

export interface BlobStore {
  kind: string;
  put(key: string, data: Uint8Array | string, contentType?: string): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  exists(key: string): Promise<boolean>;
  delete(key: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
}

export interface Stores {
  brains: BrainStore;
  blobs: BlobStore;
  kind: "dev" | "prod";
  close(): Promise<void>;
}
