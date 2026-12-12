---
topic: 'fetchDepartures variant memory is shared across test suites'
importance: high
category: warning
tags: [tests, entur, variant-memory, test-ordering]
created: 2026-12-12T21:07:21Z
model: kompis/qwen4-35b-a3b-ud-q4_k_xl
---

`src/entur/departures.js` keeps the last successful query variant in
module-level state, and `tests/run.mjs` shares one module graph across all
suites, so that state leaks between them. `tests/entur.fetch.test.mjs`
deliberately ends with the memory pointing at an EXTENDED variant
(`ext-enum-array-upper`) so the later `entur.modes`, `entur.query.line`,
and `entur.autocomplete.blindern` suites still see the query shapes they
assert on; `tests/fetch-loop.test.mjs` test 4 accepts only the base
no-filter variant, so it forces a walk regardless of prior state. When
adding or reordering suites that call `fetchDepartures`, keep these
invariants or the runner fails in a way that looks like a code regression.
