import { expect, it } from "vitest";
import { MCP_TOOLS } from "../src/index.ts";
it("declares the six read-only tools", () => {
  expect(MCP_TOOLS).toHaveLength(6);
});
