import { loadEngine } from "./engine";
import { getStores } from "./stores";

declare global {
  // eslint-disable-next-line no-var
  var __bbJobLoop: Promise<void> | undefined;
}

/**
 * Enqueue a job. Without a separate worker (dev, e2e, single-container deploys) the web process runs the queue
 * itself: set BB_INLINE_JOBS=0 when a worker is running.
 */
export async function enqueue(kind: string, payload: Record<string, unknown>) {
  const stores = await getStores();
  const job = await stores.brains.enqueue(kind, payload);
  if (process.env.BB_INLINE_JOBS !== "0") kick();
  return job;
}

function kick() {
  if (globalThis.__bbJobLoop) return;
  globalThis.__bbJobLoop = (async () => {
    const stores = await getStores();
    const engine = await loadEngine();
    try {
      while (await engine.runJob(stores)) {
        /* drain the queue */
      }
    } catch (e) {
      process.stderr.write(`[jobs] ${(e as Error).message}\n`);
    } finally {
      globalThis.__bbJobLoop = undefined;
    }
  })();
}
