import { createMagicLink } from "@/lib/auth";
import { sendMagicLink } from "@/lib/email";
import { RATE, clientIp, rateLimit } from "@/lib/limits";

export const dynamic = "force-dynamic";

/** POST { email } → magic link. In production the link is e-mailed (phase 7); outside production it is returned. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string };
  const email = (body.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: "valid e-mail required" }, { status: 400 });
  const ip = clientIp(req);
  if (!(await rateLimit(`magic:ip:${ip}`, RATE.magicPerIpPerHour, 3_600_000)).ok || !(await rateLimit(`magic:email:${email}`, RATE.magicPerEmailPerHour, 3_600_000)).ok) {
    return Response.json({ error: "Too many sign-in links requested; try again later." }, { status: 429, headers: { "retry-after": "900" } });
  }
  const { token, expires_at } = await createMagicLink(email);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? new URL(req.url).host;
  const proto = req.headers.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const link = `${proto}://${host}/api/auth/verify?token=${token}`;
  const mail = await sendMagicLink(email, link);
  const dev = process.env.NODE_ENV !== "production" || process.env.BB_MAGIC_LINK_DEBUG === "1";
  if (!mail.sent && !dev) return Response.json({ error: "Could not send the e-mail right now." }, { status: 502 });
  return Response.json({ ok: true, expires_at, sent: mail.sent, ...(dev ? { link } : {}) });
}
