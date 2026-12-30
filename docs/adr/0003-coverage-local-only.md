# 0003 — Coverage runs locally with Node built-in thresholds

- **Status:** accepted
- **Date:** 2026-12-17

## Context

The suite needs regression floors for coverage without new dependencies; Node's built-in test coverage provides thresholds natively. Live-API probes are not registered in `tests/run.mjs`, so they never run in the suite.

## Decision

`npm run coverage` runs the suite with Node built-in coverage at floors lines=65, branches=75, functions=80 (approved 2026-12-17, set against the then-current 67.08/75.59/80.43 aggregate). Coverage is local-only; CI must not run it, mirroring the ESLint policy. Do not add `--test-coverage-exclude` flags.

## Alternatives

- Add `--test-coverage-exclude` flags — rejected: verified that any explicit exclude replaces Node's built-in test-file exclusion and shifts the reported aggregate (`exclude='tests/**'` gives 66.79 lines); a pattern that misses test files lists them fully executed and inflates line coverage (~81). Either way thresholds stop being comparable across runs.
- Run coverage in CI — rejected: mirrors the local-only ESLint policy.

## Consequences

- Thresholds stay comparable across runs only while no exclude flag is added.
- Live-API probes are excluded structurally: not registered in `tests/run.mjs`, so they never run and never appear in the report.
