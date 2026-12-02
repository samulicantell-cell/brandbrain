import { BuildView } from "@/components/brandbook/BuildView";

export const metadata = { title: "Building your brain · BrandBrain" };
export const dynamic = "force-dynamic";

export default async function BuildPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BuildView buildId={id} />;
}
