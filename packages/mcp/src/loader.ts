import { type Stores, loadPublished } from "engine";
import type { LoadedBrain } from "./server.ts";

/** Load the current published version of a brain from the stores (cached per version in memory). */
export function storeBrainLoader(stores: Stores) {
  const cache = new Map<string, Promise<LoadedBrain>>();
  return async (id: string): Promise<LoadedBrain | null> => {
    const row = await stores.brains.getBrain(id);
    if (row?.status !== "published") return null;
    const key = `${id}@${row.current_version}`;
    if (!cache.has(key)) {
      if (cache.size > 500) cache.clear();
      cache.set(key, loadPublished(id, stores, row.current_version).then((brain) => ({ brain, version: row.current_version, verified: row.verified })));
    }
    return cache.get(key)!;
  };
}
