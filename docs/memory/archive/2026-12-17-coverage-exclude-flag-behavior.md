---
topic: 'Coverage script is local-only with Node built-in thresholds'
importance: medium
category: decision
tags: [coverage, testing, tooling, node, check-script]
created: 2026-12-17T20:55:04Z
model: kompis/qwen3.8-flash-next-unsloth-ud-q3_k_xl
---

User approved `npm run coverage` (2026-12-17): `node --experimental-test-coverage
--test-coverage-include-all` with floors lines=65, branches=75, functions=80
against the current 67.08/75.59/80.43 aggregate. Local only — CI must not run
coverage. `npm run check` (`lint && coverage`) is the single local gate;
`npm test` must stay suite-only because CI calls it. Do not wire lint or
coverage into `npm test`, the suite runner, or CI. Live-API probes are
excluded structurally: they are not registered in `tests/run.mjs`. Do not add
`--test-coverage-exclude` flags: any explicit exclude replaces Node's
built-in test-file exclusion, so the aggregate always shifts (verified:
`exclude='tests/**'` gives 66.79 lines; a pattern that misses test files
inflates lines to ~81) and thresholds stop being comparable.
