# Accessibility and keyboard flows

Gates: `pnpm -F web axe all` (axe-core, WCAG 2.2 AA + best practice, 0 serious/critical) on landing, login, Studio
(after a generation), build view, brand book and the ChatGPT page; `pnpm -F web lhci all` (LCP ≤ 2.5 s, CLS ≤ 0.1,
TBT ≤ 200 ms).

## Keyboard flows

- **Landing → build**: Tab to the URL field, type, Enter or Tab to *Build the brain*. A skip link (`Skip to content`)
  is the first focusable element on every page.
- **Build view**: live region (`aria-live="polite"`) announces the agent lines; when done, *Open the brand book* is
  focusable.
- **Brand book**: each section is a landmark with a heading; *Correct* buttons open an inline form (input + Save +
  Cancel); open points have their own *Correct*; the deletion form is a labelled form at the end.
- **Studio**: brains, templates, formats, languages, channels, layout variants, image and crop options are toggle
  buttons (`aria-pressed`) inside labelled fieldsets; the variant cards are buttons; editor fields are labelled with
  live counters; *Export* is a link when allowed and a disabled button with a title when the checker blocks.
- **Login**: labelled e-mail field, Enter submits; the development magic link is a normal link.

## Motion

One signature effect per view (the border beam on the working card). Durations come from the motion tokens
(110–400 ms); `prefers-reduced-motion` turns every animation off: the beam becomes a static accent outline, the orbs a
dot, the URL ripple is not played.
