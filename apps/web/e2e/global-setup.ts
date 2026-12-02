import { readdirSync, rmSync } from "node:fs";

/** Every e2e run gets its own dev store (see playwright.config.ts); older runs are removed here. */
export default function globalSetup() {
  const root = `${process.cwd()}/.data/e2e`;
  const keep = process.env.BB_E2E_RUN;
  let dirs: string[] = [];
  try {
    dirs = readdirSync(root);
  } catch {
    return;
  }
  for (const d of dirs) if (d !== keep) rmSync(`${root}/${d}`, { recursive: true, force: true });
}
