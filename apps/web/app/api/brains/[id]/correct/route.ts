import { currentSession } from "@/lib/auth";
import { brainById } from "@/lib/brandbook";
import { loadEngine } from "@/lib/engine";
import { getStores } from "@/lib/stores";

export const dynamic = "force-dynamic";

const HEX = /^#[0-9A-Fa-f]{6}$/;
type Field = "display_name" | "one_line" | "color.background" | "color.text" | "color.accent" | "color.action" | "font.heading" | "font.body" | "open_point.resolve" | "voice.say";

/**
 * One-click correction. Applies a line edit (never a rewrite), logs it in CHANGELOG.md, writes a learnings/ candidate
 * and publishes a new version. Requires sign-in; a same-domain e-mail verifies the brand.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await currentSession();
  if (!session) return Response.json({ error: "sign in to correct" }, { status: 401 });
  const { id } = await params;
  const b = await brainById(id);
  if (!b) return Response.json({ error: "not found" }, { status: 404 });
  // who may correct: the owner, an e-mail on the brand's domain, or (unclaimed brain) the first signed-in corrector, who becomes the owner
  const domainOf = (e: string) => e.split("@")[1]?.toLowerCase() ?? "";
  const brandDomain = (b.row.domain ?? b.brain.meta.domain ?? "").toLowerCase();
  const onDomain = brandDomain !== "" && (domainOf(session.email) === brandDomain || domainOf(session.email).endsWith(`.${brandDomain}`));
  const mayCorrect = !b.row.owner_email || b.row.owner_email.toLowerCase() === session.email.toLowerCase() || onDomain;
  if (!mayCorrect) return Response.json({ error: "This brain belongs to another account. Sign in with an e-mail on the brand's domain to correct it." }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { field?: Field; value?: string; note?: string };
  const value = (body.value ?? "").trim();
  if (!body.field || !value || value.length > 300) return Response.json({ error: "field and value (≤ 300 chars) required" }, { status: 400 });
  const engine = await loadEngine();
  const stores = await getStores();
  const brain = b.brain;
  const te = new TextEncoder();
  const tokens = brain.tokens as { color: Record<string, unknown>; typography: Record<string, unknown> };
  const log: string[] = [];
  if (body.field.startsWith("color.")) {
    if (!HEX.test(value)) return Response.json({ error: "a hex colour like #1F3D2E" }, { status: 400 });
    const role = body.field.slice(6);
    const name = `${role}-corrected`;
    tokens.color[name] = { $type: "color", $value: value.toUpperCase(), $description: `corrected by ${session.email}` };
    (tokens.color.role as Record<string, unknown>)[role] = { $type: "color", $value: `{color.${name}}` };
    log.push(`Colour role ${role} → ${value.toUpperCase()}`);
  } else if (body.field.startsWith("font.")) {
    const role = body.field.slice(5);
    const fallback = /serif/i.test(value) && !/sans/i.test(value) ? ["Georgia", "serif"] : ["system-ui", "sans-serif"];
    tokens.typography[role] = { $type: "fontFamily", $value: [value, ...fallback] };
    log.push(`Font role ${role} → ${value}`);
  } else if (body.field === "display_name") {
    brain.meta.display_name = value;
    brain.brandMd = brain.brandMd.replace(/^# .*$/m, `# ${value}`);
    log.push(`Display name → ${value}`);
  } else if (body.field === "one_line") {
    const lines = brain.brandMd.split("\n");
    const i = lines.findIndex((l, n) => n > 0 && l.trim() && !l.startsWith("#"));
    if (i >= 0) lines[i] = value;
    brain.brandMd = lines.join("\n");
    log.push("One-line brand corrected");
  } else if (body.field === "open_point.resolve") {
    brain.meta.open_points = (brain.meta.open_points ?? []).filter((p) => p !== value);
    log.push(`Open point resolved: ${value.slice(0, 80)}`);
  } else if (body.field === "voice.say") {
    const lang = brain.meta.languages[0] ?? "en";
    const h = lang === "fi" ? "Sanomme" : lang === "sv" ? "Vi säger" : "We say";
    const prev = brain.voice[lang] ?? `# Voice (${lang})\n\n## Web\n`;
    brain.voice[lang] = `${prev.trimEnd()}\n${h}: "${value}"\n`;
    brain.files.set(`voice/${lang}.md`, te.encode(brain.voice[lang]!));
    log.push(`Voice example added: ${value.slice(0, 60)}`);
  } else return Response.json({ error: "unknown field" }, { status: 400 });

  brain.files.set("brand.md", te.encode(brain.brandMd));
  brain.files.set("tokens.json", te.encode(`${JSON.stringify(brain.tokens, null, 2)}\n`));
  brain.meta.confidence = { ...brain.meta.confidence, [body.field.split(".")[0] === "color" ? "colors" : body.field.split(".")[0] === "font" ? "typography" : body.field.split(".")[0]!]: "confirmed" };
  brain.meta.sources = [...brain.meta.sources, { kind: "correction", by: session.email, date: new Date().toISOString().slice(0, 10) }];
  engine.addLearning(brain, { observation: `Correction of ${body.field}: ${value}`, kind: "rule", proposed: `${body.field} = ${value}${body.note ? ` (${body.note})` : ""}` });
  engine.logChange(brain, `${log.join("; ")} (correction by ${session.email})`);
  const v = engine.validateBrain(brain);
  if (!v.ok) return Response.json({ error: v.errors.join("; ") }, { status: 422 });
  // verification: same-domain e-mail
  const domain = (b.row.domain ?? brain.meta.domain ?? "").toLowerCase();
  const emailDomain = session.email.split("@")[1]?.toLowerCase() ?? "";
  const verified = b.row.verified || (domain !== "" && (emailDomain === domain || emailDomain.endsWith(`.${domain}`)));
  brain.meta.verified = verified;
  const r = await engine.publish(brain, stores);
  await stores.brains.updateBrain(id, { verified, owner_email: b.row.owner_email ?? session.email });
  if (verified && !b.row.verified) await stores.brains.db.query("INSERT INTO verifications (brain_id, method, token, verified_at) VALUES ($1,'email',$2,now()) ON CONFLICT (brain_id) DO UPDATE SET method='email', verified_at=now()", [id, session.email]);
  return Response.json({ ok: true, version: r.version, verified, applied: log });
}
