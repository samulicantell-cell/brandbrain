#!/usr/bin/env node
// Import a brain zip into a fresh store and write the resulting published folder: roundtrip-import.ts <zip> <dataDir> <outDir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createStores, importZip, loadPublished } from "../packages/engine/src/index.ts";

const [zip, dataDir, outDir] = process.argv.slice(2);
if (!zip || !dataDir || !outDir) throw new Error("usage: roundtrip-import.ts <zip> <dataDir> <outDir>");
const stores = await createStores({ kind: "dev", dataDir });
const { id, version } = await importZip(new Uint8Array(readFileSync(zip)), stores);
const brain = await loadPublished(id, stores, version);
for (const [p, b] of brain.files) {
  mkdirSync(dirname(join(outDir, p)), { recursive: true });
  writeFileSync(join(outDir, p), b);
}
await stores.close();
console.log(`imported ${brain.slug} v${version}`);
