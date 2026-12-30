# Changelog

## [1.45.7] - 2026-12-30

- **why:** Dependabot alert 1 flagged a moderate minimatch advisory in the dev tree, and the bump script had let the lockfile version field drift across three releases
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** deps, security, tooling

### Fixed

- `package-lock.json`: minimatch 11.0.12 → 11.0.31 clears GHSA-p9q2-3w37-w9wr (moderate, superlinear CPU DoS in mergeRows); transitives `@isaacs/nonrecursive-glob-match` and `brace-expansion` moved within their declared ranges

### Changed

- `scripts/bump-version.sh`: syncs the two root `version` fields in `package-lock.json`; the lockfile had drifted to 1.45.2 while `package.json` reached 1.45.5
- `CONTRIBUTING.md`, `CODEBASE.md`: script descriptions mention the lockfile sync
- `docs/memory/`: replaced the npm registry-cutoff entry with the verified `min-release-age` mechanism that blocked the fix version

## [1.45.6] - 2026-12-30

- **why:** The memory store held decisions and doc-owned facts; the updated memory skill routes them to the documents that own them, so the store keeps preferences and short-lived context only
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** memory, adr, docs, governance

### Added

- `docs/adr/`: decision records with an index; ADR-0001 (departure time cell), ADR-0002 (ESLint local-only), and ADR-0003 (local-only coverage) replace the three retired `decision` memory entries
- `CONTRIBUTING.md`: transport-mode checklist — a mode change touches `src/config.js`, `src/i18n/translations.js`, `src/entur/modes.js`, `README.md`, and the `src/index.html` meta tags; no test covers the last two

### Changed

- `.opencode/skills/memory/SKILL.md`: routes new facts to the owning document, records decisions as ADRs, and retires the `decision` category
- `.opencode/agents/vibe.md`: the subagent deny permission is back
- `BLUEPRINT.md`: the departure payload notes that a cancellation can arrive as a bare flag with empty situations
- `CODEBASE.md`, `scripts/bump-version.sh`, `docs/memory/INDEX.md`: map `docs/adr/`, drop stale memory references, and list the four remaining entries

### Removed

- `docs/memory/archive/`: 11 entries deleted — three decisions moved to `docs/adr/`; eight deleted after verifying their content in CONTRIBUTING.md, BLUEPRINT.md, README.md, and the enforcing tests

## [1.45.5] - 2026-12-19

- **why:** Three UI modules exceeded the 300-line split limit and each mixed two responsibilities; the split keeps every file focused
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** refactor, ui, module-split

### Changed

- `src/ui/share-button.js`: the URL codec moved to `src/ui/share-code.js`; the button module re-exports `encodeSettings`/`decodeSettings` so existing callers keep working
- `src/ui/options/index.js`: field event wiring (clamp, Enter/blur/focus/change) moved to `src/ui/options/field-events.js`
- `src/ui/gps-dropdown.js`: dropdown node builders moved to `src/ui/gps-dropdown-items.js`
- `src/sw.js`: the three new modules added to the offline cache ASSETS list
- `CODEBASE.md`: tree, mapping tables, and dependency graph updated for the new modules

## [1.45.4] - 2026-12-19

- **why:** A compliance audit found governance changes left uncommitted in the working tree: a new self-contained references rule, additions to the verification and cleanup rules, and the removal of the subagent deny in the vibe agent config
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** rules, agents, governance

### Added

- `.opencode/RULES.md` rule 29: committed text must not cite task-local shorthand; state intent in plain language and cite durable records only as a supplement

### Changed

- `.opencode/RULES.md`: rule 19 now greps changed files for shorthand markers before completion; rule 20 requires rewriting dangling references before deleting a planning artifact; the conflict-resolution order names the full "Workflow & Scoping (I)" section
- `.opencode/agents/vibe.md`: removed the subagent deny permission

## [1.45.3] - 2026-12-17

- **why:** The repo had no linter; correctness slips like unused variables and swallowed error objects reached review. Lint and coverage are local steps by policy — CI and the deploy stay untouched
- **model:** kompis/qwen3.8-flash-next-unsloth-ud-q3_k_xl
- **tags:** tooling, eslint, coverage, lint

### Added

- `eslint.config.mjs`: ESLint 10 flat config — `js.configs.recommended` with scoped globals for browser `src/`, the classic `theme-bootstrap.js` script, the `src/sw.js` worker scope, and Node-plus-browser stubs in `tests/`
- `package.json` scripts: `lint` and `lint:fix` (lints all 48 `src/` files, all 48 `tests/` files, and the config itself), `coverage` (Node built-in V8 coverage; floors 65% lines, 75% branches, 80% functions against the current 67.08/75.59/80.43)
- Dev dependencies, exact pins: `eslint@10.16.0`, `@eslint/js@10.0.1`, `globals@17.15.0`
- Memory entries for the local-only lint policy, the npm registry version cutoff, and the coverage threshold decisions

