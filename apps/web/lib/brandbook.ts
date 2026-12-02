import type { Brain, BrainRow, BuildProgress } from "engine";
import { loadEngine } from "./engine";
import { getStores } from "./stores";

export const SAME_DOMAIN_DAYS = 7;

export async function brainById(id: string): Promise<{ row: BrainRow; brain: Brain } | null> {
  const stores = await getStores();
  const row = await stores.brains.getBrain(id);
  if (row?.status !== "published") return null;
  const engine = await loadEngine();
  const brain = await engine.loadPublished(id, stores, row.current_version);
  return { row, brain };
}

/** Same domain → same result for 7 days. */
export async function recentBrainForDomain(domain: string): Promise<BrainRow | null> {
  const stores = await getStores();
  const rows = await stores.brains.db.query<BrainRow>("SELECT * FROM brains WHERE domain=$1 AND status='published' AND created_at > now() - interval '7 days' ORDER BY created_at DESC LIMIT 1", [domain]);
  return rows[0] ?? null;
}

export async function latestBuildForBrain(brainId: string): Promise<BuildProgress | null> {
  const stores = await getStores();
  const row = await stores.brains.getBrain(brainId);
  const buildId = (row?.meta as { build_id?: string } | undefined)?.build_id;
  if (!buildId) return null;
  const engine = await loadEngine();
  return engine.readProgress(stores, buildId);
}

export function normalizeUrl(input: string): string {
  let s = input.trim();
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  const u = new URL(s);
  u.hash = "";
  return u.href;
}
