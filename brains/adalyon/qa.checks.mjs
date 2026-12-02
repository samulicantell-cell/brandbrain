// Adalyon data-shape QA checks, called by engine/render/qa.mjs with (data, rules, { tokens, R }).
// Rules come from brand/principles.md (qa-rules); this file only knows where they apply in Nexus screen data.
export default function checks(data, rules, { R }) {
  const out = [];
  const add = (level, check, msg) => out.push({ level, check, msg });
  const hero = data.hero;

  // signals.order (hero signal bars)
  if (hero?.signals && rules["signals.order"]) {
    const got = hero.signals.map((s) => s.k.toLowerCase());
    const want = rules["signals.order"].filter((k) => got.includes(k));
    got.join() === want.join() && got.length === want.length
      ? add("✓", "signals.order", got.join(" · "))
      : add("✗", "signals.order", `${got.join(" · ")} — rule ${rules["signals.order"].join(" · ")}`);
  }

  // curve.endsOnNumberSide: the now point sits on the side of the baseline the relation line names
  if (hero?.chart && rules["curve.endsOnNumberSide"]) {
    const g = R.curveGeometry(hero.chart), rel = (hero.relation || "").toLowerCase();
    const [, ny] = g.now, u = g.usual;
    const top = u.y, bot = u.type === "band" ? u.y + u.h : u.y;
    const below = (rules["relation.belowWords"] || []).some((w) => rel.includes(w));
    const above = (rules["relation.aboveWords"] || []).some((w) => rel.includes(w));
    const within = rel.includes("within");
    let ok = null, want = "";
    if (below) { ok = ny > bot; want = "below"; }
    else if (above) { ok = ny < top; want = "above"; }
    else if (within) { ok = u.type === "band" ? ny >= top && ny <= bot : Math.abs(ny - top) < 4; want = "within"; }
    if (ok === null && hero.delta && !hero.relation) { const sign = Math.sign(hero.delta.value); ok = sign === 0 ? Math.abs(ny - top) < 6 : sign > 0 ? ny < top : ny > bot; want = `delta ${hero.delta.value > 0 ? "+" : ""}${hero.delta.value}`; }
    if (ok === null) add("⚠", "curve.endsOnNumberSide", `relation "${hero.relation}" names no side — cannot check`);
    else add(ok ? "✓" : "✗", "curve.endsOnNumberSide", `relation says ${want}, now y ${ny} vs baseline ${top}${bot !== top ? `–${bot}` : ""}`);
  }

  // Open (day) view: the last reading on the through-the-day line sits on the side of the band the relation names
  const day = data.day;
  if (day?.line && rules["day.lineEndsOnNumberSide"]) {
    const rel = (day.relation || "").toLowerCase(), b = day.line.band;
    const last = day.line.readings.find((r) => r.view) || day.line.readings[day.line.readings.length - 1];   // the reading in view (default: the last)
    const below = (rules["relation.belowWords"] || []).some((w) => rel.includes(w));
    const above = (rules["relation.aboveWords"] || []).some((w) => rel.includes(w));
    let ok = null, want = "";
    if (below) { ok = last.v < b.from; want = "below"; }
    else if (above) { ok = last.v > b.to; want = "above"; }
    else if (rel.includes("within")) { ok = last.v >= b.from && last.v <= b.to; want = "within"; }
    if (ok === null) add("⚠", "day.lineEndsOnNumberSide", `relation "${day.relation}" names no side — cannot check`);
    else add(ok ? "✓" : "✗", "day.lineEndsOnNumberSide", `relation says ${want}, reading in view ${last.v} vs band ${b.from}–${b.to}`);
    add("⚠", "day.readings", `${day.line.readings.length} readings through the day — what the readings are (continuous / morning + on demand) is OPEN (Riko)`);
    if (day.line.readings.some((r) => r.now) && !day.today) add("✗", "day.now", "a reading marked now on a day that is not today");
  }
  if (data.layout === "hero") {
    if (data.lift && !["pattern", "one-thing"].includes(data.lift.type)) add("✗", "hero.lift", `lift type "${data.lift.type}" — one lift: pattern | one-thing`);
    if (data.total) add("⚠", "hero.total", "Total readiness shown — formula and ring source are OPEN; show only when a ring is paired");
    if (hero?.chart?.values && hero.chart.values.length !== 7) add("✗", "hero.days", `${hero.chart.values.length} days on the curve, the Today card shows 7`);
  }

  // Week view: accent bars = within your best days
  const wk = data.week;
  if (wk?.days && wk.band && rules["week.hlWithinBand"]) {
    const bad = wk.days.filter((d) => d.hl && (d.v < wk.band.from || d.v > wk.band.to));
    const missed = wk.days.filter((d) => !d.hl && d.v >= wk.band.from && d.v <= wk.band.to);
    bad.forEach((d) => add("✗", "week.hlWithinBand", `${d.d} ${d.v} is accent but outside the band ${wk.band.from}–${wk.band.to}`));
    missed.forEach((d) => add("⚠", "week.hlWithinBand", `${d.d} ${d.v} is inside the band but not accent`));
    if (!bad.length && !missed.length) add("✓", "week.hlWithinBand", "accent bars = days within the band");
    if (wk.days.length !== 7) add("✗", "week.days", `${wk.days.length} days, Week view has 7`);
  }
  return out;
}