### Changed

- `src/`, `tests/`: removed unused imports, catch bindings, and function parameters flagged by ESLint; behavior unchanged
- `src/entur/http.js`: the JSON parse `SyntaxError` now sets `cause`, so the original error survives for diagnostics
- `CONTRIBUTING.md`: documents the new commands, the local-only policy, the Node 20.19+ requirement from ESLint 10, and lint in the release checklist

## [1.45.2] - 2026-12-17

- **why:** Release 1.45.0 added the `cableway` mode but left the user-facing summaries listing six modes; README and the entry document metadata now cover all seven
- **model:** kompis/qwen3.8-flash-next-unsloth-ud-q3_k_xl
- **tags:** docs, readme, seo, transport-modes

### Added

- `README.md`: `🚡 Cableway (Taubane)` in the settings list, 🚡 in the transport icon list, "cableways" in the intro sentence
- `docs/memory/archive/2026-12-17-user-facing-mode-list-checklist.md`: the five places a transport mode change must touch, including the two summaries no test covers; indexed in `docs/memory/INDEX.md`

### Changed

- `README.md`: the mode list now pairs each English app label with its Norwegian name (`Bus (Buss)` … `Cableway (Taubane)`); the Water, Coach and Cableway clarifiers moved into a sentence below the list
- `README.md`: the share-link section lists the stop ID and station coordinates the link carries, and states the coordinates belong to the station, not the user
- `src/index.html`: meta description mentions cableway; keywords add `coach`, `cableway`, `funicular`

### Fixed

- `README.md`: typo in the realtime indicator line — "red solit dot" → "red solid dot"

## [1.45.1] - 2026-12-14

- **why:** Publishes to the Pages branch occasionally committed zero-byte files to gh-pages; the deploy step now rejects that state before it can be committed
- **model:** kompis/qwen3.8-flash-next-iq3_s
- **tags:** ci, gh-pages, deploy, hardening

### Changed

- `.github/workflows/static.yml`: the deploy step runs `set -euo pipefail`, aborts when the checkout of `src/` contains no files (an empty source tree with `rsync --delete` would wipe the live site), and aborts before `git commit` when the synced tree holds any zero-byte file outside `pr-*/` preview folders
- `.github/workflows/static.yml`: a rejected `git push` (a concurrent PR-preview publish landing first) is now rebased onto the latest Pages branch head and retried up to three times, then fails with a `::error::` annotation instead of losing the deploy
- `BLUEPRINT.md` and `CONTRIBUTING.md` document the publish-step validation rules

## [1.45.0] - 2026-12-13

- **why:** Funicular, cableway and lift departures fell through to the raw text scan, classified as null and were silently dropped whenever a mode filter was active; they are now one selectable user-facing mode
- **model:** z-ai/glm-5.3-flash
- **tags:** entur, mode-mapper, cableway, i18n, gps

### Added

- Combined aerial mode `cableway` covering the API enum values `cableway`, `funicular` and `lift`: explicit entries in `CANONICAL_MODE_MAP` (`src/entur/modes.js`), emoji 🚡 (`src/config.js`, `src/ui/mode-utils.js`), checkbox in the options grid, and labels in all 12 languages (`src/i18n/translations.js`)
- `SERVER_MODE_EXPANSION` (`src/entur/modes.js`) and expansion in `buildVariants` (`src/entur/query.js`): the server-side `whiteListedModes` filter receives all three family members, so filtered and unfiltered responses agree
- Explicit map entries `trolleybus → bus` and `monorail → rail`, previously substring accidents
- `tests/entur.cableway.test.mjs`: canonicalization, emoji, filter expansion, end-to-end parse, GPS extraction; registered in `tests/run.mjs`
- `tests/entur.cableway.real.test.mjs`: manual live-API test against Hafjell Alpinsenter Gondol (10/10 departures classify as `cableway`; bus filter excludes them) and Fløibanen
- Memory entry "Substring mode matcher needs future rework" — the `includes()` matcher dates to the first mode-detection commit and the raw scan still reads free text; exact-match-first and a key-filtered scan are planned follow-ups

### Changed

- `src/entur/gps-search.js`: geocoder venue modes canonicalize through `mapTokenToCanonical` (funicular → cableway); `liftStation` category now maps to `cableway` instead of being skipped
- `src/config.js`: `DEFAULTS.TRANSPORT_MODES`, `ALL_TRANSPORT_MODES`, `MODE_ORDER`, `MODE_GRID` include `cableway`; default favorite link re-encoded with the new mode
- `BLUEPRINT.md`: Mode Mapper and Query Builder sections document the combined mode and the server-filter expansion; `CODEBASE.md` lists the new test files
- `tests/transport-mode-labels.test.mjs` and `tests/share-link.test.mjs` updated to the 7-mode lists

