# 0002 — ESLint stays local-only, never in CI

- **Status:** accepted
- **Date:** 2026-12-17

## Context

The BLUEPRINT forbids third-party packages in the runtime app, and the deploy rsyncs `src/` only, so dev tooling can never reach the published site. Prettier already set the devDependencies precedent.

## Decision

ESLint (flat config, `js.configs.recommended`, `eslint.config.mjs`) is a local-only lint step: `npm run lint` and `npm run lint:fix`, documented in CONTRIBUTING.md and the release checklist. CI must intentionally not run lint.

## Alternatives

- Run lint in CI — rejected: the user approved the local-only policy on 2026-12-17.
- No linter at all — rejected: style errors would go uncaught.

## Consequences

- The "no third-party packages" constraint scopes to runtime app code; devDependencies are allowed.
- Lint findings surface only in local runs; CI remains the gate for tests, formatting, and CODEBASE sync.
