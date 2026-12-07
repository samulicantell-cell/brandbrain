import { Badge } from "@/components/ui/badge";

export function Confidence({ level }: { level?: string }) {
  const tone = level === "confirmed" || level === "high" ? "accent" : level === "medium" ? "warn" : "muted";
  return <Badge tone={tone}>{level ?? "unknown"}</Badge>;
}
