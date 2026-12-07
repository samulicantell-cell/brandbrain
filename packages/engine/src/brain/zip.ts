import { unzipSync, zipSync } from "fflate";

/** Deterministic zip: sorted paths, fixed mtime, no compression noise (level 6, same input → same bytes). */
export function zipFiles(files: Map<string, Uint8Array>): Uint8Array {
  const entries: Record<string, [Uint8Array, { level: 0 | 6; mtime: Date }]> = {};
  const mtime = new Date(Date.UTC(2026, 0, 1));
  for (const p of [...files.keys()].sort()) entries[p] = [files.get(p)!, { level: 6, mtime }];
  return zipSync(entries, { mtime });
}

export function unzipFiles(bytes: Uint8Array): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  const raw = unzipSync(bytes);
  for (const p of Object.keys(raw).sort()) if (!p.endsWith("/")) out.set(p, raw[p]!);
  return out;
}
