---
topic: 'Coverage script is local-only with Node built-in thresholds'
importance: medium
category: decision
tags: [coverage, testing, tooling, node]
created: 2026-12-17T19:39:30Z
model: kompis/qwen3.8-flash-next-unsloth-ud-q3_k_xl
---

User approved `npm run coverage` (2026-12-17): `node --experimental-test-coverage
--test-coverage-include-all` with floors lines=65, branches=75, functions=80
against the current 67.08/75.59/80.43 aggregate. Local only — CI must not run
coverage, mirroring the ESLint policy. Live-API probes are excluded
structurally: they are not registered in `tests/run.mjs`, so they never run
and never appear in the report. Do not add `--test-coverage-exclude` flags:
any explicit exclude replaces Node's built-in test-file exclusion, so the
reported aggregate always shifts (verified: `exclude='tests/**'` gives
66.79 lines) and a pattern that misses test files lists them fully executed
and inflates line coverage (~81). Either way thresholds stop being comparable
across runs.