## [1.44.6] - 2026-12-13

- **why:** The service worker precache missed `ui/platform-label.js`, so an installed PWA loaded offline after a release showed a blank board; an exhaustive test now closes that gap class, and documentation drift found in an independent audit is corrected
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** service-worker, pwa, offline, docs

### Fixed

- `src/sw.js`: `./ui/platform-label.js` added to the ASSETS precache list — the module `src/ui/departure.js` imports, and its absence blanked the offline board

### Added

- `tests/sw.test.mjs`: exhaustive two-way ASSETS check replaces the hardcoded six-file list — every file under `src/` must be precached (except `sw.js` and `sitemap.xml`), and ASSETS must not name a deleted file

### Changed

- `BLUEPRINT.md`: geocoder response contracts now match the implementation — flat `lat`/`lon` fields, distance in integer meters, modes as canonical strings; `CODEBASE.md`: tree lists `tests/settings-limits.test.mjs`
- `docs/entur-apis/`: `geocorder-rev.md` renamed to `geocoder-rev.md`, `journyplanner.md` to `journeyplanner.md`; the reference comment in `src/entur/gps-search.js` updated
- Memory entry "Service worker ASSETS sync rule" re-created with today's date; it records that the rule is now test-enforced

## [1.44.5] - 2026-12-13

- **why:** The Munkelia bus quays carry an empty `publicCode` and the stop place name "Munkelia T"; stripping the station name left a bare "T" that read like a platform code
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** platform-label, entur, departures

### Fixed

- The platform name fallback shows nothing when the stripped remainder is a single character: `MIN_FALLBACK_LENGTH` (2) guards the stop-place-name path in `resolvePlatformText`; one-character public codes still show (`src/ui/platform-label.js`)

### Added

- `tests/platform-label.test.mjs`: regression tests — single-character remainder (Munkelia "T") shows nothing, two-or-more-character remainders still show, one-character public codes are unaffected
- `BLUEPRINT.md` platform-cell rule and `README.md` fallback description now state the two-character minimum

## [1.44.4] - 2026-12-13

- **why:** The cancellation strike sat on the wrapper and crossed the whitespace gap and the platform glyphs; the strike range is now declared in the line template instead of derived in code
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** cancelled, departures, template, styling

### Added

- `{strike-open}` / `{strike-close}` placeholders in `DEPARTURE_LINE_TEMPLATE` bound the cancellation strike range; non-cancelled rows render without the markers (`src/config.js`)
- `tests/departure-cancelled-line.test.mjs`: strike-range structure, gap and platform left unstruck, markers never leak into rendered text

### Changed

- The cancellation strike stops at the mode emoji: the line covers the template slice between the markers, while the gap and the platform cell stay dimmed but unstruck (`src/ui/departure.js`, `src/css/departures.css`)

## [1.44.3] - 2026-12-13

- **why:** Rail-replacement services showed a blank platform cell: Entur labels their sentinel quay with an empty `publicCode`, and the board had no fallback
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** platform-label, entur, rail-replacement, departures

### Added

- Platform cell fallback: when the quay has no public code, the cell shows the quay's stop place name with the board station name stripped from its prefix — "Oslo S Trelastgata" on the Oslo S board shows "Trelastgata"; nothing shows when no distinguishing text remains (`src/ui/platform-label.js`, `src/ui/departure.js`)
- The GraphQL query requests `quay.stopPlace.name` and the parser carries it as `quay.stopPlaceName` (`src/entur/query.js`, `src/entur/parser.js`)
- `tests/platform-label.test.mjs`: 19 pure tests covering code priority, comma-core matching, token boundaries, and case-insensitivity; parser quay-normalisation case added to `tests/entur.parse.test.mjs`

## [1.44.2] - 2026-12-13

- **why:** The map button opened the map in a new tab and also navigated the board tab to the map: `window.open` with `noopener` always returns null, and the code treated that as "pop-up blocked"
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** osm-button, popup, window-open, noopener, tests

### Fixed

- The map button opens OpenStreetMap in a new tab only; the board tab is never navigated, restoring the BLUEPRINT contract "External link opened in a new tab" (`src/ui/osm-button.js`)
- Removed the unspecced same-tab fallback that fired on every click, because the `noopener` return value can never signal a blocked pop-up
- Regression tests model the real `noopener` contract — `window.open` returns null even on success — and assert the board tab stays put (`tests/osm-button.test.mjs`)

## [1.44.1] - 2026-12-12

- **why:** An independent audit found the board mislabeled rail-replacement buses as trains, and two CSP maintenance hazards could silently break the theme and the update flow
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** audit-followup, mode-filter, csp, theme, tests

