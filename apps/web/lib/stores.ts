import type { Stores } from "engine";
import { loadEngine } from "./engine";

declare global {
  // eslint-disable-next-line no-var
  var __bbStores: Promise<Stores> | undefined;
}

/** One store instance per process (survives Next.js HMR). */
export function getStores(): Promise<Stores> {
  if (!globalThis.__bbStores) globalThis.__bbStores = loadEngine().then((e) => e.createStores());
  return globalThis.__bbStores;
}
