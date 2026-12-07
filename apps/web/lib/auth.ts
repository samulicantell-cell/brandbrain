import { cookies } from "next/headers";
import { getStores } from "./stores";
import { loadEngine } from "./engine";

export const SESSION_COOKIE = "bb_session";
const SESSION_DAYS = 30;

export interface Session {
  email: string;
  token: string;
}

/** Magic-link login (no passwords). Dev returns the link; prod sends it by email (phase 7). */
export async function createMagicLink(email: string): Promise<{ token: string; expires_at: string }> {
  const stores = await getStores();
  const { newId } = await loadEngine();
  const token = newId(40);
  const expires = new Date(Date.now() + 15 * 60_000).toISOString();
  await stores.brains.db.query("INSERT INTO magic_links (token, email, expires_at) VALUES ($1,$2,$3)", [token, email.toLowerCase(), expires]);
  await stores.brains.db.query("INSERT INTO accounts (email) VALUES ($1) ON CONFLICT (email) DO NOTHING", [email.toLowerCase()]);
  return { token, expires_at: expires };
}

export async function redeemMagicLink(token: string): Promise<Session | null> {
  const stores = await getStores();
  const rows = await stores.brains.db.query<{ email: string; expires_at: string; used: boolean }>("SELECT email, expires_at, used FROM magic_links WHERE token=$1", [token]);
  const row = rows[0];
  if (!row || row.used || new Date(row.expires_at).getTime() < Date.now()) return null;
  await stores.brains.db.query("UPDATE magic_links SET used=TRUE WHERE token=$1", [token]);
  const { newId } = await loadEngine();
  const session = newId(48);
  await stores.brains.db.query("INSERT INTO sessions (token, email, expires_at) VALUES ($1,$2,$3)", [session, row.email, new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString()]);
  return { email: row.email, token: session };
}

export async function sessionFromToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  const stores = await getStores();
  const rows = await stores.brains.db.query<{ email: string; expires_at: string }>("SELECT email, expires_at FROM sessions WHERE token=$1", [token]);
  const row = rows[0];
  if (!row || new Date(row.expires_at).getTime() < Date.now()) return null;
  return { email: row.email, token };
}

export async function currentSession(): Promise<Session | null> {
  const jar = await cookies();
  return sessionFromToken(jar.get(SESSION_COOKIE)?.value);
}

export function sessionCookie(token: string) {
  return { name: SESSION_COOKIE, value: token, httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: SESSION_DAYS * 86_400, secure: process.env.NODE_ENV === "production" };
}

/**
 * Origin for links we send: BB_PUBLIC_URL in production (never request headers, which a client controls);
 * outside production the request's host so local and e2e setups work.
 */
export function publicOrigin(req: Request): string {
  if (process.env.BB_PUBLIC_URL) return process.env.BB_PUBLIC_URL.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") throw new Error("BB_PUBLIC_URL must be set in production");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? new URL(req.url).host;
  return `http://${host}`;
}
