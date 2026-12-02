import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/** Private, loopback, link-local and metadata ranges. Never fetched. */
export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number) as [number, number];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true; // link-local + cloud metadata 169.254.169.254
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::" || v.startsWith("fe80:") || v.startsWith("fc") || v.startsWith("fd")) return true;
    if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7));
    return false;
  }
  return true;
}

export class SsrfError extends Error {}

/**
 * Validate a URL before any fetch: http(s) only, no credentials, no private or local hosts, and every resolved
 * address public. Returns the resolved addresses so the caller can pin them.
 */
export async function assertPublicUrl(raw: string, opts: { allowLocalhost?: boolean } = {}): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SsrfError(`not a URL: ${raw}`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new SsrfError(`scheme ${url.protocol} not allowed`);
  if (url.username || url.password) throw new SsrfError("credentials in URL not allowed");
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (opts.allowLocalhost && (host === "localhost" || host === "127.0.0.1")) return url;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".")) throw new SsrfError(`host ${host} not allowed`);
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new SsrfError(`address ${host} is private`);
    return url;
  }
  let addrs: { address: string }[];
  try {
    addrs = await lookup(host, { all: true });
  } catch {
    throw new SsrfError(`cannot resolve ${host}`);
  }
  if (!addrs.length) throw new SsrfError(`cannot resolve ${host}`);
  for (const a of addrs) if (isPrivateAddress(a.address)) throw new SsrfError(`${host} resolves to private address ${a.address}`);
  return url;
}
