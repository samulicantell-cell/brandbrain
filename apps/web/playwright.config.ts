import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3111);
export default defineConfig({
  testDir: "./e2e",
  timeout: 180_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "off", screenshot: "only-on-failure" },
  webServer: {
    command: `pnpm dev`,
    url: `http://127.0.0.1:${PORT}/healthz`,
    reuseExistingServer: Boolean(process.env.E2E_REUSE),
    timeout: 180_000,
    env: { PORT: String(PORT), BB_STORAGE: "dev", BB_DATA_DIR: `${process.cwd()}/.data/e2e`, PG_SOCKET_PORT: String(PORT + 2000), LLM_PROVIDER: process.env.LLM_PROVIDER ?? "fixture", NODE_ENV: "development" },
  },
});
