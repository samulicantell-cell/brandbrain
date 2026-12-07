import { currentSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await currentSession();
  return s ? Response.json({ email: s.email }) : Response.json({ error: "unauthenticated" }, { status: 401 });
}
