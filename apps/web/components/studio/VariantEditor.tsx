"use client";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input, Label, Textarea } from "@/components/ui/field";
import type { Run, StoredVariant, TemplateSummary } from "./types";

const CROPS = ["top", "center", "bottom"] as const;

/** Limited edits: text within slot limits, image swap and crop, variant switch. No free dragging. */
export function VariantEditor({ run, variant, template, onUpdated }: { run: Run; variant: StoredVariant; template: TemplateSummary; onUpdated: (v: StoredVariant) => void }) {
  const [slots, setSlots] = useState<Record<string, unknown>>(variant.slots);
  const [layout, setLayout] = useState(variant.variant);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decision, setDecision] = useState<{ kind?: "approve" | "edit" | "discard"; reason: string; logged?: string }>({ reason: "" });
  const textSlots = template.slots.filter((s) => s.type === "text" || s.type === "number" || s.type === "date");
  const imageSlots = template.slots.filter((s) => s.type === "image");
  const dirty = JSON.stringify(slots) !== JSON.stringify(variant.slots) || layout !== variant.variant;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/studio/runs/${run.id}/variants/${variant.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ slots, variant: layout }) });
      const body = (await res.json()) as StoredVariant & { error?: string };
      if (!res.ok) throw new Error(body.error ?? "edit failed");
      setSlots(body.slots);
      onUpdated(body);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function logDecision() {
    if (!decision.kind) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/studio/runs/${run.id}/decision`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ variant: variant.id, decision: decision.kind, reason: decision.reason }) });
      const body = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) throw new Error(body.error ?? "could not log");
      setDecision({ ...decision, logged: body.id });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const report = variant.report;
  const exportHref = `/api/studio/runs/${run.id}/variants/${variant.id}/export`;
  return (
    <div className="flex flex-col gap-5 rounded-3xl border-[1.5px] border-[#E6E6E8] p-5" data-testid="editor">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-medium">Variant {variant.id.slice(1)} · edit and check</h2>
        <fieldset className="m-0 flex gap-1 rounded-full border-0 bg-[#F3F3F4] p-[3px]" aria-label="Layout variant">
          {template.variants.map((v) => (
            <Chip key={v} selected={layout === v} onClick={() => setLayout(v)} data-testid={`layout-${v}`}>{v}</Chip>
          ))}
        </fieldset>
      </div>

      <section aria-labelledby="report-title" className="flex flex-col gap-1" data-testid="report">
        <div className="flex items-center justify-between">
          <h3 id="report-title" className="text-[13px] font-semibold">Checker</h3>
          {report.blocks ? <Badge tone="block">{report.blocks} block</Badge> : report.warns ? <Badge tone="warn">{report.warns} warn</Badge> : <Badge tone="ok">pass</Badge>}
        </div>
        <ul className="divide-y divide-[#EFEFF0] text-[12px]">
          {report.findings.length === 0 && <li className="py-2 text-[var(--muted)]">Tokens only · contrast · safe zone · fonts · locale · claims: all pass.</li>}
          {report.findings.map((f) => (
            <li key={`${f.id}-${f.location}-${f.message}`} className="flex gap-2 py-2" data-severity={f.severity}>
              <span className={`font-bold ${f.severity === "block" ? "text-[#8A1C1C]" : f.severity === "warn" ? "text-[#7A4A00]" : "text-[var(--accent)]"}`}>
                <span className="sr-only">{f.severity} </span>
                <span aria-hidden="true">{f.severity === "block" ? "×" : f.severity === "warn" ? "!" : "✓"}</span>
              </span>
              <span><span className="font-semibold">{f.id}</span> · {f.location}: {f.message}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-3">
        {textSlots.map((s) => {
          const v = typeof slots[s.id] === "string" ? (slots[s.id] as string) : "";
          const Comp = (s.max_chars ?? 0) > 80 ? Textarea : Input;
          return (
            <div key={s.id} className="flex flex-col gap-1">
              <Label htmlFor={`slot-${s.id}`} hint={s.max_chars ? `${[...v].length} / ${s.max_chars}${s.max_lines ? ` · ≤ ${s.max_lines} lines` : ""}` : undefined}>
                {s.id.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())}{s.required ? "" : " (optional)"}
              </Label>
              <Comp id={`slot-${s.id}`} value={v} maxLength={s.max_chars} onChange={(e) => setSlots({ ...slots, [s.id]: e.target.value })} data-testid={`slot-${s.id}`} />
            </div>
          );
        })}
        {imageSlots.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="font-semibold">{s.id}</span>
            <fieldset className="m-0 flex gap-1 rounded-full border-0 bg-[#F3F3F4] p-[3px]" aria-label="Image">
              <Chip selected={!slots[s.id]} onClick={() => setSlots({ ...slots, [s.id]: "" })}>none</Chip>
              {["placeholder", "placeholder-2", "placeholder-3"].map((p) => (
                <Chip key={p} selected={slots[s.id] === p} onClick={() => setSlots({ ...slots, [s.id]: p, [`${s.id}_alt`]: slots[`${s.id}_alt`] ?? "Illustration" })}>{p.replace("placeholder", "image").replace("-", " ")}</Chip>
              ))}
            </fieldset>
            {slots[s.id] ? (
              <>
                <fieldset className="m-0 flex gap-1 rounded-full border-0 bg-[#F3F3F4] p-[3px]" aria-label="Crop">
                  {CROPS.map((c) => (
                    <Chip key={c} selected={(slots[`${s.id}_crop`] ?? "center") === c} onClick={() => setSlots({ ...slots, [`${s.id}_crop`]: c })}>{c}</Chip>
                  ))}
                </fieldset>
                <Input aria-label="Alt text" value={String(slots[`${s.id}_alt`] ?? "")} maxLength={120} onChange={(e) => setSlots({ ...slots, [`${s.id}_alt`]: e.target.value })} className="max-w-[260px]" placeholder="Alt text" />
              </>
            ) : null}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" disabled={!dirty || busy} onClick={save} data-testid="save">{busy ? "Checking…" : "Apply and re-check"}</Button>
        {report.blocks ? (
          <Button disabled aria-disabled="true" title="Fix the blocks first" data-testid="export">Export {template.export.toUpperCase()}</Button>
        ) : (
          <a href={exportHref} download className="inline-flex h-9 items-center rounded-full border border-[#D9D9DB] bg-white px-4 text-[13px] font-semibold hover:border-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]" data-testid="export">
            Export {template.export.toUpperCase()}
          </a>
        )}
      </div>

      <section aria-labelledby="decision-title" className="flex flex-col gap-2 border-t border-[#EFEFF0] pt-4">
        <h3 id="decision-title" className="text-[13px] font-semibold">Decision</h3>
        <fieldset className="m-0 flex gap-1 self-start rounded-full border-0 bg-[#F3F3F4] p-[3px]" aria-label="Decision">
          {(["approve", "edit", "discard"] as const).map((k) => (
            <Chip key={k} selected={decision.kind === k} onClick={() => setDecision({ ...decision, kind: k })} data-testid={`decision-${k}`}>{k}</Chip>
          ))}
        </fieldset>
        <Label htmlFor="reason">Reason{decision.kind === "approve" ? " (optional)" : ""}</Label>
        <Input id="reason" value={decision.reason} onChange={(e) => setDecision({ ...decision, reason: e.target.value })} placeholder="What should the brain learn from this?" data-testid="reason" />
        <div className="flex items-center gap-3">
          <Button disabled={!decision.kind || busy || Boolean(decision.logged)} onClick={logDecision} data-testid="log-decision">Log decision</Button>
          {decision.logged && <span className="text-[12px] text-[var(--muted)]" data-testid="decision-logged">Logged · learning candidate written</span>}
        </div>
      </section>
      {error && <p role="alert" className="rounded-xl bg-[#FBE1E1] px-4 py-3 text-[13px] text-[#8A1C1C]">{error}</p>}
    </div>
  );
}
