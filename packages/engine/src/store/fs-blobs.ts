import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import type { BlobStore } from "./types.ts";

/** Local filesystem BlobStore (dev). Keys are slash paths under root. */
export class FsBlobStore implements BlobStore {
  kind = "fs";
  private root: string;
  constructor(root: string) {
    this.root = root;
  }
  private path(key: string) {
    if (key.includes("..")) throw new Error("invalid key");
    return join(this.root, key);
  }
  /** Atomic: write to a temp file, then rename, so a concurrent reader never sees a partial file. */
  async put(key: string, data: Uint8Array | string) {
    const p = this.path(key);
    await mkdir(dirname(p), { recursive: true });
    const tmp = `${p}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
    await writeFile(tmp, data);
    await rename(tmp, p);
  }
  async get(key: string) {
    try {
      return new Uint8Array(await readFile(this.path(key)));
    } catch {
      return null;
    }
  }
  async exists(key: string) {
    try {
      await stat(this.path(key));
      return true;
    } catch {
      return false;
    }
  }
  async delete(key: string) {
    await rm(this.path(key), { force: true, recursive: true });
  }
  async list(prefix: string) {
    const dir = this.path(prefix);
    const out: string[] = [];
    const walk = async (d: string) => {
      let entries: import("node:fs").Dirent[];
      try {
        entries = await readdir(d, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        const p = join(d, e.name);
        if (e.isDirectory()) await walk(p);
        else out.push(relative(this.root, p).split("\\").join("/"));
      }
    };
    await walk(dir);
    return out.sort();
  }
}
