"use client";
import { useState } from "react";

export function DeletionForm({ brainId }: { brainId: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<{ done?: boolean; error?: string; login?: boolean }>({});
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/deletion", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ brainId, email }) });
    const body = (await res.json()) as { error?: string };
    setState(res.ok ? { done: true } : { error: body.error ?? "failed", login: res.status === 401 });
  }
  if (state.done) return <p className="text-[13px]" data-testid="deletion-done">Deletion requested. The brain, its versions, cache and share links are removed within 24 hours.</p>;
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <label htmlFor="del-email" className="text-[13px]">Owner e-mail</label>
      <input id="del-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-9 rounded-lg border-[1.5px] border-[#E6E6E8] px-2 text-[13px] focus:border-[var(--accent)] focus:outline-none" data-testid="deletion-email" />
      <button type="submit" className="rounded-full border border-[#D9D9DB] bg-white px-3 py-1.5 text-[12px] font-semibold hover:border-[var(--ink)]" data-testid="deletion-submit">Request deletion</button>
      {state.error && <span role="alert" className="text-[12px] text-[#8A1C1C]">{state.error}</span>}
      {state.login && <a href={`/login?next=${encodeURIComponent(`/b/${brainId}`)}`} className="text-[12px] font-semibold text-[var(--accent)] underline" data-testid="deletion-login">Sign in</a>}
    </form>
  );
}
