import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3111);
// one fresh store per run; global-setup removes the older ones
process.env.BB_E2E_RUN ||= String(Date.now());
const DATA_DIR = `${process.cwd()}/.data/e2e/${process.env.BB_E2E_RUN}`;
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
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
    env: { PORT: String(PORT), BB_STORAGE: "dev", BB_DATA_DIR: DATA_DIR, PG_SOCKET_PORT: String(PORT + 2000), LLM_PROVIDER: process.env.LLM_PROVIDER ?? "fixture", NODE_ENV: "development", BB_ALLOW_LOCALHOST: "1", BB_DNS_STUB: process.env.BB_DNS_STUB ?? "__auto__" },
  },
});
