# Slide / deck · `slide`

Slides for a talk, pitch or update.

- **Format:** 16:9. Preferred output: Claude Slides artifact (exports .pptx and PDF); .pptx only when asked.
- **Inputs (on top of the brief):** Outline (title + one message per slide), audience, length.
- **Output:** Slides artifact link, or .pptx.

## Generic QA
- One message per slide.
- Uses client deck fonts and colours only.
- Screens shown in a deck come from the mobile-screen kit.

Client rules are checked on top: `clients/<client>/brand/principles.md` → `qa-rules`.
