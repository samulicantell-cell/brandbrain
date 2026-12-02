# Visual identity

*Moved from `claude/Valkyr-visual-identity-0.1.md` (1–2 Oct 2026). Values (colours, type sizes, radii, gradients) live only in `tokens/tokens.json` — this file says what they are for. Rules live in `principles.md`. Status: **locked** · **working** · **open**.*

## 1. Brand architecture
- **Adalyon** = company. **Auralyon** = privacy technology. **Valkyr** = product name — **working** (class 9 check vs Valkyr Defense AB **open**). Footer lines in use: "Valkyr by Adalyon", "Valkyr is a working product name."
- Product: **a neckpiece** — open choker form at the base of the neck, microphones at both ends. Finishes: polished silver, matte black / graphite. — **locked**
- One product, one app; goal set at onboarding. Three audiences: Restore, Improve, Optimize → `audiences.md`. — **locked**

### 1.1 Naming status (updated 25 Nov 2026)
| Name | Status | Notes |
|---|---|---|
| **Nexus** | working name | Lawyers cautiously positive; athletes like it. HLK trademark review 25 Nov 2026: EU/UK ok, **USA a risk — if USA fails, Nexus is dropped**. Iida not convinced; Katarina has to love the name. **Open.** |
| **Vaisto** | positive | Positive in the target group. |
| **Ione** | positive | Positive in the target group. |

Naming criteria (Iida, 25 Nov 2026): short, a hard consonant, not "yet another -sond/-soin"; built around **mental performance capacity** (strength + a touch of mystique). New ideation: Samuli — **open**.
| **Valkyr** | ✗ rejected | Reads as sci-fi in research (three times). Rejected (Nov 2026). |

## 2. Slogan — locked (2 Oct 2026, Katarina)
*Hear your mind.* Brand line for logo lock-up, deck cover/closing, ad end cards, site footer. Tier hero lines stay as campaign headlines; the slogan does not replace them. Pairs with *Mental readiness, measured through everyday speech.* Rationale and copy → `copy-bank.md`.

## 3. Logo — working
**Nexus set (29 Oct 2026, working — name not final):** `brand/logo/svg/` — horizontal, stacked, slogan lock-up, endorsed ("by Adalyon"), mark only, app icons (black / violet hero ramp), favicon; each in on-dark (white) and on-light (navy `color.web.ground`). Generated, text outlined: `npm run logo` (engine/logo/build.py + brand/logo/logo.config.json). Same mark and the same lock-up geometry as below; only the wordmark changes from `VALKYR` to `NEXUS`.
Open: stacked proportions (mark = 2.2× cap height), app-icon mark size (56 % of icon), favicon stroke 2.6 for small sizes, and the on-light colour — set in `build.py`, not yet signed off.

