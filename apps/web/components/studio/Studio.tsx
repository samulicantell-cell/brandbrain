"use client";
import { useEffect, useMemo, useState } from "react";
import { Logo } from "@/components/Logo";
import { Orb, WorkingCard } from "@/components/Working";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Label, Textarea } from "@/components/ui/field";
import type { BrainSummary, Run, StoredVariant, TemplateSummary } from "./types";
import { VariantEditor } from "./VariantEditor";

const LANGS = [["fi", "Suomi"], ["sv", "Svenska"], ["en", "English"]] as const;
const CHANNELS = ["Instagram", "LinkedIn", "Web", "Newsletter"];

export function Studio({ email }: { email: string }) {
  const [brains, setBrains] = useState<BrainSummary[]>([]);
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [brainId, setBrainId] = useState<string>("");
  const [templateId, setTemplateId] = useState<string>("");
  const [formatId, setFormatId] = useState<string>("");
  const [lang, setLang] = useState<"fi" | "sv" | "en">("fi");
  const [channel, setChannel] = useState<string>("Instagram");
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useState<false | "generating" | "importing">(false);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [selected, setSelected] = useState<string>("v1");
  const [previewKey, setPreviewKey] = useState(0);

  useEffect(() => {
    fetch("/api/brains").then((r) => r.json()).then(setBrains);
    fetch("/api/templates").then((r) => r.json()).then(setTemplates);
  }, []);
  const template = useMemo(() => templates.find((t) => t.id === templateId), [templates, templateId]);
  useEffect(() => {
    if (template && !template.formats.some((f) => f.id === formatId)) setFormatId(template.formats[0]!.id);
  }, [template, formatId]);
  const variant: StoredVariant | undefined = run?.variants.find((v) => v.id === selected);
  const canGenerate = Boolean(brainId && templateId && formatId && brief.trim()) && !busy;

  async function generate() {
    setBusy("generating");
    setError(null);
    setRun(null);
    try {
      const res = await fetch("/api/studio/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ brainId, template: templateId, formatId, lang, brief, channel }) });
      const body = (await res.json()) as Run & { error?: string };
      if (!res.ok) throw new Error(body.error ?? "generation failed");
      setRun(body);
      setSelected("v1");
      setPreviewKey((k) => k + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function importZip(file: File) {
    setBusy("importing");
    setError(null);
    try {
      const res = await fetch("/api/brains/import", { method: "POST", headers: { "content-type": "application/zip" }, body: file });
      const body = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) throw new Error(body.error ?? "import failed");
      const list = (await (await fetch("/api/brains")).json()) as BrainSummary[];
      setBrains(list);
      if (body.id) setBrainId(body.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function onVariantUpdated(v: StoredVariant) {
    if (!run) return;
    setRun({ ...run, variants: run.variants.map((x) => (x.id === v.id ? v : x)) });
    setPreviewKey((k) => k + 1);
  }

  return (
    <main id="main" className="min-h-screen p-3">
      <div className="frame flex min-h-[calc(100vh-24px)] flex-wrap">
        <section className="flex min-w-0 flex-[1_1_440px] flex-col gap-7 px-9 py-10 lg:px-11" aria-labelledby="studio-title">
          <div className="flex items-center justify-between">
            <span className="lbl">Studio · {email}</span>
            <Logo />
          </div>
          <h1 id="studio-title" className="text-[22px] font-medium tracking-[-0.01em] text-[#3A3936]">Brief → three variants → checked export</h1>

          <fieldset className="flex flex-col gap-2">
            <legend className="lbl mb-2">1 · Brain</legend>
            <div className="flex flex-wrap gap-1 rounded-full bg-[#F3F3F4] p-[3px] self-start">
              {brains.map((b) => (
                <Chip key={b.id} selected={brainId === b.id} onClick={() => setBrainId(b.id)} data-testid={`brain-${b.slug}`}>
                  {b.display_name} <span className="text-[11px] text-[var(--muted)]">v{b.version}</span>
                </Chip>
              ))}
            </div>
            <label className="text-[12px] text-[var(--muted)]">
              or import a brain folder as a zip:{" "}
              <input type="file" accept=".zip,application/zip" className="text-[12px]" onChange={(e) => e.target.files?.[0] && importZip(e.target.files[0])} />
            </label>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="lbl mb-2">2 · Template and format</legend>
            <div className="flex flex-wrap gap-1 rounded-full bg-[#F3F3F4] p-[3px] self-start">
              {templates.map((t) => (
                <Chip key={t.id} selected={templateId === t.id} onClick={() => setTemplateId(t.id)} data-testid={`template-${t.id}`}>{t.name}</Chip>
              ))}
            </div>
            {template && (
              <fieldset className="m-0 flex flex-wrap gap-1 self-start rounded-full border-0 bg-[#F3F3F4] p-[3px]" aria-label="Format">
                {template.formats.map((f) => (
                  <Chip key={f.id} selected={formatId === f.id} onClick={() => setFormatId(f.id)} data-testid={`format-${f.id}`}>
                    {f.id} <span className="text-[11px] text-[var(--muted)]">{f.width}×{f.height}{f.unit === "mm" ? " mm" : ""}</span>
                  </Chip>
                ))}
              </fieldset>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-3">
            <legend className="lbl mb-2">3 · Brief</legend>
            <div className="flex flex-wrap gap-3">
              <fieldset className="m-0 flex gap-1 rounded-full border-0 bg-[#F3F3F4] p-[3px]" aria-label="Language">
                {LANGS.map(([code, name]) => (
                  <Chip key={code} selected={lang === code} onClick={() => setLang(code)} data-testid={`lang-${code}`}>{name}</Chip>
                ))}
              </fieldset>
              <fieldset className="m-0 flex gap-1 rounded-full border-0 bg-[#F3F3F4] p-[3px]" aria-label="Channel">
                {CHANNELS.map((c) => (
                  <Chip key={c} selected={channel === c} onClick={() => setChannel(c)}>{c}</Chip>
                ))}
              </fieldset>
            </div>
            <Label htmlFor="brief" hint={`${brief.length} / 4000`}>Text, URL or a one-line brief</Label>
            <Textarea id="brief" data-testid="brief" value={brief} maxLength={4000} onChange={(e) => setBrief(e.target.value)} placeholder="Winter collection is woven. Say what is in it and where it comes from." />
            <div className="flex items-center gap-3">
              <Button variant="primary" disabled={!canGenerate} onClick={generate} data-testid="generate">
                {busy === "generating" ? "Generating…" : "Generate three variants"}
              </Button>
              {busy && (
                <span className="inline-flex items-center gap-2 text-[13px] text-[var(--muted)]" aria-live="polite">
                  <Orb state={busy === "generating" ? "composing" : "working"} /> {busy === "generating" ? "Writer, Designer and Checker are working" : "Importing the brain"}
                </span>
              )}
            </div>
            {error && <p role="alert" className="rounded-xl bg-[#FBE1E1] px-4 py-3 text-[13px] text-[#8A1C1C]">{error}</p>}
          </fieldset>

          {run && variant && (
            <VariantEditor key={`${run.id}-${variant.id}`} run={run} variant={variant} template={template!} onUpdated={onVariantUpdated} />
          )}
        </section>

        <section className="dots flex min-w-0 flex-[999_1_560px] flex-col gap-6 px-9 py-10 lg:px-11" aria-label="Canvas">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="lbl">Canvas · {run ? `${run.brainSlug} v${run.brainVersion} · ${run.template} ${run.formatId}` : "nothing generated yet"}</span>
            {run?.writer === "stub" && <Badge tone="warn">stub writer · no model key</Badge>}
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-6" data-testid="variants">
            {(run?.variants ?? (busy === "generating" ? [1, 2, 3].map((_n) => null as unknown as StoredVariant) : [])).map((v, i) => {
              const id = v?.id ?? `v${i + 1}`;
              const isSelected = v && selected === id;
              return (
                <div key={id} className="flex flex-col gap-2.5">
                  <WorkingCard active={!v} radius={20}>
                    <button
                      type="button"
                      aria-pressed={Boolean(isSelected)}
                      aria-label={`Variant ${i + 1}`}
                      disabled={!v}
                      onClick={() => v && setSelected(id)}
                      data-testid={`variant-${id}`}
                      className={`block w-full overflow-hidden rounded-[20px] border-[1.5px] bg-white ${isSelected ? "border-[var(--accent)]" : "border-[#E6E6E8]"} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]`}
                      style={{ aspectRatio: template ? `${template.formats.find((f) => f.id === formatId)?.width ?? 3} / ${template.formats.find((f) => f.id === formatId)?.height ?? 4}` : "3 / 4" }}
                    >
                      {v ? (
                        // biome-ignore lint/performance/noImgElement: generated PNG preview, no optimisation needed
                        <img src={`/api/studio/runs/${run!.id}/variants/${id}?k=${previewKey}`} alt={`Variant ${i + 1}, layout ${v.variant}`} className="h-full w-full object-contain" />
                      ) : (
                        <span className="flex h-full items-center justify-center text-[12px] text-[var(--muted)]">Rendering…</span>
                      )}
                    </button>
                  </WorkingCard>
                  <div className="flex items-center justify-between text-[14px] font-medium">
                    <span>Variant {i + 1}{v ? ` · ${v.variant}` : ""}</span>
                    {v ? (
                      v.report.blocks ? <Badge tone="block">{v.report.blocks} block{v.report.blocks > 1 ? "s" : ""}</Badge> : v.report.warns ? <Badge tone="warn">{v.report.warns} warn</Badge> : <Badge tone="ok">pass</Badge>
                    ) : (
                      <Badge tone="accent">working</Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
