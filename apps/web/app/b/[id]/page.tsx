import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Logo } from "@/components/Logo";
import { Confidence } from "@/components/brandbook/Confidence";
import { Correct } from "@/components/brandbook/Correct";
import { DeletionForm } from "@/components/brandbook/DeletionForm";
import { Badge } from "@/components/ui/badge";
import { brainById, latestBuildForBrain } from "@/lib/brandbook";
import { loadEngine } from "@/lib/engine";
import { fontFaceCss } from "@/lib/fonts";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const b = await brainById(id);
  return { title: b ? `${b.brain.meta.display_name} · brand book` : "Brand book", robots: { index: false } };
}

export default async function BrandBookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await brainById(id);
  if (!b) notFound();
  const { brain, row } = b;
  const engine = await loadEngine();
  const roles = engine.colorRoles(brain.tokens);
  const fonts = engine.fontFamilies(brain.tokens);
  const palette = engine.allColors(brain.tokens);
  const build = await latestBuildForBrain(id);
  const meta = brain.meta;
  const conf = meta.confidence ?? {};
  const low = (field: string) => conf[field] === "low";
  const contrast = (fg: string, bg: string) => engine.contrast(fg, bg).toFixed(1);
  const faces = fontFaceCss(fonts.all);
  const hardRules = engine.hardRules(brain.brandMd);
  const oneLine = brain.brandMd.split("\n").find((l, i) => i > 0 && l.trim() && !l.startsWith("#"))?.trim() ?? "";
  const logoBytes = meta.logo?.primary ? brain.files.get(meta.logo.primary) : undefined;
  const logoSrc = logoBytes ? `data:${meta.logo!.primary!.endsWith(".svg") ? "image/svg+xml" : "image/png"};base64,${Buffer.from(logoBytes).toString("base64")}` : null;
  const voiceLangs = (["fi", "sv", "en"] as const).filter((l) => brain.voice[l]);
  const voiceBlocks = voiceLangs.map((l) => ({ lang: l, sections: parseVoice(brain.voice[l]!) }));
  const offers = brain.files.get("facts/offers.md") ? new TextDecoder().decode(brain.files.get("facts/offers.md")) : "";
  const openPoints = [...(meta.open_points ?? []), ...Object.entries(conf).filter(([, v]) => v === "low").map(([k]) => `${k}: low confidence — not shown until confirmed.`)];
  const h = await headers();
  const origin = process.env.BB_PUBLIC_URL?.replace(/\/$/, "") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000"}`;
  const mcpUrl = `${origin}/mcp/${id}`;
  const titleColor = roles.accent && roles.background && engine.contrast(roles.accent, roles.background) >= 4.5 ? roles.accent : roles.text;
  const samples = build?.samples ?? [];
  return (
    <main id="main" className="min-h-screen p-3">
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: font-face rules for the brand's own fonts */}
      <style dangerouslySetInnerHTML={{ __html: faces.css }} />
      <div className="frame mx-auto flex max-w-[1180px] flex-col gap-10 px-6 pb-14 pt-6 md:px-12">
        <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Main">
          <Logo />
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            {row.verified ? <Badge tone="ok">verified</Badge> : <Badge tone="warn">unverified</Badge>}
            <span className="text-[var(--muted)]">v{row.current_version}</span>
            <Link href="/studio" className="rounded-full border border-[#D9D9DB] bg-white px-3 py-1.5 font-semibold">Open in Studio</Link>
          </div>
        </nav>

        {/* The customer's brand is the hero: this block uses only the brain's tokens. */}
        <section className="rounded-[28px] p-8 md:p-12" style={{ background: roles.background, color: roles.text, fontFamily: fonts.body.join(", ") }} aria-labelledby="brand-title" data-testid="hero">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex max-w-[720px] flex-col gap-4">
              {logoSrc ? (
                // biome-ignore lint/performance/noImgElement: data URI from the brain's own assets
                <img src={logoSrc} alt={`${meta.display_name} logo`} style={{ height: 40, width: "auto" }} fetchPriority="high" />
              ) : null}
              <h1 id="brand-title" className="text-[40px] leading-[1.05] md:text-[56px]" style={{ fontFamily: fonts.heading.join(", "), color: titleColor }}>{meta.display_name}</h1>
              <p className="text-[18px] leading-relaxed" data-testid="one-line">{oneLine}</p>
              <div className="flex items-center gap-2"><Confidence level={conf.rules ?? conf.voice} /><Correct brainId={id} field="one_line" label="one-line brand" current={oneLine} /></div>
            </div>
            <div className="flex flex-col gap-2 text-[13px]" style={{ fontFamily: fonts.body.join(", ") }}>
              <span>{meta.domain ?? ""}</span>
              <span>{meta.languages.join(" · ")}</span>
              {faces.missing.length > 0 && <span>Substitute shown for: {faces.missing.join(", ")} (licence or file missing)</span>}
            </div>
          </div>
        </section>

        <Section title="Colours" level={conf.colors} testId="colors">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(["background", "text", "accent", "action"] as const).map((role) => {
              const hex = roles[role] ?? "#000000";
              const on = role === "background" ? roles.text : role === "text" ? roles.background : engine.bestOn(hex, palette);
              return (
                <div key={role} className="flex flex-col gap-2 rounded-2xl border border-[#EEEEF0] p-3">
                  <div className="flex h-20 items-end justify-between rounded-xl px-3 py-2 text-[12px] font-semibold" style={{ background: hex, color: on ?? "#000" }}>
                    <span>{role}</span><span>{contrast(on ?? "#000", hex)}:1</span>
                  </div>
                  <div className="flex items-center justify-between"><span className="font-mono text-[12px]">{hex}</span><Correct brainId={id} field={`color.${role}`} label={`${role} colour`} current={hex} /></div>
                </div>
              );
            })}
          </div>
          <p className="text-[12px] text-[var(--muted)]">Palette: {palette.join(" · ")}</p>
        </Section>

        <Section title="Typography" level={conf.typography} testId="typography">
          <div className="grid gap-3 md:grid-cols-2">
            {(["heading", "body"] as const).map((role) => (
              <div key={role} className="flex flex-col gap-2 rounded-2xl border border-[#EEEEF0] p-4">
                <span className="lbl">{role}</span>
                <p className="text-[32px] leading-tight" style={{ fontFamily: fonts[role].join(", ") }}>{meta.display_name} · Aa Ää Öö Åå ”89 €”</p>
                <div className="flex items-center justify-between"><span className="text-[13px]">{fonts[role][0]}{faces.missing.includes(fonts[role][0]!) ? " (substitute shown)" : ""}</span><Correct brainId={id} field={`font.${role}`} label={`${role} font`} current={fonts[role][0]} /></div>
              </div>
            ))}
          </div>
          <p className="text-[12px] text-[var(--muted)]">Scale: {Object.entries(((brain.tokens as { typography?: { scale?: { $value?: Record<string, string> } } }).typography?.scale?.$value ?? {})).map(([k, v]) => `${k} ${v}`).join(" · ")}</p>
        </Section>

        {!low("logo") && (
          <Section title="Logo" level={conf.logo} testId="logo">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex h-28 min-w-[200px] items-center justify-center rounded-2xl border border-[#EEEEF0] px-6" style={{ background: roles.background }}>
                {logoSrc ? (
                  // biome-ignore lint/performance/noImgElement: data URI
                  <img src={logoSrc} alt={`${meta.display_name} logo on the brand ground`} style={{ height: 36, width: "auto" }} />
                ) : <span style={{ fontFamily: fonts.heading.join(", "), color: roles.text, fontSize: 28 }}>{meta.display_name}</span>}
              </div>
              <ul className="text-[14px] leading-relaxed text-[#3A3936]">
                <li>Clear space: {meta.logo?.clear_space ?? "1x mark height"}</li>
                <li>Minimum size: {meta.logo?.min_size_px ?? 24} px</li>
                <li>Versions: {meta.logo?.on_dark ? "light and dark grounds" : "one file; dark-ground version missing"}</li>
              </ul>
            </div>
          </Section>
        )}

        {!low("voice") && voiceBlocks.length > 0 && (
          <Section title="Voice" level={conf.voice} testId="voice">
            <div className="grid gap-3 md:grid-cols-3">
              {voiceBlocks.map((v) => (
                <div key={v.lang} className="flex flex-col gap-3 rounded-2xl border border-[#EEEEF0] p-4">
                  <span className="lbl">{v.lang}</span>
                  {v.sections.map((s) => (
                    <div key={s.channel} className="flex flex-col gap-1 text-[14px]">
                      <span className="font-semibold">{s.channel}</span>
                      {s.say.length > 0 && <span><span className="lbl text-[var(--accent)]">We say</span> {s.say.map((x) => `“${x}”`).join(" · ")}</span>}
                      {s.never.length > 0 && <span className="text-[var(--muted)]"><span className="lbl text-[#7A4A00]">Never</span> {s.never.map((x) => `“${x}”`).join(" · ")}</span>}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <Correct brainId={id} field="voice.say" label="add a we-say example" />
          </Section>
        )}

        {!low("offers") && offers && (
          <Section title="Offers" level={conf.offers} testId="offers">
            <ul className="list-disc pl-5 text-[14px] leading-relaxed">{offers.split("\n").filter((l) => l.startsWith("- ")).map((l) => <li key={l}>{l.slice(2).replace(/\*\*/g, "")}</li>)}</ul>
          </Section>
        )}

        <Section title="Claims with sources" level={conf.claims} testId="claims">
          {brain.claims.length === 0 ? (
            <p className="text-[14px] text-[var(--muted)]">No sourced claims yet. Numbers and superlatives stay blocked until a claim has a source URL.</p>
          ) : (
            <ul className="divide-y divide-[#EFEFF0] text-[14px]">
              {brain.claims.map((c) => (
                <li key={`${c.claim}-${c.source_url}`} className="flex flex-col gap-1 py-2">
                  <span className="font-medium">{c.claim}</span>
                  <span className="text-[12px] text-[var(--muted)]">“{c.quote}” — <a href={c.source_url} rel="nofollow noreferrer" className="underline">{c.source_url}</a> · {c.retrieved_at}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {meta.distinctive_assets && meta.distinctive_assets.length > 0 && (
          <Section title="Two distinctive assets" level={conf.assets ?? "medium"} testId="assets">
            <div className="grid gap-3 md:grid-cols-2">{meta.distinctive_assets.map((a) => <div key={a.name} className="rounded-2xl border border-[#EEEEF0] p-4"><span className="font-semibold">{a.name}</span><p className="text-[14px] text-[#3A3936]">{a.description}</p></div>)}</div>
          </Section>
        )}
        {meta.imagery && (
          <Section title="Imagery" level={conf.imagery ?? "medium"} testId="imagery"><p className="text-[14px]">{meta.imagery}</p></Section>
        )}

        <Section title="Hard rules" level={conf.rules} testId="rules">
          <ol className="list-decimal pl-5 text-[14px] leading-relaxed">{hardRules.map((r) => <li key={r}>{r.replace(/`/g, "")}</li>)}</ol>
        </Section>

        <Section title="Proof: three samples, with and without the brain" level={samples.length ? "high" : undefined} testId="samples">
          {samples.length === 0 ? (
            <p className="text-[14px] text-[var(--muted)]">Samples appear here after a build.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {samples.map((s, i) => (
                <figure key={s.template} className="flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-2">
                    {/* biome-ignore lint/performance/noImgElement: rendered sample */}
                    <img src={`/api/builds/${build!.buildId}/sample/${i + 1}?kind=brain`} alt={`${s.template} with the brain`} loading="lazy" width={540} height={s.formatId === "4:5" ? 675 : 540} className="w-full rounded-xl border border-[#EEEEF0]" />
                    {/* biome-ignore lint/performance/noImgElement: rendered sample */}
                    <img src={`/api/builds/${build!.buildId}/sample/${i + 1}?kind=plain`} alt={`${s.template} without the brain`} loading="lazy" width={540} height={s.formatId === "4:5" ? 675 : 540} className="w-full rounded-xl border border-[#EEEEF0] opacity-80" />
                  </div>
                  <figcaption className="flex items-center justify-between text-[13px]">
                    <span>{s.template} {s.formatId} · with / without</span>
                    {s.withBrain.blocks ? <Badge tone="block">{s.withBrain.blocks} block</Badge> : <Badge tone="ok">checked</Badge>}
                  </figcaption>
                  <a href={`/api/brains/${id}/samples/${i + 1}/download`} className="text-[12px] font-semibold underline" data-testid={`sample-download-${i + 1}`}>Download{row.verified ? "" : " (needs verification)"}</a>
                </figure>
              ))}
            </div>
          )}
        </Section>

        <Section title="Take it with you" testId="take">
          <div className="grid gap-3 md:grid-cols-3">
            <Card title="Add to Claude" body="Custom connector, no sign-in. Paste this MCP URL into Claude → Settings → Connectors." code={mcpUrl} />
            <Card title="Add to ChatGPT" body="Instructions page with the Skill and the custom-MCP steps." href={`/b/${id}/chatgpt`} linkText="Open instructions" testId="chatgpt-link" />
            <Card title="Skill zip" body="SKILL.md + references + assets, the Agent Skills format." href={`/api/brains/${id}/skill.zip`} linkText="Download skill.zip" testId="skill-zip" />
            <Card title="brand.md" body="The core on one page." href={`/api/brains/${id}/brand.md`} linkText="Download" testId="brand-md" />
            <Card title="tokens.json" body="DTCG design tokens." href={`/api/brains/${id}/tokens.json`} linkText="Download" testId="tokens-json" />
            <Card title="Share link" body={`Public, read-only.${row.verified ? "" : " Carries the unverified badge."}`} code={`${origin}/b/${id}`} />
          </div>
        </Section>

        <Section title="Open points" level={undefined} testId="open-points">
          {openPoints.length === 0 ? <p className="text-[14px] text-[var(--muted)]">None.</p> : (
            <ul className="flex flex-col gap-2 text-[14px]">
              {openPoints.map((p) => (
                <li key={p} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F6F3FF] px-4 py-2"><span>{p}</span>{meta.open_points?.includes(p) && <Correct brainId={id} field="open_point.resolve" label="resolve open point" current={p} />}</li>
              ))}
            </ul>
          )}
        </Section>

        <footer className="flex flex-col gap-3 border-t border-[#EFEFF0] pt-6 text-[13px] text-[var(--muted)]">
          <span>Public data only · same domain returns the same result for 7 days · owner can request deletion.</span>
          <DeletionForm brainId={id} />
        </footer>
      </div>
    </main>
  );
}

function Section({ title, level, children, testId }: { title: string; level?: string; children: React.ReactNode; testId: string }) {
  return (
    <section className="flex flex-col gap-4" aria-labelledby={`s-${testId}`} data-testid={`section-${testId}`}>
      <div className="flex items-center gap-3">
        <h2 id={`s-${testId}`} className="text-[22px] font-medium tracking-[-0.01em]">{title}</h2>
        {level && <Confidence level={level} />}
      </div>
      {children}
    </section>
  );
}

function Card({ title, body, code, href, linkText, testId }: { title: string; body: string; code?: string; href?: string; linkText?: string; testId?: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-[#EEEEF0] p-4">
      <span className="font-semibold">{title}</span>
      <p className="text-[13px] text-[#3A3936]">{body}</p>
      {code && <code className="break-all rounded-lg bg-[#F6F6F7] px-2 py-1 text-[12px]">{code}</code>}
      {href && <a href={href} className="self-start rounded-full border border-[#D9D9DB] bg-white px-3 py-1.5 text-[12px] font-semibold hover:border-[var(--ink)]" data-testid={testId}>{linkText}</a>}
    </div>
  );
}

function parseVoice(md: string): { channel: string; say: string[]; never: string[] }[] {
  const out: { channel: string; say: string[]; never: string[] }[] = [];
  for (const block of md.split(/^##\s+/m).slice(1)) {
    const [head, ...rest] = block.split("\n");
    const say: string[] = [];
    const never: string[] = [];
    for (const line of rest) {
      const quotes = [...line.matchAll(/[“"]([^“”"]+)[”"]/g)].map((m) => m[1]!);
      if (/^(we say|sanomme|vi säger):/i.test(line)) say.push(...quotes);
      else if (/^(we never say|emme sano|vi säger aldrig|never say):/i.test(line)) never.push(...quotes);
    }
    out.push({ channel: head!.trim(), say, never });
  }
  return out;
}
