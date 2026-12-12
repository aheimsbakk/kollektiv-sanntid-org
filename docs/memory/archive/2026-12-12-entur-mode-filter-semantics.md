---
topic: 'Entur mode filter and cancellation semantics'
importance: high
category: fact
tags: [entur, mode-filter, rail-replacement, parser]
created: 2026-12-12T23:52:48Z
model: kompis/qwen4-35b-a3b-ud-q4_k_xl
---

Entur's `whiteListedModes` matches `serviceJourney.transportMode` — the
operating vehicle. Rail-replacement services report `bus` there (submode
`railReplacementBus`) while `journeyPattern.line.transportMode` stays `rail`.
The app parser must resolve the service mode before the line mode, or board
icons and the mode filter disagree (fixed in 1.44.1). Cancelled calls can
carry `cancellation: true` with empty situation arrays at the call,
serviceJourney, and stopPlace levels — the flag is the only signal; there is
no reason text to render.
