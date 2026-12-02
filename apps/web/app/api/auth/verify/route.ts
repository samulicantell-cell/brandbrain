import { cookies } from "next/headers";
import { redeemMagicLink, sessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  const proto = req.headers.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const origin = `${proto}://${host}`;
  const token = url.searchParams.get("token") ?? "";
  const session = await redeemMagicLink(token);
  if (!session) return Response.redirect(`${origin}/login?error=expired`, 302);
  const jar = await cookies();
  jar.set(sessionCookie(session.token));
  const next = url.searchParams.get("next") ?? "/studio";
  return Response.redirect(`${origin}${next.startsWith("/") ? next : "/studio"}`, 302);
}