### Fixed

- Rail-replacement services now display and filter as the operating vehicle (bus) instead of the line (train): the parser resolves `serviceJourney.transportMode` first — the same field Entur's `whiteListedModes` filter matches on (`src/entur/parser.js`, `src/entur/query.js`)
- The service-worker update toast can read the new version again: `connect-src` now includes `'self'`, so the sw.js version probe is no longer blocked by CSP (`src/index.html`)
- The client-side mode filter on unfiltered fallback queries matches the parsed mode, unfiltered variants request the mode fields, and the `ext-no-filter` variant now triggers client-side filtering (`src/entur/departures.js`, `src/entur/query.js`)

### Changed

- Mode resolution order: service mode → line mode → legacy journey field → line-code heuristic → recursive scan (`src/entur/parser.js`)
- The theme bootstrap moved from an inline script to an external same-origin file and falls back to the OS preference when `localStorage` is blocked (`src/theme-bootstrap.js`)

### Added

- `tests/csp-policy.test.mjs` guards `connect-src` and rejects inline `<script>` elements, so no CSP hash can go stale
- `tests/theme-bootstrap.test.mjs`, `tests/entur.no-filter.test.mjs`, expanded mode fixtures in `tests/entur.parse.mode.test.mjs`, and the manual live probe `tests/entur.mode-filter.real.test.mjs`

### Removed

- The inline theme script and its CSP hash allowlist entry from `src/index.html`
- The `rawMatchesModes` raw-text scan from `src/entur/departures.js`, replaced by the parsed-mode filter

## [1.44.0] - 2026-12-12

- **why:** Implement the decisions from the 2026-12-12 independent codebase analysis: shared settings bounds, honest refresh signalling, a single settings writer, dropdown accessibility, and removal of dead header-gear code
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** audit-followup, settings, a11y, refactor, docs

### Added

- Shared `SETTINGS_LIMITS` bounds in `src/config.js` (1–100 departures, 20–600 s interval); the options panel, storage loader, and share-link decoder all enforce them (`src/app/settings.js`, `src/ui/options/settings-store.js`, `src/ui/share-button.js`)
- `aria-activedescendant` keyboard highlighting with option ids on the station, GPS, and autocomplete dropdowns; the status chip announces fetch errors through a scoped live region (`src/ui/station-dropdown.js`, `src/ui/gps-dropdown.js`, `src/ui/options/autocomplete-candidates.js`, `src/app/fetch-loop.js`)
- `prefers-reduced-motion` support and `document.documentElement.lang` sync with the UI language (`src/css/base.css`, `src/app.js`, `src/app/handlers.js`)
- Regression suite `tests/settings-limits.test.mjs`; legacy clamping tests in `tests/share-link.test.mjs`

### Changed

- `doRefresh` returns a success flag; scroll-more advances its count only when new data was rendered (`src/app/fetch-loop.js`, `src/app/scroll-more.js`)
- Settings persistence consolidated: `src/app/settings.js` is the sole writer of `departure:settings`; the options panel persists via `onApplySettings`; `src/app/url-import.js` routes language through `setLanguage()`
- GPS dropdown invalidates in-flight geolocation on close and destroy, so late callbacks cannot reopen the dropdown (`src/ui/gps-dropdown.js`)
- `pagehide` teardown now destroys the options panel and the theme media-query listener (`src/app.js`)
- Rewrote `docs/share_url_encoding.md` for the current 5-element format; README first-run station corrected to Oslo S

### Fixed

- Status chip text is only rewritten when it changes, ending per-second DOM churn and screen-reader spam (`src/app/fetch-loop.js`)
- Service worker no longer lists the deleted `src/ui/header.js` in its asset cache — a stale entry would fail the whole install (`src/sw.js`)
- Legacy share links clamp out-of-range values into the shared bounds instead of dropping them
- Empty catch blocks replaced with warnings or feature detection (`src/app/sw-updater.js`, `src/ui/options/panel-lifecycle.js`, and others)

### Removed

- Dead header gear button: `src/ui/header.js`, its wiring in `src/app.js`, and the `.header-controls`/`.header-right` rules (`src/css/header.css`)
- Duplicate settings writer `saveSettings` in `src/ui/options/settings-store.js`

## [1.43.0] - 2026-12-12

- **why:** Code audit found the board could mislead users (false share success, storage crashes), hung network requests could stall the loop, and seven test suites could not fail against the real modules
- **model:** kompis/qwen4-35b-a3b-ud-q4_k_xl
- **tags:** audit, security, network, tests, refactor

### Added

