"use client";
import { useState } from "react";

/** One-click correction. Asks for e-mail (magic link) only when the user actually corrects. */
export function Correct({ brainId, field, label, current }: { brainId: string; field: string; label: string; current?: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(current ?? "");
  const [state, setState] = useState<{ busy?: boolean; done?: string; error?: string; login?: boolean }>({});
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ busy: true });
    const res = await fetch(`/api/brains/${brainId}/correct`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ field, value }) });
    const body = (await res.json()) as { error?: string; version?: number; verified?: boolean };
    if (res.status === 401) setState({ login: true });
    else if (!res.ok) setState({ error: body.error ?? "failed" });
    else {
      setState({ done: `Saved as v${body.version}${body.verified ? " · verified" : ""}` });
      setTimeout(() => window.location.reload(), 600);
    }
  }
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="rounded-full border border-[#D9D9DB] bg-white px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--ink)]" data-testid={`correct-${field}`}>Correct</button>;
  return (
    <form onSubmit={submit} className="mt-2 flex flex-wrap items-center gap-2" aria-label={`Correct ${label}`}>
      <label htmlFor={`c-${field}`} className="sr-only">{label}</label>
      <input id={`c-${field}`} value={value} onChange={(e) => setValue(e.target.value)} className="h-8 min-w-[180px] rounded-lg border-[1.5px] border-[#E6E6E8] px-2 text-[13px] focus:border-[var(--accent)] focus:outline-none" data-testid={`correct-input-${field}`} />
      <button type="submit" disabled={state.busy} className="rounded-full bg-[var(--accent)] px-3 py-1 text-[12px] font-semibold text-white disabled:bg-[#ECE9FF] disabled:text-[var(--accent)]" data-testid={`correct-save-${field}`}>Save</button>
      <button type="button" onClick={() => setOpen(false)} className="text-[12px] text-[var(--muted)]">Cancel</button>
      {state.login && (
        <span className="text-[12px]">
          Sign in to save: <a className="font-semibold text-[var(--accent)] underline" href={`/login?next=${encodeURIComponent(`/b/${brainId}`)}`} data-testid="correct-login">get a magic link</a>
        </span>
      )}
      {state.error && <span role="alert" className="text-[12px] text-[#8A1C1C]">{state.error}</span>}
      {state.done && <span className="text-[12px] text-[var(--muted)]" data-testid="correct-done">{state.done}</span>}
    </form>
  );
}
