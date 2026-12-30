# Contributing

This file covers development work: setup, commands, scripts, tests, and the
release steps. For what the app does and how to use it, see `README.md`.

## What you need

- Node.js 20.19 or newer. The test suite uses the built-in `node:test` runner
  and `AbortSignal.timeout`; ESLint 10 requires Node 20.19+, 22.13+, or 24+.
- No build step and no runtime dependencies. Dev dependencies: `prettier`
  (formatting) and `eslint` with `@eslint/js` and `globals` (local linting).

## Set up

1. Install dev dependencies:

   ```sh
   npm ci
   ```

2. Optional — enable the commit checks:

   ```sh
   git config core.hooksPath .githooks
   ```

## Run the app locally

Serve `src/` over HTTP. Service workers do not work from `file://` URLs.

```sh
./scripts/serve-src.sh 8000
# then open http://localhost:8000
```

Any static server works. If you serve the repository root instead of `src/`,
open `http://localhost:8000/src/`.

## Commands

| Command                | What it does                                      |
| ---------------------- | ------------------------------------------------- |
| `npm test`             | Runs the test suite (`tests/run.mjs`)             |
| `npm run coverage`     | Test suite with coverage report and thresholds    |
| `npm run lint`         | Runs ESLint over `src/`, `tests/`, and the config |
| `npm run lint:fix`     | Fixes autofixable ESLint problems                 |
| `npm run format`       | Formats `src/**` and `tests/**` with Prettier     |
| `npm run format:check` | Fails if any formatted file is out of date        |

Linting and coverage are local steps only: CI runs neither, and the deploy
publishes `src/` alone, so no dev tooling reaches the deployed version.

`npm run coverage` uses Node's built-in V8 coverage (no extra dependency)
and fails below its minimum thresholds — 65% lines, 75% branches, 80%
functions — which lock in the current level; raise them as coverage
improves. `--test-coverage-include-all` lists files no suite loads at 0%,
so the boot and wiring layer shows as uncovered. The four live-API probes
are excluded by design: they are not registered in `tests/run.mjs`, so they
never run and never appear in the report. Do not add
`--test-coverage-exclude` flags — Node then lists every test file in the
report, which shifts the aggregate and breaks threshold comparability.

## Repository scripts

| Script                            | Purpose                                                                                                             | Usage                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `scripts/serve-src.sh`            | Serves `src/` over HTTP; tries python3, python, then node                                                           | `./scripts/serve-src.sh [port]` (default 8000)                    |
| `scripts/bump-version.sh`         | Bumps `VERSION` in `src/config.js`, `src/sw.js`, `package.json`; sets `<lastmod>` in `src/sitemap.xml` to today     | `./scripts/bump-version.sh [major\|minor\|patch]` (default patch) |
| `scripts/validate-changelog.sh`   | Checks that the newest `CHANGELOG.md` entry has the required header, metadata bullets, and category headings        | `./scripts/validate-changelog.sh [file]` (default `CHANGELOG.md`) |
| `scripts/verify-codebase-sync.sh` | Two-way check between `CODEBASE.md` and the repository: documented paths exist, and repository files are documented | `./scripts/verify-codebase-sync.sh`                               |

The script reports two problem kinds:

- `MISSING: <path>` — `CODEBASE.md` names a path that is not on disk.
- `UNLISTED: <file>` — a file in the repository is not named anywhere in
  `CODEBASE.md`. This covers tracked files and new files that git does not
  ignore, so a file added in the current session is caught before it is
  committed.

Paths are read both from tables and from the annotated directory tree, so a
tree entry counts as documentation. Folders that change without a code change
are mapped as a whole and skipped file by file. That list lives in
`FOLDER_LEVEL` at the top of the script:

| Folder                | Why it is mapped as a folder                |
| --------------------- | ------------------------------------------- |
| `.opencode/agents`    | Replaced wholesale by `.opencode/update.sh` |
| `.opencode/skills`    | Replaced wholesale by `.opencode/update.sh` |
| `docs/entur-apis`     | Third-party API reference material          |
| `docs/openstreetmap`  | Third-party reference material              |
| `docs/pwa`            | Third-party reference material              |
| `docs/memory/archive` | One dated file per saved memory             |

Add a folder to `FOLDER_LEVEL` only when its contents genuinely carry no
per-file meaning for the code. Application and test folders are never exempt.

`tests/codebase-sync.test.mjs` runs the script against both this repository and
fixture folders, so a regression in either direction fails `npm test`.