- CI quality gate `.github/workflows/ci.yml`: runs `npm ci`, the test suite, the formatting check, and the CODEBASE sync check on every pull request and push to main
- 10-second client-side timeout on all Entur fetches via `fetchWithTimeout` in `src/entur/http.js`; `HttpError` carries the HTTP status
- Refresh-failure state: the header status chip shows an error after a failed fetch until the next success (`src/app/fetch-loop.js`)
- `stopRefreshLoop()` teardown, called from the `pagehide` handler (`src/app.js`, `src/app/fetch-loop.js`)

### Changed

- Seven test suites now drive the real modules instead of re-implementing logic: fetch-loop, toggle-all, options-autocomplete, sw, sw-api-caching, sw-updater, footer-link
- `fetchDepartures` remembers the last successful query variant and tries it first; network, HTTP, and parse errors fail fast after one request (`src/entur/departures.js`)
- Split three oversized modules: `src/ui/station-storage.js`, `src/app/scroll-more-indicator.js`, `src/ui/options/autocomplete-candidates.js`
- Adopted the updated agentic framework (`AGENTS.md`, `.opencode/agents/vibe.md`) and renamed `scripts/verify_codebase_sync.sh` to `scripts/verify-codebase-sync.sh` to match the kebab-case rule and the framework reference

### Fixed

- Share button no longer shows a false success checkmark: when the clipboard is unavailable or the write fails, a selectable URL box opens (`src/ui/share-button.js`)
- Theme toggle survives blocked localStorage (private browsing) instead of breaking boot (`src/ui/theme-toggle.js`)
- Favorites list reads validate their shape; corrupt entries are filtered instead of crashing (`src/ui/station-storage.js`)
- OSM button opens a new tab with a same-tab fallback, matching the documented behaviour (`src/ui/osm-button.js`)

### Removed

- Dead code: `computeDiff` and `findKey` (`src/ui/ui.js`), `labelForMode` (`src/ui/mode-utils.js`), `CANCELLATION_WRAPPER` (`src/config.js`), the hard-coded GitHub fallback URL (`src/ui/footer.js`), and unused translation keys across all 12 languages

### Security

- Content-Security-Policy replaces the `'unsafe-inline'` script allowance with a SHA-256 hash (`src/index.html`)
- i18n store and browser detector guard against inherited keys with `Object.hasOwn` (`src/i18n/store.js`, `src/i18n/detect.js`)

## [1.42.0] - 2026-11-25

- **why:** Reading "when does it leave" first means the countdown; the clock time reads as the result the countdown points to
- **model:** kompis/qwen3.8-flash-next-iq3_s
- **tags:** departures, display, template, time

### Changed

- `DEPARTURE_TIME_TEMPLATE` in `src/config.js` defaults to `'{countdown} → {time}'`, so a time cell now reads `03:20 → 14:05` instead of `14:05 · 03:20`
- `createDepartureNode` in `src/ui/departure.js` replaces `{time}` on both sides of the template, so the clock can sit before or after the live countdown span

## [1.41.0] - 2026-11-24

- **why:** The board showed only a countdown, so reading a departure's actual clock time meant mental arithmetic
- **model:** kompis/qwen3.8-flash-next-iq3_s
- **tags:** departures, display, template, time

### Added

- `DEPARTURE_TIME_TEMPLATE` in `src/config.js` composes the time cell from `{time}` and `{countdown}` with a literal separator (`·`), so the separator can change without code edits
- `formatClock` in `src/time.js` renders epoch milliseconds as `HH:MM` in the browser's timezone
- Each departure now shows its expected clock time next to the countdown, for example `14:05 · 03:20`; past departures show `14:05 · Now`

### Changed

- The per-second ticker rewrites only the `.departure-countdown` span (`tickCountdowns` in `src/app/fetch-loop.js`, `updateDepartureCountdown` in `src/ui/departure.js`); the clock text stays static between fetches

## [1.40.30] - 2026-11-24

- **why:** Documentation, tests, and helper scripts drifted after the module restructure: the runner skipped eight suites, several assertions still described removed behaviour, and `CODEBASE.md` listed deleted files
- **model:** kompis/qwen3.8-flash-next-iq3_s
- **tags:** tests, docs, tooling, formatting, maintenance

### Added

- `CONTRIBUTING.md` with setup, commands, script usage, git hooks, test rules, changelog format, release checklist, and the deployment workflow table; `README.md` links to it
- `tests/codebase-sync.test.mjs` runs the sync script against this repository and against fixture folders (8 tests)
- `.githooks/pre-commit` runs `scripts/validate-changelog.sh` when `CHANGELOG.md` is staged and `scripts/verify_codebase_sync.sh` on every commit

### Changed

- `tests/run.mjs` keeps an explicit suite list and awaits one dynamic import per suite, so one broken suite no longer hides the state of the rest
- `scripts/verify_codebase_sync.sh` checks both directions: every documented path exists, and every repository file is documented. It also reads the annotated directory tree
- `AGENTS.md` allows GitHub Actions workflows in `.github/workflows/`
- Prettier reformatted 29 files. `buildQuery` output and CSS values were checked and are unchanged

