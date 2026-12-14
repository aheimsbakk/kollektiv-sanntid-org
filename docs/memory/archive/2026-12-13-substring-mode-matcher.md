---
topic: 'Substring mode matcher needs future rework'
importance: high
category: warning
tags: [entur, mode-mapper, substring, false-positive, tech-debt]
created: 2026-12-13T18:29:57Z
model: z-ai/glm-5.3-flash
---

`mapTokenToCanonical` (src/entur/modes.js) matches tokens with
`lower.includes(key)`, a design untouched since mode detection was first
written in commit c21e42d (2026-02-14) and never deliberately chosen. The
deep scan in `detectModeFromRaw` re-implements the same substring loop over
the whole API response tree — free text like a destination "Bergensgata via
Buskerud" resolves to mode 'bus' and feeds the client-side filter at
src/entur/departures.js:133. Future work: match exact enum values first,
and restrict the raw scan to keys matching /mode|category/i so free text
can never set the mode; the explicit trolleybus/monorail/funicular entries
were added so that refactor causes no regression. The short 'lift' key
(added 2026-12-13 for the cableway family) is a new small false-positive
surface in the deep scan.
