Nexus is a neckpiece that hears your mind: mental readiness measured through everyday speech, always relative to *your baseline*. This system is the browsable face of the Adalyon brand brain. Every value here is generated from the brain's repository; change the repository, not this page.

**Start here:** [Nexus at a Glance](https://claude.ai/artifact/WV9y6WLRifJwfTXHNPufju) — logo, mark, palette, type and UI elements on one page.

Status words used throughout: **locked** = agreed · **working** = in use, not signed off · **open** = needs a decision. Never resolve an open item by yourself.

## Three rules

1. **Shows, doesn't promise.** Show the measured state; never claim an outcome.
2. **Pattern, not verdict.** Say what is happening and how often; never call it good or bad.
3. **Never diminishes.** Always relative to *your baseline* (Optimize: *your best days*), never to a norm or to other people.

## Content fundamentals

- Write in English in the app. Address the user as *you*; the product never says *I*.
- Slogan: *Hear your mind.* — always *hear*, never *listen*; three words and a full stop.
- Product noun: **neckpiece**. Never *collar*, *necklace* or *pendant*.
- App header = two lines, each ≤ 30 characters: line 1 an observation with a time anchor ("Stress has been up since 15:00."), line 2 the pattern ("Third evening this week.").
- Relation lines are relative: "below your baseline", "near your best days".
- Name moments by situation, not timestamp: "On race morning", "Before a big meeting".
- No condition or symptom words, no thresholds, no alerts, no "see a doctor", no red/green. Sharing means showing your screen; there is no export and no coach, employer or clinic view.
- Show trust on three levels: *only your voice · no words kept · the reading belongs to you* (working; privacy claims are open until the team confirms them).
- No emoji anywhere.

## Colour

Two worlds; keep them apart.

- **App (inside phone screens):** ground `app-bg`, rows and nav `app-surface`, text `app-text` / `app-text-2` on the card / `app-text-muted` for patterns. The hero card is the radial ramp `hero-0` → `hero-4` (dark centre, luminous violet rim); never use a single stop as a flat fill.
- **One accent, one meaning:** `app-accent` marks only *now* and *deviation from your baseline* (the curve, the now-dot, the deviating signal, the last pattern dot), the Mind value, the active nav pill and the active period tab (selection = now), and *your mark* (a race), with `app-on-accent` text on pills. Up and down are both yellow. Never a button, a verdict or decoration.
- **Web and brand surfaces:** ground `web-ground`, body text `web-text-2`, captions `web-muted`. `mint` is the brand's own colour: primary CTA pill and kickers only, never inside app data.
- **Signal Field** colours (`sf-*`) are light in an illustration, never a surface or text colour.

## Type

- App: `ui` (Inter) for everything, `numbers` (Inter Display) for the hero number (`app-number`, tracking −4.5). Use the `App UI` styles as named; don't invent sizes.
- Web: `display` (Instrument Serif) for headlines with **one key word in italic** (`web-h1`, `web-statement`), Inter for text (`web-body`, `web-kicker` uppercase in `mint`, `web-note`).
- Decks (PowerPoint on SharePoint): Cambria Italic covers, Cambria headlines, Manrope body. App screens inside decks keep Inter.

## Shape, space, surfaces

- Large cards and photos: `radius-card`. The app hero card is an iOS continuous corner, superellipse `radius-hero-squircle` (110), n 4.2. Smaller cards `radius-card-small`, pills `radius-pill`.
- App canvas is 390 × 844 pt: side inset `space-screen`, card content inset `space-card`, then `space-card-gap`, `space-row-gap`, `space-nav-gap` down the screen.
- Web is airy: `space-web-section` vertical, `space-web-gutter` sides, no hairlines between sections; section head = kicker → serif title with one italic word → light subhead.
- App screens carry faint mono grain and a soft violet background glow; both are applied in rendering, not in components. App screens have no status bar.

## Logo

Use the files in **Logos**; never redraw the mark. Default is `nexus-horizontal`; `nexus-slogan` carries *Hear your mind.* as a tagline under the wordmark (cap height 0.62× the name, on its left edge). On light grounds the mark is drawn 5 % heavier (optical compensation, already in the files). White on dark, navy (`web-ground`) on light, never yellow, never on a gradient busier than the hero card. Clear space: one mark height. The mark is parametric (Nexus Mark Lab); its parameters live in the brain, status working.

## Photography

Close, warm, editorial skin-and-metal crops with the neckpiece in frame and both ends visible; dark grounds, controlled light, no gadget clichés. Silver for Restore and Improve heroes, black for Optimize. See **Photography**.

## Illustration

**Signal Field** is data, not decoration: use it only where a state is being shown. Five example states ship with the engine. Stills for decks and ads come from its `toPNG`.

## Components

Seven layouts, one grammar. **Today** (`Screen` layout *hero*, scrolls): `HeroCard` with the Signal Field and `ListeningPill`, `TotalRow`, one lift (`OneThingRow` or `LongViewRow`), then `InOneLine` and `ThroughDayCard`. **Open view** (*day*): `DayView` — the field across the top, the serif number, `SignalTrends`, the same `ThroughDayCard`, the readings as a list. **The one thing, done** (*record*): `RecordCard`, `EffectTiles`. **Over time** (*overtime*): `Tabs`, `OverTimeCard`, `PatternCard`, `SignalTiles`. **A signal opened** (*signal*): `SignalCard`, `OthersStrip`. **You** (*you*): `ProfileHeader`, `ReferenceRow`, `FactTiles`, `PrivacyRow`, `InsightPanel`, `DeviceCard`, `ContactRow`. **Week** (v17 reference): `WeekCard`, `PlainRow`, `InfoTiles`. Every secondary card is a `Panel` (24 pt side padding, kicker 30 pt from the top, meta line right); `Nav` sits on a scrim at the foot of every tab. They draw SVG on the 390 × 844 canvas (taller when the tab scrolls) from screen data (`screens/data/<id>.json` in the brain); a new screen is a recipe plus data, never a new drawing. The five signals carry their own glyphs (`SignalIcon`).

## Iconography

There is no icon set. The UI uses three glyphs set in Inter: `+` (in the primary pill), `›` (row disclosure) and `·` (separator), plus two small drawn icons in the Week tiles (a read: four vertical lines; signal strength: four rising bars), always in text colour, never accent. The only mark is the logo mark.
