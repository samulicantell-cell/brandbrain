import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  // The engine runs as plain Node (TypeScript source via Node's type stripping); it is never bundled.
  serverExternalPackages: ["engine", "mcp", "@electric-sql/pglite", "@electric-sql/pglite-socket", "pg", "playwright", "sharp"],
};
export default config;
