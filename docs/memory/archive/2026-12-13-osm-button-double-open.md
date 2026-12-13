---
topic: 'OSM map button double-open fixed: noopener makes window.open always return null'
importance: high
category: warning
tags: [osm-button, popup, window-open, noopener]
created: 2026-12-13T00:15:40Z
model: kompis/qwen4-35b-a3b-ud-q4_k_xl
---

`src/ui/osm-button.js` called `window.open(url, '_blank', 'noopener,noreferrer')`
and treated a null return as "pop-up blocked", falling back to
`window.location.href = url`. Per spec, `noopener` forces a null return even
when the tab opened successfully (verified in headless Chromium 2026-12-13),
so every click both opened a new tab and navigated the board tab to the map.
Fixed 2026-12-13: the same-tab fallback is removed; the button opens a new
tab only, matching BLUEPRINT line 207. The regression test
`tests/osm-button.test.mjs` now models the real noopener contract (null
return) and asserts the board tab is never navigated. Any future change must
not use the `window.open` return value to detect pop-up blocking while
`noopener` is in the feature list.
