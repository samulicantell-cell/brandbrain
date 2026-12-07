import { cookies } from "next/headers";
import { publicOrigin, redeemMagicLink, sessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = publicOrigin(req);
  const token = url.searchParams.get("token") ?? "";
  const session = await redeemMagicLink(token);
  if (!session) return Response.redirect(`${origin}/login?error=expired`, 302);
  const jar = await cookies();
  jar.set(sessionCookie(session.token));
  const next = url.searchParams.get("next") ?? "/studio";
  return Response.redirect(`${origin}${next.startsWith("/") ? next : "/studio"}`, 302);
}
