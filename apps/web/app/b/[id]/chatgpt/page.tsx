import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Logo } from "@/components/Logo";
import { brainById } from "@/lib/brandbook";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add to ChatGPT · BrandBrain" };

export default async function ChatGptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await brainById(id);
  if (!b) notFound();
  const name = b.brain.meta.display_name;
  const h = await headers();
  const origin = process.env.BB_PUBLIC_URL?.replace(/\/$/, "") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000"}`;
  const mcp = `${origin}/mcp/${id}`;
  return (
    <main id="main" className="min-h-screen p-3">
      <div className="frame mx-auto flex max-w-[760px] flex-col gap-7 px-7 py-10 md:px-11">
        <div className="flex items-center justify-between"><span className="lbl">Add to ChatGPT</span><Logo /></div>
        <h1 className="text-[28px] font-medium tracking-[-0.01em]">{name} in ChatGPT</h1>
        <p className="text-[15px] leading-relaxed text-[var(--muted)]">ChatGPT plan availability for custom MCP connectors varies, so two routes are given. Both read the same published brain; nothing is written back.</p>
        <section className="flex flex-col gap-3" aria-labelledby="route-a">
          <h2 id="route-a" className="text-[20px] font-medium">Route A · custom MCP connector</h2>
          <ol className="list-decimal pl-5 text-[14px] leading-relaxed">
            <li>Open ChatGPT → Settings → Connectors (or Apps) → Create.</li>
            <li>Name it <strong>{name} brand brain</strong> and paste the server URL: <code className="rounded bg-[#F6F6F7] px-1.5 py-0.5 text-[12px]">{mcp}</code></li>
            <li>Authentication: none. The server is read-only and rate-limited.</li>
            <li>Start a chat with the connector on and ask for the brand rules; ChatGPT calls <code className="text-[12px]">get_brand</code>, <code className="text-[12px]">get_voice</code> and <code className="text-[12px]">check_text</code>.</li>
          </ol>
        </section>
        <section className="flex flex-col gap-3" aria-labelledby="route-b">
          <h2 id="route-b" className="text-[20px] font-medium">Route B · Skill file as project instructions</h2>
          <ol className="list-decimal pl-5 text-[14px] leading-relaxed">
            <li><a href={`/api/brains/${id}/skill.zip`} className="font-semibold text-[var(--accent)] underline">Download the Skill zip</a> and unzip it.</li>
            <li>Create a ChatGPT Project named <strong>{name}</strong>.</li>
            <li>Paste the contents of <code className="text-[12px]">SKILL.md</code> into the project instructions and upload the <code className="text-[12px]">references/</code> files as project files.</li>
            <li>Ask it to follow the hard rules and to use only claims from <code className="text-[12px]">references/facts/claims.json</code>.</li>
          </ol>
        </section>
        <Link href={`/b/${id}`} className="text-[13px] font-semibold underline">← Back to the brand book</Link>
      </div>
    </main>
  );
}
