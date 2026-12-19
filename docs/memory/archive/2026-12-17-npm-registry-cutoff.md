---
topic: 'npm registry excludes versions published after its cutoff date'
importance: medium
category: warning
tags: [npm, registry, versions, install]
created: 2026-12-17T19:09:44Z
model: kompis/qwen4-35b-a3b-ud-q4_k_xl
---

`npm install` fails with ETARGET ("No matching version found ... with a date
before 10.12.2026") for package versions published after the registry cutoff.
Observed 2026-12-17: eslint@10.17.0 unavailable, eslint@10.16.0 installs fine.
When pinning a dependency, list publish dates with `npm view <pkg> time --json`,
pick the newest version published before the cutoff, and install with
`--save-exact`.
