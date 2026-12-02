import { redirect } from "next/navigation";
import { currentSession } from "@/lib/auth";
import { Studio } from "@/components/studio/Studio";

export const metadata = { title: "Studio · BrandBrain" };
export const dynamic = "force-dynamic";

export default async function StudioPage() {
  const session = await currentSession();
  if (!session) redirect("/login?next=/studio");
  return <Studio email={session.email} />;
}
