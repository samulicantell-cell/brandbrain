# Motion · Today hero and the open view — one page for Swift

*Status: **working** (3 Nov 2026; 5 Nov 2026: tap-to-open replaces pull-to-open — from the hero handoff — hero-focus.html states 1–4, hero-v3.html; Samuli). The rule part lives in `principles.md` §10; this page is the implementation spec. Values here are the only copy: change them here, not in code. Reduced motion: no focus pull, no breathing, no morph — states cut.*

## 0 · The one idea
**Sharp when you look at the field, soft when you read.** The Signal Field is always rendering; its depth of field is one continuous value driven by UI state, not two images. Everything below is that value plus three ordinary transforms.

| Uniform / property | Rest (reading) | Look (field) | Owner |
|---|---|---|---|
| `focusK` (DoF aperture multiplier, `aperture × focusK`) | **1** | **3** | the engine's bokeh pass — the only uniform the UI drives |
| sharp-copy opacity *(if the two-depth composite is used instead of live DoF)* | `field.rest.sharp-opacity` .14 | `field.look.sharp-opacity` 1 | compositor |
| blur-copy opacity | .95 | .6 | compositor |
| lower scrim opacity | 1 | .3 | compositor |
| card text (number, relation, curve, days, bars) | 1 | 0 on arrive · 1 dimmed 60 % during a swipe | UI |

Two ways to build it: **live** (one field view, `focusK` animated — preferred on device) or **composite** (two stills from the same render, `FieldLayer.jsx`, for prototypes and renders). Both read the same tokens (`tokens.field.rest` / `.look`).

## 1 · Timing
| | Duration | Curve | Notes |
|---|---|---|---|
| **Focus pull** (rest ↔ look) | **1.4 s** | ease-in-out (`cubic-bezier(.42,0,.58,1)`) | same as the field morph; never shorter |
| **Field morph** (values A → B, e.g. Tuesday ↔ Saturday) | **1.4 s** | ease-in-out | engine lerps the five values; a reading change is a morph |
| **Breathing** | continuous | sine | rate from stress (engine); runs in both rest and look; off under reduced motion |
| **Text lands** (number, relation, curve, days, bars) | 1.0 s total, **80–100 ms stagger** | ease-out | identity.md §10 hero copy; opacity 0→1, +14 pt rise |
| **Card swipe** (day change) | follows the finger; release **0.45 s** spring (damping .86) | — | horizontal; the next day peeks from the edge, scale .97 |
| **Open** (tap the card) | **0.5 s** spring (damping .9) | — | the card grows into the screen: corners 110 → 0, box 358×482 → 390×844 |
| **Close** (× or swipe down) | 0.45 s | ease-in-out | the day shrinks back into the card at its place on Today; field settles after |

## 2 · Sequences
**Arrive → settle** (a new reading lands)
1. t = 0 — field in **look** (`focusK` 3), card shows label + source only. Breathing on. (~0.6 s hold.)
2. t = 0.6 s — text lands (stagger: number → relation → curve → days → bars, 80–100 ms each).
3. t = 0.6 → 2.0 s — focus pull to **rest** (`focusK` 3 → 1, 1.4 s ease-in-out). Blur-copy .6 → .95, sharp .1 → .14, lower scrim .3 → 1 on the same curve.
4. Settled = `optimize-today-race`. Nothing else moves except breathing.

**Swipe** (one day per swipe; the card is the day)
1. Finger down on the card — focus pull to **look** starts (1.4 s; it may not finish before release — fine, the value is continuous). Card text dims to 60 %.
2. Drag — card translates with the finger; the neighbouring day's card peeks in from the edge (scale .97, its field already soft).
3. Release past 30 % of the width → spring to the next day (0.45 s); otherwise spring back.
4. On landing — the **field morphs** to the new day's values (1.4 s) **and** the focus pulls back to rest (1.4 s, same curve, same start). Header, number, relation, curve, days, bars cross-fade 0.3 s; the selected day label goes white; today's stays *now* in accent.
5. Tapping a day label = the same as a swipe to that day (no drag phase). Dragging the curve itself only moves the selection point (precision), no card motion.

