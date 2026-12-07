import type { ReactNode } from "react";

type Tone = "accent" | "warn" | "block" | "muted" | "ok";
const tones: Record<Tone, string> = {
  accent: "text-[var(--accent)] bg-[#ECE9FF]",
  ok: "text-[#1F6F62] bg-[#DDF3EC]",
  warn: "text-[#7A4A00] bg-[#FBEFD6]",
  block: "text-[#8A1C1C] bg-[#FBE1E1]",
  muted: "text-[var(--muted)] bg-[#F1F1F2]",
};
export function Badge({ tone = "muted", children, className = "" }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${tones[tone]} ${className}`}>{children}</span>;
}
