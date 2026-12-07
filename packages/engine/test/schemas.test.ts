import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type SchemaName, validateSchema } from "../src/brain/schemas.ts";

const dir = join(import.meta.dirname, "fixtures/schemas");
const fixtures = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();

describe("brain schemas", () => {
  it("has at least 20 fixtures", () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(20);
  });
  for (const f of fixtures) {
    const [schema, verdict] = f.split(".") as [SchemaName, "valid" | "invalid"];
    it(`${f} is ${verdict}`, () => {
      const r = validateSchema(schema, JSON.parse(readFileSync(join(dir, f), "utf8")));
      if (verdict === "valid") expect(r.errors).toEqual([]);
      else expect(r.ok).toBe(false);
    });
  }
});