**Open** (Today → the day; tap the hero card, and only the hero card)
1. Tap — focus pull to **look** starts; the card grows: corners 110 → 0, box 358×482 → 390×844 (0.5 s spring); header, Total row, lift row and nav fade 0.2 s. A swipe on the card is still a day change, never an open.
2. As the card lands as the screen — Field composites to `field.day` (top 470 pt, sharp, bottom fade into bg); number slides to its foot (x 24, baseline 418), five bars shrink to the mini variant beside it; *Through the day* and the list rise in (stagger 80 ms).
3. In the open view the field **stays in look** (sharp) — it is the picture; text sits below it, not on it.
4. The day strip in the header (prev · **day** · next, 5 Nov 2026): tap an edge or swipe horizontally = field morph 1.4 s + content cross-fade 0.3 s; the strip slides one step. × or swipe down = close (0.45 s): the day shrinks back into the hero card exactly where it sits on Today (shared element), then the focus pulls to rest. The card is the one thing that opens and the one thing it closes into.

**Morph between days** (any day change, Today or open)
- Engine lerps `{energy, stress, mood, confidence, clarity}` A → B over 1.4 s ease-in-out; seed and palette stay (seed 7, palette .66 for Optimize). The number counts up/down over the same 1.4 s.

## 3 · What moves, what never moves
- Moves: `focusK`, field values (morph), card translate/scale (swipe, open/close as one shared element), text opacity + 14 pt rise, number count.
- Never: colour of the accent, the card's position at rest, the header while the card is at rest, any element below the nav.
- The field never stops breathing while visible (except reduced motion).

## 4 · States for the Swift build (rendered keyframes)
`optimize-today-arrive` (look, text hidden) → `optimize-today-race` (rest) · `optimize-today-tue` (rest, selected day) · `optimize-day-race` (open, look). Fields for the two days: `data.field.values` in those screens; render any new state with `npm run field -- '{…}' 7 .66`.

## Over time card — view swipe (working, 5 Nov 2026)
Same gesture as the day swipe on the Today hero. Swipe left on the card: *all mornings* → *competition vs training*. The one line morphs into two (training keeps the line, competition mornings' rings travel to their own dashed line), 1.4 s ease‑in‑out — the focus‑pull timing. Number, delta and label cross‑fade and land as in text landing (1 s, stagger 80–100 ms). Page dots at the foot swap weight. Swipe right returns. Range tabs do not touch the view.

## Performance (working, 5 Nov 2026)
The field is one fragment shader; cost scales with pixels drawn, not with data. Rules: rest (fully soft) renders at ¼ resolution and scales up — the blur hides it; breathing at 24–30 fps; draw only while visible (tab change, scrolled away, app in background → stop); morph and focus pull are 1.4 s events, not continuous; the open view (look, sharp) is the only full-resolution state; one field drawn at a time. Zero-risk fallback: rest as a still + breathing as scale/opacity, shader only in the open view. No load time: no assets, shader precompiles (Metal).

## A signal opened (working, 5 Nov 2026)
**Open** — tap a tile, 0.5 s spring (the hero's tap-to-open). The tile is the shared element: it grows into the card box; the Over time hero card slides up under the tabs and fades (0.3 s); the other four tiles shrink into the strip under the card (0.45 s). Inside the element: icon + name travel to the top left, the value grows 28 px → serif 144 (same number, no count), the sparkline stretches into the full line and the dashed average draws under it; axis, legend and stat land as text landing (1 s, stagger 80–100 ms).
**Inside** — range tab: line morphs 1.4 s, number counts. Strip tap: icon, name, line and number cross-fade 0.3 s in place, strip highlight moves — no re-open. Scrub on the line (point + date): open, same question as through-the-day.
**Close** — swipe down on the card, back gesture, or tap outside: reverse, 0.45 s — card shrinks into its tile, tiles re-expand, hero card slides back. A nav tap closes without the return animation; Over time comes back as the overview.

## The field arrives sharp (working, 6 Nov 2026, Samuli)
On build-in, on a day or view swipe and on a tab change the field comes in **sharp** (focus 0) while the screen lands and the values morph (1.4 s), then settles to its rest blur over 1.4 s after `tokens.field.rest.sharp-hold-ms` (1800). Closing back from the open view keeps the rest blur. Touch still pulls focus as before. Rationale: the moment of change is the moment to see the field; at rest it recedes behind the number.

## You · the neckpiece floats (working, 6 Nov 2026)
The device image drifts ±4 pt over 6 s (ease-in-out, infinite); the glow stays. Off under reduced motion.
