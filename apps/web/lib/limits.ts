import { getStores } from "./stores";

export const FREE_LIMITS = { brains: Number(process.env.BB_FREE_BRAINS ?? "1"), samples: Number(process.env.BB_FREE_SAMPLES ?? "3"), studio: Number(process.env.BB_FREE_STUDIO ?? "10") };

/** Fixed-window counter in the rate_limits table. Returns false when the limit is exceeded. */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<{ ok: boolean; count: number }> {
  const stores = await getStores();
  const rows = await stores.brains.db.query<{ count: number; window_start: string }>("SELECT count, window_start FROM rate_limits WHERE key=$1", [key]);
  const now = Date.now();
  const row = rows[0];
  if (!row || now - new Date(row.window_start).getTime() > windowMs) {
    await stores.brains.db.query("INSERT INTO rate_limits (key, count, window_start) VALUES ($1, 1, now()) ON CONFLICT (key) DO UPDATE SET count=1, window_start=now()", [key]);
    return { ok: true, count: 1 };
  }
  const count = Number(row.count) + 1;
  await stores.brains.db.query("UPDATE rate_limits SET count=$2 WHERE key=$1", [key, count]);
  return { ok: count <= limit, count };
}

export const RATE = {
  buildsPerIpPerHour: Number(process.env.BB_RATE_BUILDS_IP ?? "20"),
  buildsPerEmailPerDay: Number(process.env.BB_RATE_BUILDS_EMAIL ?? "5"),
  magicPerIpPerHour: Number(process.env.BB_RATE_MAGIC_IP ?? "20"),
  magicPerEmailPerHour: Number(process.env.BB_RATE_MAGIC_EMAIL ?? "5"),
  apiPerIpPerMinute: Number(process.env.BB_RATE_API_IP ?? "120"),
};

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "local";
}

/** Model spend today (EUR) from telemetry, compared with LLM_DAILY_BUDGET_EUR. */
export async function budgetStatus(): Promise<{ budget: number; spent: number; paused: boolean }> {
  const budget = Number(process.env.LLM_DAILY_BUDGET_EUR ?? "0");
  if (!budget) return { budget: 0, spent: 0, paused: false };
  const stores = await getStores();
  const rows = await stores.brains.db.query<{ spent: number }>("SELECT COALESCE(SUM(cost_eur),0) AS spent FROM telemetry WHERE ts >= date_trunc('day', now())");
  const spent = Number(rows[0]?.spent ?? 0);
  return { budget, spent, paused: spent >= budget };
}

export async function account(email: string): Promise<{ brains_used: number; samples_used: number; studio_used: number }> {
  const stores = await getStores();
  await stores.brains.db.query("INSERT INTO accounts (email) VALUES ($1) ON CONFLICT (email) DO NOTHING", [email]);
  const rows = await stores.brains.db.query<{ brains_used: number; samples_used: number; studio_used: number }>("SELECT brains_used, samples_used, studio_used FROM accounts WHERE email=$1", [email]);
  return rows[0] ?? { brains_used: 0, samples_used: 0, studio_used: 0 };
}
