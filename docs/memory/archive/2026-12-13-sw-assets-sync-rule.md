---
topic: 'Service worker ASSETS sync rule'
importance: high
category: fact
tags: [service-worker, pwa, assets, cache, tests]
created: 2026-12-13T17:20:39Z
model: kompis/qwen4-35b-a3b-ud-q4_k_xl
---

Every file under `src/` must be listed in the `ASSETS` array in `src/sw.js`;
the exceptions are `sw.js` itself and `sitemap.xml` (neither is a runtime
asset). An exhaustive two-way check in `tests/sw.test.mjs` enforces this
automatically: the suite fails when a shipped file is missing from ASSETS or
an entry points at a deleted file. CI runs the suite on every push, so a
forgotten update breaks the build instead of silently shipping an offline-uncached file.
