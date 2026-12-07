import { newId } from "../ids.ts";
import { SCHEMA_SQL } from "./schema.sql.ts";
import type { BrainRow, BrainStore, BrainVersionRow, Db, JobRow, TelemetryRow } from "./types.ts";

/** BrainStore over any Db (PGlite in dev, node-postgres in prod). Same SQL for both. */
export class SqlBrainStore implements BrainStore {
  db: Db;
  private kind: string;
  constructor(db: Db, kind: string) {
    this.db = db;
    this.kind = kind;
  }

  async migrate(): Promise<void> {
    for (const stmt of SCHEMA_SQL.split(";\n").map((s) => s.trim()).filter(Boolean)) {
      await this.db.query(stmt);
    }
  }

  async createBrain(input: {
    slug: string;
    display_name: string;
    domain?: string | null;
    owner_email?: string | null;
    meta?: Record<string, unknown>;
  }): Promise<BrainRow> {
    const id = newId();
    const rows = await this.db.query<BrainRow>(
      `INSERT INTO brains (id, slug, display_name, domain, owner_email, meta)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb) RETURNING *`,
      [id, input.slug, input.display_name, input.domain ?? null, input.owner_email ?? null, JSON.stringify(input.meta ?? {})],
    );
    return normalizeBrain(rows[0]!);
  }

  async getBrain(id: string) {
    const rows = await this.db.query<BrainRow>("SELECT * FROM brains WHERE id=$1", [id]);
    return rows[0] ? normalizeBrain(rows[0]) : null;
  }
  async getBrainBySlug(slug: string) {
    const rows = await this.db.query<BrainRow>("SELECT * FROM brains WHERE slug=$1", [slug]);
    return rows[0] ? normalizeBrain(rows[0]) : null;
  }
  async listBrains() {
    const rows = await this.db.query<BrainRow>("SELECT * FROM brains WHERE status <> 'deleted' ORDER BY created_at");
    return rows.map(normalizeBrain);
  }
  async updateBrain(id: string, patch: Partial<BrainRow>): Promise<BrainRow> {
    const sets: string[] = [];
    const params: unknown[] = [];
    for (const [k, v] of Object.entries(patch)) {
      params.push(k === "meta" ? JSON.stringify(v) : v);
      sets.push(`${k}=$${params.length}${k === "meta" ? "::jsonb" : ""}`);
    }
    params.push(id);
    const rows = await this.db.query<BrainRow>(
      `UPDATE brains SET ${sets.join(", ")}, updated_at=now() WHERE id=$${params.length} RETURNING *`,
      params,
    );
    if (!rows[0]) throw new Error(`brain ${id} not found`);
    return normalizeBrain(rows[0]);
  }
  async deleteBrain(id: string) {
    await this.db.query("DELETE FROM brains WHERE id=$1", [id]);
  }

  async addVersion(input: { brain_id: string; version: number; blob_key: string; core_hash: string }) {
    const rows = await this.db.query<BrainVersionRow>(
      `INSERT INTO brain_versions (id, brain_id, version, blob_key, core_hash) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [newId(), input.brain_id, input.version, input.blob_key, input.core_hash],
    );
    return rows[0]!;
  }
  async listVersions(brain_id: string) {
    return this.db.query<BrainVersionRow>("SELECT * FROM brain_versions WHERE brain_id=$1 ORDER BY version", [brain_id]);
  }
  async getVersion(brain_id: string, version: number) {
    const rows = await this.db.query<BrainVersionRow>(
      "SELECT * FROM brain_versions WHERE brain_id=$1 AND version=$2",
      [brain_id, version],
    );
    return rows[0] ?? null;
  }

  async logTelemetry(row: TelemetryRow) {
    await this.db.query(
      `INSERT INTO telemetry (id, provider, model, tier, purpose, brain_id, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_eur, duration_ms, ok, error)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        newId(),
        row.provider,
        row.model,
        row.tier,
        row.purpose,
        row.brain_id,
        row.input_tokens,
        row.output_tokens,
        row.cache_read_tokens,
        row.cache_write_tokens,
        row.cost_eur,
        row.duration_ms,
        row.ok,
        row.error,
      ],
    );
  }
  async telemetry(filter: { purpose?: string; brain_id?: string; since?: string } = {}) {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.purpose) {
      params.push(filter.purpose);
      where.push(`purpose=$${params.length}`);
    }
    if (filter.brain_id) {
      params.push(filter.brain_id);
      where.push(`brain_id=$${params.length}`);
    }
    if (filter.since) {
      params.push(filter.since);
      where.push(`ts >= $${params.length}::timestamptz`);
    }
    return this.db.query<TelemetryRow>(
      `SELECT * FROM telemetry ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY ts`,
      params,
    );
  }

  async enqueue(kind: string, payload: Record<string, unknown>) {
    const rows = await this.db.query<JobRow>(
      "INSERT INTO jobs (id, kind, payload) VALUES ($1,$2,$3::jsonb) RETURNING *",
      [newId(), kind, JSON.stringify(payload)],
    );
    return rows[0]!;
  }
  async claimJob(kinds?: string[]) {
    const rows = await this.db.query<JobRow>(
      `UPDATE jobs SET status='running', attempts=attempts+1, updated_at=now()
       WHERE id = (SELECT id FROM jobs WHERE status='queued' ${kinds?.length ? "AND kind = ANY($1::text[])" : ""} ORDER BY created_at LIMIT 1)
       RETURNING *`,
      kinds?.length ? [kinds] : [],
    );
    return rows[0] ?? null;
  }
  async finishJob(id: string, result: Record<string, unknown> | null, error: string | null = null) {
    await this.db.query(
      "UPDATE jobs SET status=$2, result=$3::jsonb, error=$4, updated_at=now() WHERE id=$1",
      [id, error ? "failed" : "done", result ? JSON.stringify(result) : null, error],
    );
  }
  async getJob(id: string) {
    const rows = await this.db.query<JobRow>("SELECT * FROM jobs WHERE id=$1", [id]);
    return rows[0] ?? null;
  }
  async health() {
    const rows = await this.db.query<{ one: number }>("SELECT 1 AS one");
    return { ok: rows[0]?.one === 1, kind: this.kind };
  }
}

function normalizeBrain(row: BrainRow): BrainRow {
  const meta = typeof row.meta === "string" ? JSON.parse(row.meta) : (row.meta ?? {});
  return { ...row, meta, created_at: String(row.created_at), updated_at: String(row.updated_at) };
}
