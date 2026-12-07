import { loadEngine } from "./engine";
import { getStores } from "./stores";

/** Dev convenience: publish the example brains when the store is empty (BB_SEED=0 disables). */
export async function seedBrains(): Promise<void> {
  if (process.env.BB_SEED === "0") return;
  const stores = await getStores();
  if ((await stores.brains.listBrains()).length) return;
  const engine = await loadEngine();
  const root = `${process.cwd()}/../../brains`;
  for (const slug of ["halla", "kulps", "brandbrain"]) {
    const dir = `${root}/${slug}`;
    try {
      const { brain } = engine.importFolder(dir);
      await engine.publish(brain, stores);
      process.stderr.write(`[seed] published ${slug}\n`);
    } catch (e) {
      process.stderr.write(`[seed] ${slug}: ${(e as Error).message}\n`);
    }
  }
}
