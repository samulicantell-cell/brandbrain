import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";

export const SCHEMA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../schemas");
export type SchemaName = "tokens" | "claims" | "names" | "meta" | "template";

const ajv = new Ajv2020({ allErrors: true, strict: false });
const loaded: Partial<Record<SchemaName, ValidateFunction>> = {};
for (const name of ["meta", "tokens", "claims", "names", "template"] as SchemaName[]) {
  ajv.addSchema(JSON.parse(readFileSync(join(SCHEMA_DIR, `${name}.schema.json`), "utf8")), `${name}.schema.json`);
}

export function validator(name: SchemaName): ValidateFunction {
  if (!loaded[name]) loaded[name] = ajv.getSchema(`${name}.schema.json`)!;
  return loaded[name]!;
}

export interface SchemaResult {
  ok: boolean;
  errors: string[];
}

/** Validate data against one of the brain schemas. Runs on every write. */
export function validateSchema(name: SchemaName, data: unknown): SchemaResult {
  const v = validator(name);
  const ok = v(data) as boolean;
  return { ok, errors: ok ? [] : (v.errors ?? []).map((e) => `${name}${e.instancePath || "/"} ${e.message ?? ""}`.trim()) };
}
