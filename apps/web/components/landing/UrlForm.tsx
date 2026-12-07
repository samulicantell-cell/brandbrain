"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

/** The URL field. On submit the ripple plays once (one signature effect) and the build view takes over. */
export function UrlForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/builds", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
      const body = (await res.json()) as { buildId?: string; brainId?: string; error?: string };
      if (!res.ok) throw new Error(body.error ?? "Could not start");
      router.push(body.buildId ? `/build/${body.buildId}` : `/b/${body.brainId}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className={`relative mx-auto flex w-full max-w-[640px] flex-col gap-3 rounded-3xl border-[1.5px] border-[#E6E6E8] bg-white p-5 shadow-[0_16px_40px_rgba(20,20,19,.06)] ${busy ? "ripple" : ""}`} aria-busy={busy} data-hydrated={hydrated ? "true" : "false"} data-testid="url-form">
      <label htmlFor="url" className="lbl">Your brand URL</label>
      <input id="url" name="url" inputMode="url" autoComplete="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="halla.fi" data-testid="url" className="h-12 rounded-xl border-[1.5px] border-[#E6E6E8] px-4 text-[17px] focus:border-[var(--accent)] focus:outline-none" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[13px] text-[var(--muted)]">Public pages only. Guidelines, logo and fonts can be added on the next screen.</span>
        <Button type="submit" variant="primary" disabled={busy} data-testid="build">{busy ? "Starting…" : "Build the brain"}</Button>
      </div>
      {error && <p role="alert" className="rounded-xl bg-[#FBE1E1] px-4 py-3 text-[13px] text-[#8A1C1C]">{error}</p>}
    </form>
  );
}
