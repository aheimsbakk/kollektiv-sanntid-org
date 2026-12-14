---
topic: 'gps-dropdown destroy leaves a pending geolocation fallback timer'
importance: medium
category: fact
tags: [gps-dropdown, teardown, known-issue]
created: 2026-12-12T21:07:21Z
model: kompis/qwen4-35b-a3b-ud-q4_k_xl
---

`container.destroy()` in `src/ui/gps-dropdown.js` removes document
listeners and clears the stops map, but it does not clear the
`geoFallbackId` setTimeout armed when a GPS search starts. Destroying the
dropdown while a search is in flight can let the fallback handler run
against released DOM references. Found during the 2026-12-12 code audit
and explicitly scoped out of the 1.43.0 fix batch; still unfixed.