## Git hooks

`.githooks/pre-commit` runs two checks:

1. `scripts/validate-changelog.sh` — only when `CHANGELOG.md` is staged.
2. `scripts/verify-codebase-sync.sh` — on every commit.

The hook directory is not active until you run
`git config core.hooksPath .githooks`. To skip a hook for one commit, use
`git commit --no-verify`.

## Tests

Run the suite:

```sh
npm test
```

Rules:

- **Hermetic.** No network calls and no browser. Replace `fetch`, `document`,
  `localStorage`, and `navigator` with stubs inside the test file. Two suites
  are deliberately outside the suite list because they call the live Entur API:
  `tests/entur.norwegian.real.test.mjs` and
  `tests/entur.storen.autocomplete.test.mjs`. Run them by hand with
  `node tests/<file>`.
- **Register every new suite.** `tests/run.mjs` holds an explicit `suites` list
  and does not scan the folder. A test file that is not in the list never runs.
- **Suites load one at a time.** `tests/run.mjs` awaits a dynamic `import()` per
  suite. Several suites install global stubs, and static imports let those
  suspensions interleave, so one suite can resume after another has replaced
  the globals it depends on.
- **Assert against real modules.** Import the function under test instead of
  re-implementing it in the test file, and read limits such as the favorites cap
  from `DEFAULTS` in `src/config.js` rather than hardcoding a number.
- **Set `process.exitCode`, never `process.exit()`.** Calling `process.exit()`
  in a suite kills the run and silently skips every suite that has not finished.

## Documentation workflow

- Change `BLUEPRINT.md` (architecture, contracts, schemas) before writing code
  for a feature or architecture change.
- Change `CODEBASE.md` (paths, mappings) with the code that changes files.
  Remove entries for deleted files in the same commit.
- Run `scripts/verify-codebase-sync.sh` before you finish.
- `README.md` holds user-facing content only. Setup, commands, scripts, and
  contribution steps belong here.
- When adding or renaming a transport mode, update five places: `src/config.js`
  (mode lists and emoji), `src/i18n/translations.js` (labels in 12 languages),
  `src/entur/modes.js` (mode map), `README.md` (intro, icon list, settings
  list), and the meta description and keywords in `src/index.html`. No test
  covers the last two; diff them against `ALL_TRANSPORT_MODES` before shipping.

## Changelog entry format

Every release entry in `CHANGELOG.md` has this shape:

```markdown
## [1.41.0] - 2026-11-24

- **why:** <one sentence on the reason for the change>
- **model:** <model id used for the work>
- **tags:** <comma-separated keywords>

### Added

### Changed

### Fixed
```

`scripts/validate-changelog.sh` enforces the header pattern, the three metadata
bullets, and at least one category heading in the newest entry.

## Release checklist

1. Add the `CHANGELOG.md` entry and run `./scripts/validate-changelog.sh`.
2. If you added, renamed, or deleted a file under `src/`, update the `ASSETS`
   array in `src/sw.js`. Missing entries mean the file is not cached offline.
   `sw.js` itself and `sitemap.xml` are not listed in `ASSETS`.
3. Bump the version: `./scripts/bump-version.sh patch|minor|major`. This also
   sets `<lastmod>` in `src/sitemap.xml` to the release date.
4. Run `npm test`, `npm run lint`, `npm run format:check`, and
   `./scripts/verify-codebase-sync.sh`. All four must pass.
5. Merge to `main`. `static.yml` publishes `src/` to GitHub Pages.

## CI/CD workflows

GitHub Actions workflows in `.github/workflows/`:

| Workflow file            | Trigger                                  | What it does                                                                                                                                                                     |
| ------------------------ | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`                 | Pull request, push to `main`, manual run | Runs `npm ci`, the test suite, the formatting check, and the CODEBASE sync check                                                                                                 |
| `static.yml`             | Push to `main`, manual run               | Publishes the production site to the Pages branch. Pre-commit checks abort on an empty source tree or zero-byte files; a rejected push is rebased and retried up to three times. |
| `pr-preview.yml`         | PR opened or updated                     | Builds a per-pull-request preview of the site                                                                                                                                    |
| `pr-preview-cleanup.yml` | PR closed                                | Removes that pull request's preview                                                                                                                                              |
| `pr-preview-gc.yml`      | Weekly schedule, manual run              | Deletes stale previews older than their pull request                                                                                                                             |
