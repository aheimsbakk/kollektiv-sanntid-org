---
topic: 'New transport mode must update user-facing summaries'
importance: medium
category: warning
tags: [docs, readme, transport-modes, release]
created: 2026-12-17T17:46:44Z
model: kompis/qwen3.8-flash-next-unsloth-ud-q3_k_xl
---

A new transport mode touches five places: `src/config.js` (lists + emoji),
`src/i18n/translations.js` (12 labels), the mode map in `src/entur/modes.js`,
and two user-facing summaries that no test covers — `README.md` (intro, icon
list, settings list) and the meta description and keywords in `src/index.html`.
Release 1.45.0 added `cableway` with the first three and left the last two at
six modes. When adding or renaming a mode, diff those two files against
`ALL_TRANSPORT_MODES` before shipping.
