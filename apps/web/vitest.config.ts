import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@": resolve(import.meta.dirname) } },
  test: { include: ["test/**/*.test.ts"], testTimeout: 60_000 },
});
