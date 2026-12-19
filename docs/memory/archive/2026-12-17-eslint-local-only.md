---
topic: 'ESLint is local-only linting, never CI or deploy'
importance: high
category: decision
tags: [lint, eslint, ci, tooling, devdeps]
created: 2026-12-17T19:09:44Z
model: kompis/qwen4-35b-a3b-ud-q4_k_xl
---

User approved ESLint (flat config, `js.configs.recommended`) as a local-only
lint step on 2026-12-17: `npm run lint` / `npm run lint:fix`, config in
`eslint.config.mjs`, documented in CONTRIBUTING.md and the release checklist.
CI must intentionally NOT run lint. The BLUEPRINT "no third-party packages"
constraint scopes to runtime app code; devDependencies are allowed (prettier
precedent), and the deploy rsyncs `src/` only, so lint tooling can never reach
the published site.
