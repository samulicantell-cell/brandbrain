import { createHash } from "node:crypto";
import type { Stores } from "../store/types.ts";
import { attachGenerated } from "./skill.ts";
import { brainFromFiles, validateBrain } from "./load.ts";
import type { Brain } from "./types.ts";
import { unzipFiles, zipFiles } from "./zip.ts";

const te = new TextEncoder();

/** sha256 over the core (brand.md + tokens.json), the thing that must survive a round trip byte-identical. */
export function coreHash(brain: Brain): string {
  const h = createHash("sha256");
  h.update(brain.files.get("brand.md") ?? te.encode(brain.brandMd));
  h.update(brain.files.get("tokens.json") ?? te.encode(JSON.stringify(brain.tokens)));
  return h.digest("hex");
}

/** Save a draft: metadata row + files under blobs brains/<id>/draft/. */
export async function saveDraft(brain: Brain, stores: Stores): Promise<string> {
  const v = validateBrain(brain);
  if (!v.ok) throw new Error(`brain invalid:\n${v.errors.join("\n")}`);
  let row = await stores.brains.getBrainBySlug(brain.slug);
  if (!row) {
    row = await stores.brains.createBrain({
      slug: brain.slug,
      display_name: brain.meta.display_name,
      domain: brain.meta.domain ?? null,
      meta: { fictional: brain.meta.fictional ?? false, languages: brain.meta.languages },
    });
  }
  await stores.blobs.delete(`brains/${row.id}/draft`);
  for (const [p, b] of brain.files) await stores.blobs.put(`brains/${row.id}/draft/${p}`, b);
  return row.id;
}

/**
 * Publish: immutable version zip in object storage + row in brain_versions. Bumps meta.version and status.
 * MCP and Studio read only published versions. Rollback = re-publish an older version.
 */
export async function publish(brain: Brain, stores: Stores): Promise<{ id: string; version: number; blobKey: string }> {
  const id = await saveDraft(brain, stores);
  const row = (await stores.brains.getBrain(id))!;
  const version = row.current_version + 1;
  brain.meta = { ...brain.meta, version, status: "published" };
  brain.files.set("meta.json", te.encode(`${JSON.stringify(brain.meta, null, 2)}\n`));
  attachGenerated(brain);
  const changelog = `${new TextDecoder().decode(brain.files.get("CHANGELOG.md") ?? new Uint8Array())}`;
  const line = `## v${version} — ${new Date().toISOString().slice(0, 10)}\n- Published.\n\n`;
  brain.files.set("CHANGELOG.md", te.encode(changelog.startsWith("# ") ? changelog.replace(/\n/, `\n\n${line}`) : `# Changelog\n\n${line}${changelog}`));
  const zip = zipFiles(brain.files);
  const blobKey = `brains/${id}/v${version}.zip`;
  await stores.blobs.put(blobKey, zip, "application/zip");
  await stores.brains.addVersion({ brain_id: id, version, blob_key: blobKey, core_hash: coreHash(brain) });
  await stores.brains.updateBrain(id, {
    status: "published",
    current_version: version,
    display_name: brain.meta.display_name,
    meta: { ...row.meta, verified: brain.meta.verified ?? false, languages: brain.meta.languages },
  });
  return { id, version, blobKey };
}

/** Export a published version as a zip (default: current version). */
export async function exportZip(brainId: string, stores: Stores, version?: number): Promise<Uint8Array> {
  const row = await stores.brains.getBrain(brainId);
  if (!row) throw new Error(`brain ${brainId} not found`);
  const v = version ?? row.current_version;
  const ver = await stores.brains.getVersion(brainId, v);
  if (!ver) throw new Error(`version ${v} not found`);
  const bytes = await stores.blobs.get(ver.blob_key);
  if (!bytes) throw new Error(`blob ${ver.blob_key} missing`);
  return bytes;
}

/** Load the published brain (current or given version) from storage. */
export async function loadPublished(brainId: string, stores: Stores, version?: number): Promise<Brain> {
  return brainFromFiles(unzipFiles(await exportZip(brainId, stores, version)));
}

/** Import a brain zip into a store as a new published version (used by the round trip and Studio import). */
export async function importZip(bytes: Uint8Array, stores: Stores): Promise<{ id: string; version: number }> {
  const files = unzipFiles(bytes);
  const brain = brainFromFiles(files);
  // A zip from another store carries its old version/status; the new store assigns its own.
  brain.meta = { ...brain.meta, status: "draft" };
  const r = await publish(brain, stores);
  return { id: r.id, version: r.version };
}

/** Rollback: re-publish an older version as the newest one. */
export async function rollback(brainId: string, version: number, stores: Stores) {
  const brain = await loadPublished(brainId, stores, version);
  return publish(brain, stores);
}