### Fixed

- Six wired tests asserted removed behaviour: the favourites cap now reads `DEFAULTS.NUM_FAVORITES`, hearts use `UI_EMOJIS.heartSaved` and `heartSave`, share links use the compact five-element format, and geocoder mocks set `layer: 'venue'`
- `src/i18n/detect.js` returns `en` when the browser reports no language instead of throwing
- `tests/entur.query.line.test.mjs` matches the GraphQL selection regardless of line breaks

### Removed

- `scripts/fix_worklogs.sh`, `scripts/validate_worklogs.sh`, and the pre-commit references to them
- `docs/worklog-retrospective-report.md` and three placeholder test files

## [1.40.29] - 2026-09-09

- **why:** The API provides both a summary heading and a description for each service situation, but the board showed only the description, leaving departures without context for the disruption
- **model:** z-ai/glm-5.3-flash
- **tags:** fix, entur, situations, parser

### Changed

- Each situation now renders as one string: the summary heading first (a `.` is appended when missing after trimming), then a space and the description detail; identical summary and description render once (`buildSituationText` in `src/entur/parser.js`)
- `BLUEPRINT.md` Situation Payload Schema documents the single-string rendering rule

### Fixed

- Situation alerts no longer drop the API summary heading — Blindern's live "Buss for T-bane 4B" incident previously showed only "Gjelder linje 1 og 4."

## [1.40.28] - 2026-06-29

- **why:** Add security headers to harden the application against XSS, clickjacking, and MIME-sniffing attacks
- **model:** qwen-3.6-think-coding
- **tags:** security, csp, headers, meta-tags

### Added

- Content-Security-Policy meta tag restricting resource loading to `'self'`, blocking framing and plugins, upgrading HTTP to HTTPS
- X-Frame-Options: DENY meta tag to prevent clickjacking
- X-Content-Type-Options: nosniff meta tag to prevent MIME-sniffing
- Hoisted `var metas` declaration to top of IIFE to satisfy linter

### Security

- CSP `frame-ancestors 'none'` combined with X-Frame-Options provides defense-in-depth against framing attacks
- CSP `object-src 'none'` and `upgrade-insecure-requests` block plugin loading and mixed content

## [1.40.27] - 2026-06-24

- **why:** Transport mode labels scrambled after language change
- **model:** opencode/deepseek-v4-flash
- **tags:** fix, i18n, ui, language-switcher

### Fixed

- Transport mode checkbox labels no longer scrambled when switching language — `updateTranslations` in `language-switcher.js` now reads each checkbox value for the translation key instead of using a hardcoded index array that didn't match the `MODE_GRID` layout order
- Added `tests/transport-mode-labels.test.mjs` to verify grid layout and value-based label mapping

## [1.40.26] - 2026-04-24

- **why:** Plain language improvements to README
- **model:** claude-sonnet-4.6
- **tags:** docs, readme, plain-language

### Changed

- Renamed "About" to "How it works" and "Updates" to "App Updates"
- Merged duplicate GPS and map feature descriptions into Getting Started
- Added live app URL, Run Locally section, and Contributing section

## [1.40] - 2026-03-17 to 2026-04-23

- **why:** Add OpenStreetMap button, GPS coordinate persistence, OSM status UX, and UI polish
- **model:** claude-sonnet-4.6
- **tags:** feat, osm, gps, fix, config, css, icons

### Added

- OpenStreetMap button to GPS bar with coordinate propagation and WGS 84 bounds validation
- Station dropdown arrow symbols configurable via `STATION_DROPDOWN` in `config.js`

### Fixed

- Persist LAT/LON across settings changes, keyboard station select, and share-link reload
- Restore GPS coordinates from favorites unconditionally on startup
- Fix coordinate restore guard to use strict null check for value 0
- Show no-coords toast, clear stale lat/lon on re-type, pass coords through validateOptions
- Replace auto-timeout dismiss with click-outside dismiss for OSM no-coords status
- Clamp GPS/OSM status box width to viewport; add width and min-width to prevent collapse
- Stack OSM button below GPS button; match OSM alert box structure to GPS dropdown
- Clean up osm-button.js stale code and correct .osm-status padding
- Add osm-button.js to service worker ASSETS cache list
- Fix station title focus visibility and eliminate first-touch focus ring via four WebKit edge-case fixes
- Suppress touch tap highlight and restrict focus ring to keyboard navigation across all interactive elements
- Add console.warn to silent catch blocks for observability

### Changed

- Move share button to top-left GPS bar, map button below compass
- Centralize delayed indicator symbol in `REALTIME_INDICATORS.delayed` config key
- Update delayed departure indicator to diamond symbol (◆)
- Replace KS with bus stop emoji (🚏), add maskable icons, update manifest and service worker

