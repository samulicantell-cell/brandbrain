"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";

export function LoginForm({ next }: { next?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<{ sent?: boolean; link?: string; error?: string }>({});
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/auth/magic", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
      const body = (await res.json()) as { link?: string; error?: string };
      if (!res.ok) setState({ error: body.error ?? "Could not send the link" });
      else setState({ sent: true, link: body.link ? `${body.link}${next ? `&next=${encodeURIComponent(next)}` : ""}` : undefined });
    } finally {
      setBusy(false);
    }
  }
  if (state.sent) {
    return (
      <div className="flex flex-col gap-4" aria-live="polite">
        <p className="text-[15px]">Check your inbox. The link signs you in on this device.</p>
        {state.link && (
          <p className="text-[13px] text-[var(--muted)]">
            Development mode, no e-mail was sent:{" "}
            <a href={state.link} className="font-semibold text-[var(--accent)] underline" data-testid="magic-link">
              open the magic link
            </a>
          </p>
        )}
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3" data-hydrated={hydrated ? "true" : "false"} data-testid="login-form">
      <Label htmlFor="email">E-mail</Label>
      <Input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.fi" />
      {state.error && <p role="alert" className="text-[13px] text-[#8A1C1C]">{state.error}</p>}
      <Button type="submit" variant="primary" disabled={busy} className="self-start">
        {busy ? "Sending…" : "Send the link"}
      </Button>
    </form>
  );
}
