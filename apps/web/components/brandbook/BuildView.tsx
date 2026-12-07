"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { Orb, WorkingCard } from "@/components/Working";
import { Badge } from "@/components/ui/badge";

type AgentState = { status: "waiting" | "working" | "done" | "failed" | "skipped"; line: string };
interface Progress {
  buildId: string;
  url: string;
  status: "queued" | "running" | "done" | "failed";
  agents: Record<"researcher" | "writer" | "designer" | "checker", AgentState>;
  teaser?: { logo: { url: string; kind: string } | null; colors: { background: string; text: string; accent: string; action: string } | null; fonts: { heading: string; body: string } | null; palette: string[]; elapsedMs: number };
  brainId?: string;
  error?: string;
  events: { stage: string; pages?: number }[];
}
const ORDER = ["researcher", "writer", "designer", "checker"] as const;

/** The moment after the URL is entered: four agents, one line each, the beam on the card being filled. */
export function BuildView({ buildId }: { buildId: string }) {
  const router = useRouter();
  const [p, setP] = useState<Progress | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      let body: Progress;
      try {
        const res = await fetch(`/api/builds/${buildId}`, { cache: "no-store" });
        if (res.status === 404) {
          setGone(true);
          return;
        }
        body = (await res.json()) as Progress;
      } catch {
        if (!stop) setTimeout(tick, 1500);
        return;
      }
      if (stop) return;
      setP(body);
      if (body.status === "done" && body.brainId) {
        setTimeout(() => router.push(`/b/${body.brainId}`), 900);
        return;
      }
      if (body.status !== "failed") setTimeout(tick, 1000);
    };
    tick();
    return () => {
      stop = true;
    };
  }, [buildId, router]);
  const host = p ? new URL(p.url).hostname.replace(/^www\./, "") : "";
  const pages = p?.events.filter((e) => e.stage === "crawl").length ?? 0;
  const working = p ? (ORDER.find((k) => p.agents[k].status === "working") ?? null) : null;
  return (
    <main id="main" className="min-h-screen p-3">
      <div className="frame mx-auto flex min-h-[calc(100vh-24px)] max-w-[1100px] flex-col gap-7 px-7 py-10 md:px-11">
        <div className="flex items-center justify-between">
          <span className="lbl">New brain</span>
          <Logo />
        </div>
        {gone ? (
          <p role="alert">This build does not exist. <Link href="/" className="underline">Start again</Link>.</p>
        ) : (
          <>
            <div className="flex justify-end">
              <div className="max-w-[560px] rounded-[22px_22px_6px_22px] bg-[var(--ink)] px-6 py-5 text-[18px] leading-[1.45] text-white">Make a brand brain and show me three samples <span className="ml-2 inline-flex rounded-full bg-[#2A2A2A] px-2.5 py-1 text-[13px] font-medium">{host || "…"}</span></div>
            </div>
            <section className="flex flex-col gap-3" aria-live="polite" aria-label="Progress">
              <h1 className="text-[22px] font-medium tracking-[-0.01em] text-[#3A3936]">{p?.status === "done" ? "Your brand book is ready" : p?.status === "failed" ? "The build stopped" : `Reading ${host || "your site"}`}</h1>
              <div className="flex flex-wrap gap-1.5">
                <span className="rounded-full bg-[#F1F1F2] px-2.5 py-1.5 text-[12.5px] font-medium text-[#3A3936]">{host}</span>
                <span className="rounded-full bg-[#F1F1F2] px-2.5 py-1.5 text-[12.5px] font-medium text-[#3A3936]">{pages} pages</span>
                {p?.teaser?.fonts && <span className="rounded-full bg-[#F1F1F2] px-2.5 py-1.5 text-[12.5px] font-medium text-[#3A3936]">{p.teaser.fonts.heading} · {p.teaser.fonts.body}</span>}
                {p?.teaser?.colors && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F1F2] px-2.5 py-1.5 text-[12.5px] font-medium text-[#3A3936]" data-testid="teaser-colors">
                    {(["accent", "action", "background", "text"] as const).map((role) => (
                      <span key={role} className="h-3.5 w-3.5 rounded-full border border-[#D9D9DB]" style={{ background: p.teaser!.colors![role] }} title={`${role} ${p.teaser!.colors![role]}`} />
                    ))}
                    {p.teaser.colors.accent}
                  </span>
                )}
              </div>
              {p?.error && <p role="alert" className="rounded-xl bg-[#FBE1E1] px-4 py-3 text-[13px] text-[#8A1C1C]">{p.error}</p>}
            </section>
            <section className="flex flex-col gap-3" aria-label="Four agents at work">
              <h2 className="text-[22px] font-medium tracking-[-0.01em] text-[#3A3936]">Four agents at work</h2>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" data-testid="agents">
                {ORDER.map((k) => {
                  const a = p?.agents[k] ?? { status: "waiting", line: "Waiting" };
                  return (
                    <WorkingCard key={k} active={working === k} radius={14}>
                      <div className="flex items-center gap-2.5 rounded-[14px] bg-[#F6F6F7] px-3 py-2.5" data-testid={`agent-${k}`} data-status={a.status}>
                        <span className={`inline-flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full ${a.status === "done" ? "bg-[#ECE9FF] text-[var(--accent)]" : a.status === "working" ? "bg-[#ECE9FF]" : "border-[1.5px] border-[#D9D9DB]"}`} aria-hidden="true">
                          {a.status === "working" ? <Orb /> : a.status === "done" ? "✓" : a.status === "failed" ? "×" : ""}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="text-[13px] font-semibold capitalize">{k}</span>
                          <span className="truncate text-[12px] text-[var(--muted)]">{a.line}</span>
                        </span>
                      </div>
                    </WorkingCard>
                  );
                })}
              </div>
            </section>
            {p?.status === "done" && p.brainId && (
              <p className="flex items-center gap-3 text-[14px]">
                <Badge tone="ok">done</Badge>
                <Link href={`/b/${p.brainId}`} className="font-semibold text-[var(--accent)] underline" data-testid="open-brandbook">Open the brand book</Link>
              </p>
            )}
            {p && p.status !== "done" && p.status !== "failed" && (
              <p className="flex items-center gap-2.5 text-[14px] text-[var(--muted)]"><Orb state="working" /> Agents are working · {pages} pages read</p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