## [1.39] - 2026-03-16

- **why:** Add red dot delay indicator for late realtime departures
- **model:** claude-sonnet-4.6
- **tags:** feat, departure, realtime

### Added

- Red dot delay indicator for late realtime departures with configurable threshold
- Delay threshold raised from 60s to 120s for meaningful delay detection
- Unit tests for departure delay detection

## [1.38] - 2026-03-13 to 2026-03-16

- **why:** Resolve ANALYZE.md compliance issues and improve toolbar layout
- **model:** claude-sonnet-4.6
- **tags:** refactor, a11y, hygiene, analysis

### Fixed

- Resolve 11 High/Medium severity issues from ANALYZE.md compliance audit
- Fix race conditions in refresh loop, resource leaks, and crash vectors
- Replace alert() with non-blocking error helper in share-button.js
- Fix autocomplete input-wipe guard and GPS stopsMap regression
- Add console.warn to silent catch blocks for observability

### Changed

- Split global-gear into settings-bar and share-bar for correct z-ordering
- Standardize dropdown styling and keyboard interaction across GPS, favorites, autocomplete
- Enforce tab order: GPS, share, theme, settings, heart, station, footer links

### Added

- ANALYZE.md with full rules compliance audit
- Footer module extracted from ui.js (SRP)
- Mode-utils module consolidating emoji-for-mode logic

## [1.37] - 2026-03-10 to 2026-03-12

- **why:** Add pull-to-load-more scroll gesture with extensive mobile fixes
- **model:** claude-sonnet-4.6
- **tags:** feat, scroll, mobile, pwa

### Added

- Pull-to-load-more scroll gesture with Fibonacci step sequence (18, 36, 54, ...)
- Configurable SCROLL_MORE object with pull threshold, resistance, and wheel settings
- Ease-out-cubic rAF bounce-back animation on release
- Prettier 3.5.3 as dev dependency

### Fixed

- Chrome mobile address bar color and FOUC via inline theme script
- Firefox scroll choppiness with scoped touch-action during pull gesture
- Footer overlap on Firefox with isolation and min-height fixes
- Bounce-back animation stalls replaced with CSS transitions
- Ghost mousedown suppression and leading-edge debounce for load triggers

## [1.36] - 2026-03-04 to 2026-03-06

- **why:** Add GPS nearby-stop search with compass button
- **model:** claude-sonnet-4.6
- **tags:** feat, gps, i18n, memory

### Added

- GPS nearby-stop search with compass button and Entur Geocoder reverse API
- Full i18n support for GPS in all locales
- Localized locality suffix display in autocomplete dropdown
- GPS/favorites dropdown limits reduced to 8 items

### Fixed

- Eliminate memory leaks: listener accumulation, stale async callbacks, fetch races
- Replace innerHTML with createElement for XSS prevention
- Replace deprecated escape/unescape with TextEncoder/TextDecoder

### Changed

- Move MODE_GRID from transport-modes.js to config.js
- Refactor default station handling with pure function

## [1.35] - 2026-03-03 to 2026-03-04

- **why:** Polish favorite heart UX and fix options panel number inputs
- **model:** claude-sonnet-4.6
- **tags:** ux, config, fix

### Changed

- Simplify favorite heart to gray/red states, drop theme-split logic

### Added

- Configurable footer emojis and correct GitHub anchor URL
- Footer link and readme emoji keys in UI_EMOJIS config

### Fixed

- Apply changes on blur for mobile Chrome number inputs in options panel

## [1.34] - 2026-03-01 to 2026-03-02

- **why:** Add SEO, favorites toggle, and PWA reliability improvements
- **model:** claude-sonnet-4.6
- **tags:** feat, seo, pwa, favorites

### Added

- Remove-from-favorites toggle on heart button
- SEO meta tags and rel="me" GitHub link
- Dynamic theme-color meta tag sync with THEME_COLORS
- Sitemap.xml with lastmod automation
- Visibilitychange wake-up refresh and BFCache guard

### Fixed

- SW update race using controllerchange event
- SW updater Firefox bug with unified countdown timer
- Stale cache on update with Request cache bypass
- URL-import conflict with optional field initialization
- Unified fetch/countdown loop into single 1-second interval

## [1.33] - 2026-02-28 to 2026-03-01

- **why:** Resolve memory leaks and add data attribution
- **model:** claude-sonnet-4.6
- **tags:** fix, memory, i18n, footer

### Added

- Translated "Data from Entur" attribution line in footer
- pickLocalised() helper for situation text fallback chain

### Fixed

- Resolve 9 memory leak patterns across 8 UI components
- Add named destroy() methods for proper resource cleanup

