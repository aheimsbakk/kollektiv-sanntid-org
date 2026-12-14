---
topic: 'Entur rail-replacement quay: sentinel NSR:Quay:1 with empty publicCode'
importance: medium
category: fact
tags: [entur, quay, rail-replacement, platform-label]
created: 2026-12-13T00:59:45Z
model: kompis/qwen4-35b-a3b-ud-q4_k_xl
---

Entur Journey Planner returns the sentinel quay `NSR:Quay:1` for
rail-replacement services: `publicCode` is the empty string, `description`
is null, and its stop place is a separate one near the station — "Oslo S
Trelastgata" (`NSR:StopPlace:2`) at Oslo S, while regular trains reference
the station's own quays (e.g. `NSR:Quay:557`, publicCode "13", stop place
`NSR:StopPlace:337`). No per-service platform data and no situations text
exist for these calls; the only reliable signal is
`serviceJourney.transportSubmode: "railReplacementBus"`. The platform cell
falls back to the stop place name minus the board station prefix
(`src/ui/platform-label.js`; BLUEPRINT platform-cell rule). Discovered
2026-12-13 via live API probe.
