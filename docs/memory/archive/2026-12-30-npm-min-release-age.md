---
topic: 'npm hides fresh versions: min-release-age filter, not registry cutoff'
importance: high
category: warning
tags: [npm, supply-chain, min-release-age, install, pinning]
created: 2026-12-30T18:18:22Z
model: kompis/qwen4-35b-a3b-ud-q4_k_xl
---

`~/.npmrc` sets `min-release-age=7`: npm refuses to resolve versions published less than 7 days old, so `npm update` and `npm audit fix` can silently stop on a vulnerable version (2026-12-30: minimatch stopped at 11.0.22 while the advisory fix 11.0.25 was 5 days old). The registry itself serves current versions — verify with `npm view <pkg> time --json`. Override per command with `npm_config_min_release_age=0 npm update <pkg>`. A 2026-12-17 ETARGET ("date before 10.12.2026") matches the same 7-day window, so treat date-based install failures as this filter first. Keep exact pins in `package.json` per RULES 23.
