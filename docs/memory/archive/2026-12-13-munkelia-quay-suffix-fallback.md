---
topic: 'Munkelia bus quay: empty publicCode + stop place suffix T'
importance: medium
category: fact
tags: [entur, quay, platform-label, munkelia]
created: 2026-12-13T16:13:20Z
model: kompis/qwen4-35b-a3b-ud-q4_k_xl
---

The bus quays at the Munkelia metro stop (NSR:Quay:10670, NSR:Quay:10671)
return `publicCode: ""` and stop place name "Munkelia T" — the trailing "T"
is a stop-name suffix, not a platform code. `resolvePlatformText` therefore
suppresses fallback remainders shorter than two characters
(`MIN_FALLBACK_LENGTH` in `src/ui/platform-label.js`), so these quays render
an empty platform cell. Metro quays at the same stop carry real codes
("1", "2") and are unaffected.
