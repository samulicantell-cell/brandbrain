import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

export interface PixelDiff {
  width: number;
  height: number;
  differentPixels: number;
  sizeMismatch: boolean;
}

/** Pixel-exact comparison of two PNG buffers (threshold 0 → any channel change counts). */
export function pixelDiff(a: Buffer, b: Buffer, threshold = 0): PixelDiff {
  const pa = PNG.sync.read(a);
  const pb = PNG.sync.read(b);
  if (pa.width !== pb.width || pa.height !== pb.height) return { width: pa.width, height: pa.height, differentPixels: Number.POSITIVE_INFINITY, sizeMismatch: true };
  const n = pixelmatch(pa.data, pb.data, undefined, pa.width, pa.height, { threshold });
  return { width: pa.width, height: pa.height, differentPixels: n, sizeMismatch: false };
}

export function pngSize(buf: Buffer): { width: number; height: number } {
  const p = PNG.sync.read(buf);
  return { width: p.width, height: p.height };
}