- **Mark — working (29 Oct 2026, Samuli, chosen in Mark Lab):** the neckpiece in perspective as a parametric ring. Ellipse (n 2.0), aspect 0.46, stroke 0.155 × mark height (variant B: heavier, smaller), slightly heavier front (perspective +0.12, stress −0.02), **gap at the bottom centre** 29.5°, terminals tapered 0.07 and **cut at −26°** (inner corner reaches into the gap) with corners rounded 0.12 × stroke. In the lock-up the mark is **0.55 H** tall (was 0.6 H) and sits **5 % of its height above** cap-height centre.
  Source of truth: `brand/logo/mark.params.json` → `node engine/logo/mark.mjs` (evaluates the geometry in `engine/logo/mark-lab.html`) → `mark.json` → `python3 engine/logo/build.py`. Tune in Nexus Mark Lab (https://claude.ai/artifact/PVX2pYfqm6hwoBovHMG5jk), paste parameters into `mark.params.json`, rebuild.
  Superseded: the round-cap stroked ellipse (gap top, then bottom).
- **Wordmark:** `VALKYR`, Inter 500, all caps, letter-spacing 0.24em, ~0.62× lock-up height. Mark left of wordmark, gap ≈ 0.38× height.
- White on dark. Never yellow, never on a gradient busier than the hero card.
- **Lock-up with slogan (working):** wordmark on top, *Hear your mind.* below, left-aligned (or centred). Slogan italic display face (web Instrument Serif italic, decks Cambria Italic), sized as a tagline: **cap height 0.62× the wordmark cap**, on the wordmark's left edge (29 Oct 2026, Samuli: full-width still read too large; working). Clear space = one mark-height.
- **Mark cut (working, 29 Oct 2026):** the two cuts of the opening lean 34.5° from vertical = the diagonals of the X in Inter Medium (measured), so in the stacked lock-up the opening continues the X.
- **Optical weight (working, 29 Oct 2026):** dark-on-light files draw the mark 5 % heavier (`lightWeight` 1.05) — dark ink on white reads thinner than white on dark.
- Rejected: serif wordmark with V-chain + pendant; open circle (reads as spinner).

## 4. Two colour worlds — locked
**Open (25 Nov 2026, Iida + Samuli):** the dark world was born in the "women + jewellery" phase, which no longer holds. Proposal under discussion: consumer-facing (site, portal) light / Nordic, app stays dark. Decide once real product and mood photos exist (hardware). Owner of the visual whole: wanted by Iida, not yet named.

Keep them apart. Values → `tokens.json`.
- **Web / brand** (`color.web.*`): navy ground, white text, **brand mint** for CTA pill and kickers.
- **App / data** (`color.app.*`, `gradient.hero`, `gradient.total`): `#0D0D0D` ground inside phone screens only, violet hero ramp (dark centre → luminous rim), one data accent.
- **Signal Field spectrum** (`color.signal-field.*`) — **working**: illustration light, never a surface colour. Audience palette positions: Restore .34 Violet · Improve .5 Iris · Optimize .66 Sky. **By day** (working, 6 Nov 2026, Samuli): a low day sits toward Violet/Iris (.40), a high day toward Sky/Glacier (.74) — `tokens.field.palette-by-day`; the audience position is the rest.

## 5. Typography
- **App UI — locked:** Inter (UI) + Inter Display (numbers), sans throughout. Scale → `tokens.type`.
- **Web — locked:** display Instrument Serif 400, tight tracking (−0.02 to −0.03em), **one key word in italic** per headline (may take mint in expressive use). Text Inter 300/400/500, body 18–19 px / 300 / lh 1.55–1.6. Kickers Inter 500 14 px uppercase .12em mint. Scale: H1 52–108, H2 38–64, XL statement ≤ 80, body 19, notes 15. Rejected: Inter Display as web headline face.
- **Decks — locked (1 Oct 2026):** Cambria Italic covers/closing (slogan lives here); Cambria headlines + big numbers with one italic word + mint; Manrope body + kickers. App screens inside decks keep Inter.

## 6. Shape, space, surfaces — locked
- App hero card: iOS-style continuous corner, superellipse **r 110, n 4.2**, as in the v17 screens (**locked** 29 Oct 2026; token `radius.hero-squircle`).
- Radius 44 on all large cards and photos, 32 on smaller cards, pills fully round. App cards use iOS continuous corner (squircle n≈4.2). One radius system everywhere.
- Web spacing airy: ~128 px section padding, 80 px side gutters. No hairlines between sections.
- Web section head: kicker → serif H2 with one italic word → light subhead, centred. Hero always centred, wide 16:9 photo below.
- Cards that are "the app" use the violet hero ramp; quiet cards `color.web.quiet-card` + 1 px inner hairline.
- App: faint film grain (`tokens.grain`) and a soft background glow — two radial gradients as in v17 (`tokens.halo`, locked 29 Oct 2026). **No status bar** in app screens (locked 29 Oct 2026).

## 7. Photography — working
- **Product cut-out** — `brand/photography/device-graphite.png` (working, 5 Nov 2026, Samuli): the neckpiece alone, gloss black with mirror-chrome arms, transparent background, cut from the product render on adalyon.com. For UI (the You card, on a surface with a soft violet glow) and for any layout where the device appears without a person. Photos with people stay editorial (below).
Close, warm, editorial skin-and-metal crops. Neckpiece always in frame, ends visible. Dark grounds, controlled light, no gadget clichés.

| Tier | Hero | Moments band | Design section |
|---|---|---|---|
| Restore | silver close-up | woman in profile, violet/blue light | purple ruffled blouse with anemone |
| Improve | silver close-up | after-run portrait, graphite neckpiece | white shirt, hands on neckpiece |
| Optimize | **black** neckpiece on athlete | runner on a track | athlete with towel |

**Device model (Oct 2026):** the current neckpiece is a slim band with angular, faceted ends (chrome / black). Current-model files: `hero-profile-violet.jpg` (web hero, Glance hero), `closeup-silver.jpg`, `neckpiece-her.jpg`, `neckpiece-him.jpg`; moments without the device: `moment-morning.jpg`, `moment-evening.jpg`, `moment-night.jpg` (from the landing test `test1610_motion.html` and Adalyon Preview Edits, Oct 2026). The other files show the earlier teardrop model — **open**: reshoot or retire.

**Generated photography — working (5 Nov 2026, Samuli):** scene first, device second.
1. *Generate the scene* as a photographer's brief: a moment (mid-sentence, looking past camera), one motivated light source, lens (85–135 mm, shallow depth of field), film look (Portra-like grain, lifted blacks, low contrast), real texture (skin, flyaway hair, creased clothes), a blurred foreground edge, empty space for type. Neck and collarbones clear, open collar, **nothing worn at the neck**. Write the light direction and camera height into the prompt — the device must match them.
   Avoid: posing, eye contact, smiling at camera, glossy skin, HDR, symmetry, studio light, product-ad look.
2. *Place the device* from a real source: current-model photo or the 3D model (Valkyr 3D Hero artifact, `valkyr-model.js`), rendered at the scene's angle and light; then contact shadow on the skin, reflections in the metal, grain matched over the device. Both ends visible; **no visible microphone, no recording light** (principles §5b).
3. *Check* against `principles.md` and this section before use; mark files as generated in their name or notes.

Hero crops 16:9, focus high (silver 50% 8%, black 50% 14%). Files: Landing Style Explorer artifact `img/` (https://claude.ai/artifact/UoPvady94hpFFhELEJs67H). — **open:** bring originals into this repo (`brand/img/`)?

## 8. Signal Field — working
Generative illustration that is also data. Engine `components/signal-field.js` (three.js **r147**, do not upgrade). Rule: **data, not decoration** — use only where a state is shown. Mapping: readiness → openness/light · energy → chroma/speed · stress → edge ruffle, rose rim, breathing rate · mood → tip light/spectrum · confidence → sheet width/opacity · focus (engine parameter still named `clarity`) → depth of field/striation. Stills via `toPNG` (16:9 2400×1350, 4:5 1600×2000, 9:16 1350×2400). Example states: Tired afternoon · Steady baseline · Tense · Heavy week · Peak. As hero-card background: **working** (3 Nov 2026, hero handoff) — one render in two depths inside the Today card and sharp across the top of the open view; values `tokens.field`, component `FieldLayer.jsx`; **Over time** (working, 5 Nov 2026, Samuli): the same field from the period's average of the five signals (30 / 90 mornings); in the *competition vs training* view from the competition mornings' average, so the swipe morphs the field to the mornings the view is about, stills from `engine/render/field.mjs` (`signal-field.still.js`, r147 renderStill — to be merged into `signal-field.js`, **open**).

## 9. App components — locked look
Hero card · Signal bars · Pills ("Mark +" filled glass, "Breathe · 2 min" outlined) · Pattern row (three dots, last yellow) · Total readiness row (Body + Mind = Total ring) · Nav · **Today hero with the Signal Field, One thing row, Day swipe, Open view (DayView, DayLine) — working 3 Nov 2026, hero handoff; Listening pill, Signal icons, Over time card, Signal trends — working 5 Nov 2026** · Listening pill (`ListeningPill.jsx`, working 5 Nov 2026: glass pill, five white bars, "Listening" / outlined "Paused" — the off switch on Today; no accent). Implementations → `components/`.

## 10. Motion — working
Quiet. Hero copy rises in (~1 s, 80–100 ms stagger). Below the fold text rises 18 px and fades in once, 90 ms stagger. Photos drift ±22 px parallax in fixed rounded frames (scale 1.08). Signal Field morphs 1.4 s; in the app the **focus pull** (sharp when looked at, soft when read) runs on the same 1.4 s curve — `principles.md` §6b, spec `brand/motion.md` (working, 3 Nov 2026). All off under prefers-reduced-motion.

## 11. Open items
- Valkyr trademark check (class 9).
- Privacy claims to be confirmed by the team.
- Ring/watch integrations: real or "planned"?
- Total readiness weighting (landing uses simple average as placeholder).
- Token conflicts between spec, v17 JSX and this doc → see `"$status": "open"` in `tokens.json` (text-soft, body colour, total gradient).
- Landing pages: "collar" → "neckpiece"; add *Hear your mind.* lock-up.

## Exercises look different from data — working (10 Nov 2026, Samuli)
An exercise is her voice, not a reading, so it borrows the brand serif: exercise names in Instrument Serif italic (`type.exercise-name`, 18) wherever they appear — the You list, the record card, the opened exercise — and the step numerals in the same serif (`type.step-num`, 22). Her record with an exercise is dots, one per time, filled accent = it lifted the signal. The Signal Field breathes softly behind the opened exercise (day box, rest blur): the exercise is where she uses the field. Data stays Inter.