## [1.31] - 2026-02-27 to 2026-02-28

- **why:** Decompose monolithic modules into focused sub-modules
- **model:** claude-sonnet-4.6
- **tags:** refactor, i18n, app, entur, ui, css, sw

### Changed

- Split entur.js (678 lines) into 6 modules under src/entur/
- Split app.js (550 lines) into 7 modules under src/app/
- Split options.js (651 lines) into 6 modules under src/ui/options/
- Split i18n.js (951 lines) into 5 modules under src/i18n/
- Split style.css (847 lines) into 16 component files under src/css/

### Fixed

- Add i18n module paths to service worker ASSETS list
- Replace SW_ACTIVATED postMessage with controllerchange event

## [1.30] - 2026-02-24 to 2026-02-26

- **why:** Localize countdown labels and harden CI workflows
- **model:** claude-sonnet-4.6
- **tags:** feat, i18n, ci, refactor

### Added

- Localize "Now" countdown label across all 12 languages
- Configurable GITHUB_URL for footer link
- PR preview garbage collection workflow

### Changed

- Rules-compliance refactor of entur.js, app.js, and all src/ui/\* modules

## [1.29] - 2026-02-20

- **why:** Restore station pre-fill and add SW caching tests
- **model:** claude-sonnet-4.6
- **tags:** feat, test

### Added

- Restore station name pre-fill on focus for better UX
- Service worker API caching test to prevent regression

## [1.28] - 2026-02-20

- **why:** Clean up debug logging
- **model:** claude-sonnet-4.6
- **tags:** fix, hygiene

### Fixed

- Remove debug logging from searchStations in entur.js

## [pre-v1.27] - 2026-02-14 to 2026-02-19

- **why:** Initial scaffold and early feature development
- **model:** gpt-5-mini, claude-sonnet-4.5
- **tags:** scaffold, pwa, i18n, ui, accessibility, ci

### Added

- Pure client-side departure board with offline/demo fallback
- Settings persistence to localStorage with ESC-to-close and focus-trap
- PWA installability: web manifest, icons, service worker cache
- Station autocomplete querying Entur geocoder with rate limiting
- Multilingual support: 8 languages (no, en, de, es, it, el, fa, hi) with auto-detection
- Keyboard navigation: sequential Enter flow through options panel
- Theme toggle: light/auto/dark modes cycling button
- Footer with version display and GitHub link
- Unified dropdown styling (grid layout, hover/select states)
- Unified button styles with dark mode prep
- Inline transport emoji in departure destination text
- Client-side filter fallback when Entur rejects mode AST variants
- PR preview deployment system with GitHub Environments and auto-cleanup
- Dynamic dropdown width, auto-select inputs, configurable separators
- Realtime indicator, cancellation styling, platform symbols
- Share button with URL compression, pushState, and favorites integration
- Configurable emojis, configurable GitHub URL, text size persistence

### Fixed

- Data loader Node.js fs compat, demo JSON MIME type, fetch fallback
- SW cache versioning, assets list, update detection, race conditions
- Autocomplete hang, stale results, input stuck, first-load issues
- Norwegian character display, venue stop filtering, storen autocomplete
- Countdown reset, refresh interval handling, immediate updates
- Dropdown hover, vertical centering, tooltip placement and language update
- Missing translations (to, Norwegian/Icelandic terms)
- Demo fallback removal, debug panel cleanup, unused demo files

## [archived] - 2026-02-14

- **why:** Initial project scaffold and first working prototype
- **model:** gpt-5-mini
- **tags:** scaffold, blueprint, demo, tests, entur, emoji, debug

### Added

- BLUEPRINT.md: architecture specification for pure client-side departure board
- Node.js ESM test runner with `node/node` wrapper and `npm test` script
- Static serve script (`scripts/serve-src.sh`) for manual browser testing
- Initial UI scaffold: header, departure rows, options panel, icons
- Data loader with JSON import and demo data for offline development
- Per-departure countdown timer with HH:MM:SS formatting
- Live Entur API integration with `lookupStopId`, retry/fallback, periodic refresh
- Transport emoji detection in departure text with heuristic mapping
- Debug panel with emoji detection diagnostics and raw response dump
- Options panel: checkbox labels, overlay positioning, text size selector
- Demo data timestamp adjustment for always-future offsets

### Fixed

- Data loader `import ... assert` SyntaxError — switched to dynamic import with fetch fallback
- Missing `DEFAULTS.API_URL` causing POST to localhost — added config guard
- GraphQL mode enum uppercased (e.g. TRAM) — maps to lowercase for validation
- JSON responses with `errors` array treated as non-success for alternative query shapes
- Options panel checkbox labels rendering concatenated — added spacing
- Options panel CSS import for fixed positioning overlay
- Body class toggling on panel open/close for overlay behavior
