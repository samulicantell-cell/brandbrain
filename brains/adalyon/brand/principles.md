# Principles

*The only place rules live. Other files point here. Status: **locked** = agreed · **working** = in use, not signed off · **open** = needs a decision.*
Sources: Valkyr visual identity 0.1 (§1.1, §3, §10), Hero UI spec 0.1 (Rules), Landing-pages handover 0.1 (§4–5), Adalyon overview (design drivers).

## 1. Three rules (locked)
1. **Shows, doesn't promise.** Show the measured state; never claim an outcome.
2. **Pattern, not verdict.** Describe what is happening and how often; never judge it as good/bad.
3. **Never diminishes.** Always relative to *your baseline* (Optimize: *your best days*), never to a norm or to other people.

## 2. Design drivers
| Layer | Driver | Status |
|---|---|---|
| Product | Show, don't promise | locked |
| Product | One thing, then depth | locked |
| Product | Pattern, not verdict | locked |
| Brand | Instrument, not accessory | locked |
| Brand | She is the performer, not the patient | locked |
| Brand | Nordic, not Scandinavian | locked |

## 3. Colour meaning (locked)
- **One accent, one meaning.** `color.app.accent` = *now* and *deviation from your baseline*. Up and down are both yellow.
- Never a CTA, never a verdict, never decoration. No red/green anywhere.
- Exception: the **Mind** value in the Total row is accent (Mind = voice). Body/Mind never share a colour with the hero number unless it is the Mind value.
- Brand mint is for web/brand surfaces only, never inside app data.
- **Selection = now.** The active nav pill and the active period tab are accent: they mark *where you are now* (same pill, same colour) — **working** (29 Oct 2026, best-practice call delegated by Samuli; see `research/data-display-patterns.md`).
- **Your mark** (a moment you marked, e.g. race) is accent: it is *your* reference point, like *now* — **working** (29 Oct 2026, best-practice call delegated by Samuli; see `research/data-display-patterns.md`).
- Icons are never accent (signal-strength icon is text colour) — **working** (29 Oct 2026, best-practice call delegated by Samuli; see `research/data-display-patterns.md`).
- Total readiness never competes with the mind hero (it is a row, not a hero).
- **The reading in view** — **working** (3 Nov 2026, hero-v3 handoff, Samuli): when a past day is selected on Today, the curve up to that day and its end point are accent (QA role `reading`), the rest of the week is text colour at `opacity.curve-past`, and the day label is white (not accent — it is not *now*). The *Through the day* line in the open view carries the same role. Today's label stays *now* in accent.
- **Hero reference line for Optimize** — **open** (3 Nov 2026, Samuli): *your best days* (as locked in §1) vs *your usual* (the 21-day median) on the Today curve. Working value: *your best days*. Terhi's native reader (4 Nov) found "under your best days" discouraging — a vote for usual.
- **How *your best days* is calculated** — **open, working proposal** (5 Nov 2026, Samuli → Riko to confirm): rolling **21 days** of morning check-ins only; shown after **10** check-ins (before that: *building your range · 6 of 10 mornings*, no relation word). **Band** (Over time, Week) = the top quarter of the window, **p75 → p95** (p95, not the max, so one outlier morning cannot stretch it). **Line** (hero) = the band's floor, **p75** — one number, explained once as *your top mornings, last 21 days*. Relation words from it: *within* = inside the band · *near* = ≤ 3 points under p75 · *below* = under that · *above* = over p95 (a new high — must be possible). Rolling, so the reference rises as the athlete improves and *near your best days* stays honest; *your usual* (21-day median) comes from the same window, so the open choice above is only what is shown, not the data.
- **Reference label placement** — **working** (5 Nov 2026): the label *your best days · 21 days* tries left-above, left-below, right-above, right-below and takes the first spot the line keeps clear of (`layout.hero.chart.usual-label`), so it never sits on the curve.
- **Corner logic** — **working** (5 Nov 2026, Samuli): one scale — hero-squircle 110 for the one hero card of a tab (Today, Over time) · panel 29 for secondary cards (Total readiness, Five signals) · row 23 / row-tall 24 for rows · pills and nav half their height. `tokens.radius.$logic`.
- **Week line colour** — **working** (5 Nov 2026, Samuli): the line runs violet (`curve-start`, from the hero ramp) → accent left to right; its glow follows the same gradient, faint at the start, strong at now, fading down from the line.
- **Act pill in the one-thing row** — **open** (3 Nov 2026): hero-v3 drew it accent; the locked rule says accent is never a CTA. Drawn as the primary pill (filled glass) until decided.

