# Newsletter / email · `newsletter`

An email for customers, testers or investors.

- **Format:** 600 px wide, single column, HTML email (table layout, inline CSS), plus a plain-text version.
- **Inputs (on top of the brief):** Subject, preheader, sections, CTA, list (who receives it).
- **Output:** HTML file + plain text + a rendered PNG preview.

## Generic QA
- Works without images (alt text, live text).
- Subject ≤ 50 characters, preheader ≤ 90.
- One primary CTA.

Client rules are checked on top: `clients/<client>/brand/principles.md` → `qa-rules`.