## 4. Screen grammar (locked)
- Header = two lines. Line 1: **observation + time anchor** (white). Line 2: **pattern / context** (muted). **≤ 30 characters per line.**
- Hero relation line is relative: "below your baseline", "near your best days".
- The curve must end on the same side of *your baseline* as the number and relation say.
- Moments are named by situation, not timestamp ("On race morning", "Before a big meeting").
- **Week** — **working** (29 Oct 2026, from `research/data-display-patterns.md`): the live Week tab shows the **last 7 mornings, today on the right** (today = *now*). A **weekly review** ("This week.") shows a **completed calendar week Mon–Sun**. Never mix the two in one view.
- **Baseline** — **working** (29 Oct 2026, best-practice call delegated by Samuli; see `research/data-display-patterns.md`): rolling **21 days** of morning reads (as the UI label *your baseline · 21 days*). Shown after **7 reads**; until 14 reads the band is drawn as *provisional* (thin). Optimize *your best days* = the best-day range of the same window.
- **Learning state** — **working** (29 Oct 2026, best-practice call delegated by Samuli; see `research/data-display-patterns.md`): before 7 reads there is no relation, no accent deviation and no baseline line. Header: *Learning your baseline.* / *3 of 7 mornings.* Progress as 7 dots (filled = read, hollow = to come). Readings still show — the number belongs to the user from day one.
- **Notifications** — **working** (29 Oct 2026, best-practice call delegated by Samuli; see `research/data-display-patterns.md`): none about readings (no alerts, §5). Only a reminder the user sets to record. Deviation is shown in the app (pattern row), never pushed.
- **Copy reuse** — one pattern = one wording across screens (see `copy-bank.md` → Patterns).
- **Today hero with the Signal Field** — **working** (3 Nov 2026, hero-v3 handoff, Samuli): the field is one render in two depths (soft fills the card, sharp only in the top third, nearly off at rest). Below the card two slots: **Total readiness** (only when a ring is paired) and **at most one lift** — a pattern row *or* the one thing; no one-thing row when there is none. Days: swipe the whole card; day labels under the chart are tap targets; dragging the curve is precision only. No pills on the card: *Act* lives in the one-thing row.
- **Open = the day** — **working** (3 Nov 2026, hero-v3 handoff, Samuli; 5 Nov 2026: opens by **tapping the hero card**, not by pulling — the card grows into the day and the day closes back into the card; nothing else opens it). Field sharp across the top, the number at its foot with the five bars beside it, *Through the day* (the day's readings on one line against the best-days band), the same readings as a list, ‹ day › at the bottom. Close (× or swipe down) morphs the day back into the hero card. Ground is `app.bg` (hero-v3 used the field's night blue — bg wins until decided). **Open:** what the readings through the day are (continuous, or morning + on demand) — Riko.
- **Privacy on screen** — **working** (5 Nov 2026, Samuli; Terhi 4 Nov, Iida's interview 4 Nov where privacy was the strongest concern): the full privacy view lives in **Settings**; **You** carries one line (*What we hear and keep ›*); **Today** carries the **Listening pill** — the state and the off switch, always visible, never accent. The one sentence: *Only your voice. Processed on the device. Nothing raw is kept or sent.*
- **Number above the now point** — **working** (5 Nov 2026, Samuli): in the Signal Field hero the number (brand serif, italic, `type.number-hero`) and relation sit at the right edge, above the curve's end. Two readers could not tie a number on the left to a point on the right (Terhi's native reader, Iida's interviewee: "41 on the left, the point on the right"). On a selected past day the number stays right; the white label and ring mark the point.
- **Hero at rest is fully soft** — **working** (5 Nov 2026, Samuli): the field is an object centred in the top of the card (still at dist 11, elliptical feather, blur copy screen-blended), sharp only in the look state. The Listening pill replaces the time stamp top right. The week line runs accent-dim → accent left to right, its glow is the area under the line (tall and bright where high, short and faint where low, sharp-edged); the reference line is a hairline fading at both ends; a dot on every day; the five bars are thin, the dashed baseline cut where a bar crosses it.
- **Five signal icons** — **working** (5 Nov 2026, Samuli): one glyph per signal from the brand's own marks (energy spark · stress zigzag · mood wave · confidence dot-in-ring · focus two rings), `SignalIcon.jsx`; never a metaphor that carries a verdict. Used on the pattern row and the one-thing row in accent (the signal that moved / the one the exercise works on).
- **Over time** — **working** (5 Nov 2026, Samuli): the month against her own range, in three layers like Today — one picture, what it is made of, one pattern. The card: the period's mornings as one line in text colour against the best-days band; mornings within the band as accent dots (deviation, as in Week), *now* with its ring; competition mornings as hollow rings on the axis, never on the line; one quiet stat line at the foot. Then the five signals as sparklines against a dashed *usual* hairline, icon + name + where it sits now; the signal that moved most in accent. Then one pattern row. Ranges: 30 days · 90 days · Season; 90 days = split mode, training vs competition mornings as two text-colour lines (competition dashed), only *now* in accent. **Open:** what Season shows.
- **Today scrolls** — **working** (6 Nov 2026, Samuli, after the competitor review — Oura's *One Big Thing* and Garmin's Morning Report own the first glance): the hero, Total and the one lift stay whole on the first screen; below them **In one line** — one observation about today against her own pattern, with one line of evidence (*Lower after late nights. / Confidence dipped on 4 of 5 late nights · 21 days*), never a verdict or advice, tap → Over time — and **Through the day**, the day's readings on the same line as the open view, tap → the open view. The next block peeks under the nav. Nothing more on Today: our edge over the market is quiet.
- **One panel** — **working** (6 Nov 2026, Samuli): every secondary card is the same `Panel` — surface, corner *panel*, 24 pt side padding, kicker baseline 30 pt from the top, a meta line (count, time) right-aligned on the same baseline — In one line, Through the day, the pattern card, the five-signals panels, the record card, What your voice shows. Rows inside a panel sit ≥ 34 pt apart. *Through the day* is one component on Today and in the open view. `tokens.layout.panel`.
- **Day signals as tracks; a signal opens from the day** — **working** (10 Nov 2026, Iida's review of the story): within one day the five signals are not sparklines (four readings read as straight lines) but tracks — her average as a dashed tick, the day's readings left/right of it by value, a segment from the first to the latest, the latest as the dot; movement reads as length. Tapping a signal row in the open day opens that signal over 30 days (the same opened-signal view as from Over time); × returns to the day. Rationale: a single signal people relate to (confidence) carries the story before the readiness score needs explaining.
- **Where exercises live** — **working** (10 Nov 2026, Samuli; the set from Terhi Lumme's *Athlete profiles*): three places, no tab. *Suggested* on Today as the one thing (the signal that moved picks it). *Browsable* on You as *Your exercises* — the signal it works on, the name, kind · length · her record (*4 of 5*). *Opened* as a sheet (ExerciseView): the exercise card as on the record, the steps as at most four one-line rows, *last time*, a Start pill in filled glass (accent is never a CTA); × returns to where it came from. Steps are Terhi's, shortened to one line each — wording working until she signs it off.
- **Three tabs** — **working** (IA agreed 2 Nov 2026; Samuli, Iida, Riko, Herman): Today · Over time · You. No fourth tab; exercises are suggested on Today and browsable in You.

## 5. Regulatory limits (locked, Erika)
- No condition or symptom words. No prevalence statistics that need them.
- No thresholds, no alerts, no "see a doctor".
- Sharing = showing your screen. No export, no coach / employer / clinic view.
- No accuracy claims without published validation.
- Privacy claims ("processed on your phone", "no export") — **open**: to be confirmed by the team before external use.
- "Focus" replaces "clarity" as the fifth signal (see §6, working).

## 5b. Trust (working, Oct 2026 interviews)
- Trust is shown in the UI on **three levels**: **only your voice · no words kept · the reading belongs to you.**
- Known risk: *"Is this the new Apple glasses?"* — people fear a recording device.
- Principle: **the device must not look like a recorder.**
- **Passive hearing (stated by Samuli, 29 Oct 2026):** the neckpiece hears everyday speech continuously; the user never starts a recording. UI shows the hearing state ("Hearing · from your voice") and a **Pause hearing** control wherever a read is forming — **working**. Speech needed for a read (~3 min in the wireframes) — **open**. Live values while speaking — **open**.
- The three trust claims depend on the open privacy confirmation (§5) before external use.

## 6. Voice (locked unless marked)
- Slogan **Hear your mind.** — "hear", never "listen".
- Product noun: **neckpiece**. Avoid "collar", "necklace", "pendant".
- Explanatory line: *Mental readiness, measured through everyday speech.*
- UI says "from your voice"; product name **Valkyr** is **working** (class 9 check vs Valkyr Defense AB open) and is not shown in UI yet.
- Five signals, in this order: **energy · stress · mood · confidence · focus** — **working** (29 Oct 2026, Samuli, not certain; to confirm with Katarina). *Focus* replaces *clarity* (locked 17 Sept 2026), following the landing pages. Order kept as locked; the landing pages lead with confidence (Confidence · Focus · Energy · Stress · Mood) — order **open**.
- Reference phrase: **"your baseline"** replaces "your usual" — **working** (29 Oct 2026, Samuli, not certain; to confirm with Katarina). Optimize keeps *your best days*.
- App UI language: English.

## 6b. Motion (working, 3 Nov 2026, hero handoff — Samuli)
- **Focus pull.** The Signal Field is **sharp when you look at it, soft when you read.** One continuous value (`focusK` 1 → 3), never two states cut together.
- **Triggers to sharp:** a new reading arrives · a swipe in progress · the card opening into the day. **Triggers to soft:** text lands · swipe lands · close.
- **One tempo.** Focus pull and field morph are **1.4 s, ease-in-out**, always together and on the same curve. Nothing in the app is faster than the text landing (1 s, 80–100 ms stagger) or slower than 1.4 s, except a finger-driven gesture.
- **The field never shares pixels with text.** Text sits over the scrim (card) or below the field (open view), never on the sharp field.
- **Breathing never stops** while the field is visible. Reduced motion: no focus pull, no morph, no breathing — states cut.
- Values: `tokens.field`, spec: `brand/motion.md`.

## 7. Machine-readable QA rules
`qa-screen` reads this block. Change a rule here, nowhere else.

```json qa-rules
{
  "header.maxChars": 30,
  "header.lines": 2,
  "accent.hex": "#E7FE55",
  "accent.allowedRoles": ["now", "deviation", "mind-value", "nav-active", "tab-active", "mark", "reading"],
  "accent.allowedRoles.$status": "reading (the reading in view: selected-day curve, through-the-day line) working 3 Nov 2026, hero-v3 handoff",
  "day.lineEndsOnNumberSide": true,
  "curve.endsOnNumberSide": true,
  "relation.aboveWords": ["above", "near your best", "closer to your best"],
  "relation.belowWords": ["below"],
  "text.noOverflow": true,
  "signals.order": ["energy", "stress", "mood", "confidence", "focus"],
  "copy.supersededPhrases": ["your usual", "clarity"],
  "copy.supersededPhrases.$status": "working — 29 Oct 2026, baseline + focus not yet confirmed",
  "copy.bannedPhrases": ["see a doctor", "alert", "warning", "threshold", "listen to your mind", "collar", "necklace", "pendant"],
  "copy.verdictWords": ["good", "bad", "poor", "healthy", "unhealthy", "normal", "abnormal", "risk", "danger"],
  "copy.verdictWords.$status": "open — seed list derived from the rules above; Erika to confirm the full list",
  "accent.navActive.$status": "locked — active nav pill is accent in hero-spec 0.1",
  "accent.openRoles": [],
  "accent.roles.$status": "tab-active + mark working 29 Oct 2026 (best-practice call); signal-strength icon no longer accent",
  "week.hlWithinBand": true
}
```

- **Hero delta, no relation line** (working, 5 Nov 2026, Samuli): the big number's only companion is "▲ +5 / vs your average", left of it, centred on its height. Nothing under the number. Reference = *your average* (21-day median, same window as before) — symmetric (above is possible), needs no explanation. *Your best days* leaves the Today hero and lives in Over time (band, "13 of 30 mornings within your best days"). The reference line and its label leave the Today curve. Delta is a change, never a verdict: triangle up/down, text-2.
- **Hero label** — **locked** (5 Nov 2026, Samuli): *Mental readiness* sits under the big number in the brand serif italic (26), right-aligned — "78 / Mental readiness" reads as one line. The card top carries only Listening.
- **Over time hero = Today's language** (working, 5 Nov 2026, Samuli — the first version read as a different design): the same field card, the period's average as the serif number with the label under it, "▲ +3 / vs previous 30 days" left of it, the mornings as one line with competition mornings as hollow accent rings on the line (deviation), one legend line and one quiet stat line at the foot. The best-days band is off (open) — it made the card hard to read; best days lives in the stat line ("13 of 30 mornings among your best").
- **Over time views** (working, 5 Nov 2026, Samuli): range tabs change only the period (30 · 90 · Season). What the card shows changes with a swipe on the card — *all mornings* ↔ *competition vs training* — with two page dots at the foot (`layout.overtime.views`). In the split view the number is the gap ("−9", minus set small), the label *competition vs training*, the delta the gap's change.
- **A signal opened** (working, 5 Nov 2026, Samuli): tap a tile → it grows into one card (shared element, closes back): icon + name, the change vs the athlete's average as the serif number with *vs your average* under it, the period as one line against the dashed average, competition mornings as rings, one observation line. The other four signals as a strip under it. Range tabs stay and change the opened signal's period too. Five full charts at once are not shown — the tab stays an overview.
- **You** (working, 5 Nov 2026, Samuli): her neckpiece and what it shows. The card is the device — the brand photo with its status (the Listening pill, battery, ring, last read); then *what your voice shows*: the five signals, one insight line each with the exercise's record where there is one ("self-talk lifted it 4 of 5 times"), the value vs her average at the right, the moved-most signal in accent; then her goal (sets the words) and the one privacy line. Settings is a gear top right of the header, never a row. The tab scrolls.
- **A read forms through the day** (working, 5 Nov 2026, Samuli): the neckpiece is probably not worn first thing, so a quick read right after waking is unlikely. The day's number builds as she wears it and speaks; *now* = the latest read, and periods are counted in *days*, never *mornings* (copy-bank). Consequences to carry into the screens: time stamps and "last read" later in the morning or midday rather than 07:44; the hero may show a *building today's read · 6 min of speech* state before the first number lands (open: the threshold — Riko); the Act record ("last time +5") compares reads, not mornings.
- **Under the big number — one grammar everywhere** (working, 5 Nov 2026, Samuli): the serif italic label names what the number is (*Mental readiness*, *your average*, *competition vs training*, *vs your average* on a signal); the sans line next to or under it is the reading's context in a fixed order — **time · delta vs your average · what moved most** (open view: *08:10 · ▼ 7 vs your average · confidence moved most*; hero: the delta left of the number). Never a verdict, never two different ideas on one line.
- **Open view signals** (working, 5 Nov 2026, Samuli): the five signals as a panel of day sparklines (the Over time rows at `layout.day.trends`) under the number, not bars beside it; the moved-most signal in accent.
- **Pattern card** (working, 5 Nov 2026, Samuli): every Over time period carries one pattern under the hero card — a sentence that is an observation ("Saturdays run 12 above Mondays.") and the same fact as bars; the day or group the sentence is about in accent (deviation), the other end of the comparison marked. Catalogue so far: weekday rhythm · the day after (rest / training / competition) · by month · the gap week by week. **Open:** how each is computed and when it is shown (Riko).
- **Season** (working, 5 Nov 2026): the season so far (Aug → now), same card, same swipe views, by-month pattern. Definition open.
- **Over time signal tiles** (working, 5 Nov 2026, Samuli): the five signals as tiles — the one that moved most full width and in accent, the other four two by two. Each: icon + name, the change vs usual as a number, a sparkline against the dashed usual. The tab scrolls; the nav sits on a scrim (bg, transparent → opaque over 120 px) so content fades under it.
