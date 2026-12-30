# Departure Board — CODEBASE

## Specs

- **Languages:** JavaScript (ES modules, no transpilation), CSS, HTML
- **Framework:** None (vanilla browser APIs)
- **Dependency Manager:** npm (`package-lock.json`)
- **Node type:** `"type": "module"` in `package.json`
- **Dev dependencies:** `prettier@3.5.3`, `eslint@10.16.0`, `@eslint/js@10.0.1`, `globals@17.15.0`
- **Naming conventions:**
  - Files and directories: `kebab-case` (e.g. `fetch-loop.js`, `scroll-more.css`)
  - JavaScript exports: `camelCase` (e.g. `createDepartureNode`, `buildVariants`)
  - CSS classes: `kebab-case` with BEM-like scoping (e.g. `.departure-destination`, `.options-panel`)
  - Constants: `UPPER_SNAKE_CASE` (e.g. `DEFAULTS`, `GPS_MAX_RESULTS`)
  - LocalStorage keys: `kebab-case` with namespace prefix (e.g. `departure:settings`, `kollektiv-theme`)

## Language Rationale

- **Vanilla JavaScript (no framework)** — the app is a single departure board with no complex state management, routing, or server-side rendering. A framework would add unnecessary bundle size and complexity. ES modules are native in all supported browsers, eliminating the need for a bundler.
- **No transpilation** — targets modern browsers (Chrome 102+, Firefox 112+, Safari 15.5+) that support ES2020+ natively (optional chaining, nullish coalescing, dynamic import). No Babel or transpilation step is needed.
- **CSS custom properties for theming** — CSS variables enable runtime theme switching (light/auto/dark) without a preprocessor or JS-based style injection. Theme overrides apply to `:root` and cascade automatically.
- **`"type": "module"` in package.json** — allows source files (`.js`) and test files (`.mjs`) to use ESM syntax. Test files use the `.mjs` extension to mark the Node.js-only boundary explicitly.
- **Service worker as a separate file** — required by the Service Worker specification (separate scope, separate origin path). The SW uses a versioned cache key imported from `src/config.js` to keep cache and app version in sync.
- **No build step** — source files are served directly. This simplifies development and deployment (no bundler, no source maps, no artifacts). The trade-off (no tree-shaking or minification) is acceptable for a <50 KB app.

## Entry Points

| Entry          | Path                       | Role                                                                                       |
| -------------- | -------------------------- | ------------------------------------------------------------------------------------------ |
| HTML           | `src/index.html`           | Root document; loads `src/theme-bootstrap.js`, then `src/app.js` as module                 |
| App bootstrap  | `src/app.js`               | Initializes language, theme, board DOM, handlers, scroll-more, SW registration, fetch loop |
| CSS manifest   | `src/style.css`            | `@import` manifest; rules live in `src/css/*.css`                                          |
| Service worker | `src/sw.js`                | Versioned cache, fetch routing, skipWaiting                                                |
| PWA manifest   | `src/manifest.webmanifest` | Installable PWA config                                                                     |
| Test runner    | `tests/run.mjs`            | Node ESM suite runner: awaits the suite list in order, reports failures                    |

## Directory Structure

```
work/
├── AGENTS.md                          # Master rules & workflow
├── BLUEPRINT.md                       # Architecture specification (language-agnostic)
├── CHANGELOG.md                       # Version history
├── CONTRIBUTING.md                    # Developer setup, commands, scripts, workflow
├── CNAME                              # Domain: kollektiv.sanntid.org
├── README.md                          # User-facing documentation
├── eslint.config.mjs                  # ESLint flat config (local lint only; not run in CI)
├── opencode.json                      # OpenCode IDE configuration
├── package.json                       # npm manifest (dev deps: prettier, eslint)
├── package-lock.json                  # Locked dependency tree
├── .gitignore                         # Excluded paths
├── .prettierrc                        # Prettier style configuration
├── .prettierignore                    # Paths Prettier must not format
├── .githooks/                         # Git hooks (enable: git config core.hooksPath .githooks)
│   └── pre-commit                     # Changelog format check + CODEBASE.md path check
├── .github/workflows/                 # CI/CD pipelines (see CI/CD workflows)
│   ├── ci.yml                         # Quality gate: tests, formatting, CODEBASE sync (PRs + main)
│   ├── static.yml                     # Publish src/ to the Pages branch on push to main
│   ├── pr-preview.yml                 # Publish a per-pull-request preview site
│   ├── pr-preview-cleanup.yml         # Delete that pull request's preview when it closes
│   └── pr-preview-gc.yml              # Delete previews of long-closed pull requests
├── .opencode/                         # OpenCode configuration & skills
│   ├── RULES.md                       # Project rules (conflict resolution, security, etc.)
│   ├── agents/                        # Agent role definitions
│   ├── skills/                        # Skill definitions
│   └── update.sh                      # Pull shared agent config from the upstream template repo
├── departure.sh                       # Original terminal departure board (reference)
├── docs/                              # Documentation
│   ├── adr/                           # Architecture decision records
│   │   ├── README.md                  # ADR index
│   │   ├── 0001-departure-time-cell.md
│   │   ├── 0002-eslint-local-only.md
│   │   └── 0003-coverage-local-only.md
│   ├── entur-apis/                    # Entur API reference docs
│   ├── openstreetmap/                 # OSM integration docs
│   ├── pwa/                           # PWA/service worker docs
│   ├── memory/                        # Cross-session memory store
│   │   ├── INDEX.md                   # Memory lookup table
│   │   └── archive/                   # Dated memory entry files
│   └── share_url_encoding.md          # Share URL base64 encoding spec
├── scripts/                           # Utility scripts
│   ├── bump-version.sh                # Bump VERSION in config.js, sw.js, package.json, lockfile + sitemap lastmod
│   ├── serve-src.sh                   # Local dev server for src/
│   ├── validate-changelog.sh          # Newest CHANGELOG entry format check
│   └── verify-codebase-sync.sh       # Two-way CODEBASE.md / repository sync check
├── src/                               # Application source
│   ├── index.html                     # Entry point HTML
│   ├── app.js                         # Bootstrap: imports, wires DOMContentLoaded, BFCache teardown
│   ├── theme-bootstrap.js             # Pre-paint theme bootstrap (classic script; no CSP hash)
│   ├── config.js                      # All constants: VERSION, DEFAULTS, SETTINGS_LIMITS, MODE_GRID, MODE_ORDER, API_TIMEOUT_MS, REALTIME_INDICATORS, DELAY_THRESHOLD_MS, TRANSPORT_MODE_EMOJIS, UI_EMOJIS, PLATFORM_SYMBOLS, PLATFORM_SYMBOL_RULES, DEPARTURE_LINE_TEMPLATE, DEPARTURE_TIME_TEMPLATE, GPS_MAX_RESULTS, SCROLL_MORE, etc.
│   ├── time.js                        # Pure utilities: isoToEpochMs, formatCountdown, formatClock
│   ├── i18n.js                        # Backward-compat shim → re-exports from i18n/index.js
│   ├── style.css                      # CSS @import manifest (no rules)
│   ├── icons.css                      # CSS-only icon/badge helpers
│   ├── sitemap.xml                    # SEO sitemap
│   ├── sw.js                          # Service worker: versioned cache, fetch routing, skipWaiting
│   ├── manifest.webmanifest           # PWA manifest (icons, display, theme)
│   ├── app/                           # Application logic modules
│   │   ├── settings.js                # localStorage load/save, applyTextSize
│   │   ├── url-import.js              # Decode ?b=/ ?board= params, clean URL
│   │   ├── render.js                  # renderDepartures (clear + populate list)
│   │   ├── fetch-loop.js              # doRefresh (success flag), startRefreshLoop, stopRefreshLoop, tickCountdowns (error state), visibilitychange wake-up
│   │   ├── handlers.js                # handleStationSelect, handleGpsStationSelect, handleFavoriteToggle, onApplySettings, onLanguageChange
│   │   ├── action-bar.js              # Share + theme + settings buttons, settings-bar container
│   │   ├── gps-bar.js                 # GPS bar builder: compass + OSM button, share button placement
│   │   ├── scroll-more.js             # Pull-to-load-more: Fibonacci progression, gesture detection, debounce
│   │   ├── scroll-more-indicator.js   # Pull-to-load indicator DOM: arrow/max states, mounting
│   │   └── sw-updater.js              # SW registration, update toast, controllerchange + fallback reload
│   ├── entur/                         # Entur API client modules
│   │   ├── index.js                   # Public facade: exports parseEnturResponse, fetchDepartures, lookupStopId, searchStations, fetchNearbyStops
│   │   ├── modes.js                   # CANONICAL_MODE_MAP, SERVER_MODE_EXPANSION, mapTokenToCanonical, extractString, detectModeFromRaw
│   │   ├── parser.js                  # parseEnturResponse (pure function; service-mode-first mode resolution, language-priority situation text)
│   │   ├── query.js                   # buildQuery, buildVariants (14 GraphQL query variant forms)
│   │   ├── http.js                    # getContentType, postAndParse, fetchWithTimeout, HttpError (network transport + client-side timeout)
│   │   ├── departures.js              # fetchDepartures orchestration, variant memory, fail-fast, client-side mode filter
│   │   ├── geocoder.js                # lookupStopId, searchStations (relevance scoring, AbortController)
│   │   └── gps-search.js              # fetchNearbyStops, extractModes, CATEGORY_TO_MODE
│   ├── i18n/                          # Internationalisation modules
│   │   ├── index.js                   # Public facade: re-exports from store.js
│   │   ├── store.js                   # Runtime state: currentLanguage, t(), setLanguage(), initLanguage(), getLanguages()
│   │   ├── translations.js            # Static 12-language string map
│   │   ├── languages.js               # Static metadata: code/flag/name (12 entries)
│   │   └── detect.js                  # detectBrowserLanguage() (pure, maps nb/nn → no)
│   ├── css/                           # Component stylesheets
│   │   ├── tokens.css                 # CSS custom properties: colors, spacing, z-index, transitions
│   │   ├── base.css                   # Browser reset (html, body, *)
│   │   ├── buttons.css                # Button system: base, .header-btn, .btn-action
│   │   ├── layout.css                 # Page skeleton: .app-root, .board, body.options-open
│   │   ├── utils.css                  # A11y helpers: .visually-hidden
│   │   ├── header.css                 # Station header, dropdown, status chip, favorite btn
│   │   ├── toolbar.css                # Fixed top-right .settings-bar, top-left .gps-bar
│   │   ├── departures.css             # Departure list, destination, time, platform, text-size-*
│   │   ├── scroll-more.css            # Pull-to-load indicator: ▼ arrow, ● max, .scroll-more-indicator--triggered
│   │   ├── options-panel.css          # Slide-in panel shell, .options-row, .options-actions
│   │   ├── autocomplete.css           # Station search autocomplete list
│   │   ├── transport-modes.css        # Mode filter checkbox grid
│   │   ├── language-switcher.css      # Flag button row
│   │   ├── share-modal.css            # Share URL overlay
│   │   ├── toasts.css                 # .options-toast, #sw-update-toast
│   │   ├── gps-dropdown.css           # GPS nearby-stops dropdown
│   │   ├── footer.css                 # Fixed bottom-left .app-footer
│   │   └── debug.css                  # .debug-panel (dev-only)
│   ├── icons/                         # PWA icon assets
│   │   ├── favicon.svg                # Browser favicon
│   │   ├── icon-192.svg               # PWA icon 192x192
│   │   ├── icon-192-maskable.svg      # PWA maskable icon 192x192
│   │   ├── icon-512.svg               # PWA icon 512x512
│   │   └── icon-512-maskable.svg      # PWA maskable icon 512x512
│   └── ui/                            # UI component modules
│       ├── ui.js                      # createBoardElements, updateFavoriteButton, clearList (+ updateFooterTranslations re-export)
│       ├── departure.js               # isDepartureDelayed, createDepartureNode, updateDepartureCountdown
│       ├── options.js                 # Re-export shim → ./options/index.js
│       ├── share-button.js            # createShareButton + backward-compat re-exports of share-code.js
│       ├── share-code.js              # encodeSettings, decodeSettings (pure share-URL codec)
│       ├── station-dropdown.js        # createStationDropdown + backward-compat re-exports of station-storage.js
│       ├── station-storage.js         # getRecentStations, getDefaultStation, addRecentStation, removeFromFavorites, isStationInFavorites, modesEqual (favorites persistence + shape validation)
│       ├── theme-toggle.js            # createThemeToggle, initTheme, getTheme (kollektiv-theme key, storage-guarded)
│       ├── osm-button.js              # buildOsmUrl (pure), createOsmButton
│       ├── mode-utils.js              # emojiForMode (shared across modules)
│       ├── platform-label.js          # resolvePlatformText, stripStationPrefix (pure platform label resolution)
│       ├── footer.js                  # createFooter, updateFooterTranslations
│       ├── gps-dropdown.js            # createGpsButton (compass + dropdown, geolocation, destroy)
│       ├── gps-dropdown-items.js      # createStatusNode, buildStopItem (GPS dropdown node builders)
│       └── options/                   # Options panel sub-modules
│           ├── index.js               # createOptionsPanel orchestrator (assemble, change tracking)
│           ├── field-events.js        # clampField + Enter/blur/focus wiring for the numeric and size fields
│           ├── settings-store.js      # validateOptions, diffOptions
│           ├── transport-modes.js     # createModesSection (checkbox table, toggle-all, debounced apply)
│           ├── station-autocomplete.js # createStationAutocomplete (debounced search, keyboard nav, blur auto-select, _explicitSelection)
│           ├── autocomplete-candidates.js # createCandidateList (candidate button rendering, pure DOM builder)
│           ├── language-switcher.js   # createLanguageSwitcher (flag buttons, updateTranslations)
│           └── panel-lifecycle.js     # createPanelLifecycle (open/close, focus trap, ESC, toast)
└── tests/                             # Unit tests (Node ESM, no DOM/fetch)
    ├── run.mjs                        # Suite runner: awaits the suite list in order
    ├── transport-mode-labels.test.mjs # Mode label scramble regression tests
    ├── time.test.mjs                  # Time utility tests
    ├── fetch-loop.test.mjs            # Fetch loop: tick, error chip, variant memory, teardown
    ├── ui.tick.test.mjs               # Countdown tick + accessible label tests
    ├── ui.emoji.test.mjs              # Mode emoji helper tests
    ├── i18n.test.mjs                  # Browser language detection tests
    ├── share-button-reset.test.mjs    # Share button reset + clipboard fallback tests
    ├── share-link.test.mjs            # Share link encoding/decoding tests
    ├── share-gps.test.mjs             # Share link GPS coordinate tests
    ├── settings-limits.test.mjs       # Settings limits tests
    ├── favorites.test.mjs             # Favorites CRUD tests
    ├── favorites-gps.test.mjs         # Favorites GPS coordinate tests
    ├── remove-favorites.test.mjs      # Remove favorites tests
    ├── station-dropdown.test.mjs      # Station dropdown tests
    ├── toggle-all.test.mjs            # Transport mode toggle-all tests
    ├── footer-link.test.mjs           # Footer link tests
    ├── osm-button.test.mjs            # OSM button tests
    ├── sw.test.mjs                    # Service worker behavior tests
    ├── sw-api-caching.test.mjs        # SW fetch routing behavior tests
    ├── sw-updater.test.mjs            # SW updater tests
    ├── entur.parse.test.mjs           # Entur response parser tests
    ├── entur.parse.mode.test.mjs      # Mode parsing tests
    ├── entur.modes.test.mjs           # Mode mapping tests
    ├── entur.cableway.test.mjs        # Combined aerial mode (cableway/funicular/lift) tests
    ├── entur.cableway.real.test.mjs   # Live-API aerial mode test (manual, not in run.mjs)
    ├── entur.query.line.test.mjs      # Query builder tests
    ├── entur.empty.test.mjs           # Empty response tests
    ├── entur.fetch.test.mjs           # Fetch orchestration, timeouts, fail-fast tests
    ├── entur.no-filter.test.mjs       # No-filter fallback client-side mode filter tests
    ├── entur.lookup.test.mjs          # Stop ID lookup tests
    ├── entur.norwegian.chars.test.mjs # Norwegian character handling tests
    ├── entur.autocomplete.blindern.test.mjs # Blindern autocomplete stored-ID tests
    ├── entur.gps-nearby.test.mjs      # GPS nearby stops tests
    ├── autocomplete-input-wipe.test.mjs # Autocomplete input-wipe guard tests
    ├── departure-delay.test.mjs       # Departure delay detection tests
    ├── platform-label.test.mjs        # Platform label resolution tests
    ├── departure-cancelled-line.test.mjs # Cancelled-strike placement tests
    ├── theme-toggle.test.mjs          # Theme toggle + storage guard tests
    ├── theme-bootstrap.test.mjs       # Pre-paint theme bootstrap tests
    ├── options-autocomplete.test.mjs  # Options panel autocomplete tests
    ├── search-filtering.test.mjs      # Station search filtering tests
    ├── gps-dropdown-click.test.mjs    # GPS dropdown click delegation tests
    ├── codebase-sync.test.mjs          # CODEBASE.md sync-script tests
    ├── csp-policy.test.mjs             # CSP policy regression tests
    ├── entur.norwegian.real.test.mjs  # Live-API Norwegian character check (manual)
    ├── entur.mode-filter.real.test.mjs # Live-API mode-filter invariant check (manual)
    └── entur.storen.autocomplete.test.mjs # Live-API Storen ranking check (manual)
```

## Physical Path Mappings (Blueprint → Codebase)

### Core

| Blueprint Component | Physical Path            |
| ------------------- | ------------------------ |
| Entry point         | `src/index.html`         |
| Bootstrap           | `src/app.js`             |
| Theme bootstrap     | `src/theme-bootstrap.js` |
| Configuration       | `src/config.js`          |
| Time utilities      | `src/time.js`            |

### Application Logic (`src/app/`)

| Blueprint Component        | Physical Path                      |
| -------------------------- | ---------------------------------- |
| Settings persistence       | `src/app/settings.js`              |
| URL import (share links)   | `src/app/url-import.js`            |
| Departure rendering        | `src/app/render.js`                |
| Fetch loop + countdown     | `src/app/fetch-loop.js`            |
| User action handlers       | `src/app/handlers.js`              |
| Global action bar          | `src/app/action-bar.js`            |
| GPS action bar             | `src/app/gps-bar.js`               |
| Scroll-more (pull-to-load) | `src/app/scroll-more.js`           |
| Scroll-more indicator      | `src/app/scroll-more-indicator.js` |
| Service worker updater     | `src/app/sw-updater.js`            |

### Entur API Client (`src/entur/`)

| Blueprint Component       | Physical Path             |
| ------------------------- | ------------------------- |
| Public facade             | `src/entur/index.js`      |
| Mode mapping              | `src/entur/modes.js`      |
| Response parser           | `src/entur/parser.js`     |
| Query builder             | `src/entur/query.js`      |
| HTTP transport            | `src/entur/http.js`       |
| Departure fetch           | `src/entur/departures.js` |
| Geocoder (station search) | `src/entur/geocoder.js`   |
| GPS search                | `src/entur/gps-search.js` |

### Internationalisation (`src/i18n/`)

| Blueprint Component  | Physical Path              |
| -------------------- | -------------------------- |
| Public facade        | `src/i18n/index.js`        |
| Language store       | `src/i18n/store.js`        |
| Translation strings  | `src/i18n/translations.js` |
| Language metadata    | `src/i18n/languages.js`    |
| Browser detection    | `src/i18n/detect.js`       |
| Backward-compat shim | `src/i18n.js`              |

### UI Components (`src/ui/`)

| Blueprint Component       | Physical Path                               |
| ------------------------- | ------------------------------------------- |
| Board element factory     | `src/ui/ui.js`                              |
| Departure component       | `src/ui/departure.js`                       |
| Options panel shim        | `src/ui/options.js`                         |
| Share button              | `src/ui/share-button.js`                    |
| Share URL codec           | `src/ui/share-code.js`                      |
| Station dropdown          | `src/ui/station-dropdown.js`                |
| Station favorites storage | `src/ui/station-storage.js`                 |
| Theme toggle              | `src/ui/theme-toggle.js`                    |
| OSM map button            | `src/ui/osm-button.js`                      |
| Mode utilities            | `src/ui/mode-utils.js`                      |
| Platform label resolver   | `src/ui/platform-label.js`                  |
| Footer                    | `src/ui/footer.js`                          |
| GPS dropdown              | `src/ui/gps-dropdown.js`                    |
| GPS dropdown items        | `src/ui/gps-dropdown-items.js`              |
| Options orchestrator      | `src/ui/options/index.js`                   |
| Options field events      | `src/ui/options/field-events.js`            |
| Options settings store    | `src/ui/options/settings-store.js`          |
| Options transport modes   | `src/ui/options/transport-modes.js`         |
| Options autocomplete      | `src/ui/options/station-autocomplete.js`    |
| Options candidate list    | `src/ui/options/autocomplete-candidates.js` |
| Options language switcher | `src/ui/options/language-switcher.js`       |
| Options panel lifecycle   | `src/ui/options/panel-lifecycle.js`         |

### Styles (`src/css/`)

| Blueprint Component      | Physical Path                   |
| ------------------------ | ------------------------------- |
| CSS entry manifest       | `src/style.css`                 |
| Icon helpers             | `src/icons.css`                 |
| Design tokens            | `src/css/tokens.css`            |
| Browser reset            | `src/css/base.css`              |
| Button system            | `src/css/buttons.css`           |
| Page layout              | `src/css/layout.css`            |
| A11y utilities           | `src/css/utils.css`             |
| Header styles            | `src/css/header.css`            |
| Toolbar styles           | `src/css/toolbar.css`           |
| Departure styles         | `src/css/departures.css`        |
| Scroll-more styles       | `src/css/scroll-more.css`       |
| Options panel styles     | `src/css/options-panel.css`     |
| Autocomplete styles      | `src/css/autocomplete.css`      |
| Transport modes styles   | `src/css/transport-modes.css`   |
| Language switcher styles | `src/css/language-switcher.css` |
| Share modal styles       | `src/css/share-modal.css`       |
| Toast styles             | `src/css/toasts.css`            |
| GPS dropdown styles      | `src/css/gps-dropdown.css`      |
| Footer styles            | `src/css/footer.css`            |
| Debug styles             | `src/css/debug.css`             |

### PWA Assets

| Blueprint Component | Physical Path                     |
| ------------------- | --------------------------------- |
| Service worker      | `src/sw.js`                       |
| PWA manifest        | `src/manifest.webmanifest`        |
| Favicon             | `src/icons/favicon.svg`           |
| Icon 192            | `src/icons/icon-192.svg`          |
| Icon 192 maskable   | `src/icons/icon-192-maskable.svg` |
| Icon 512            | `src/icons/icon-512.svg`          |
| Icon 512 maskable   | `src/icons/icon-512-maskable.svg` |
| Sitemap             | `src/sitemap.xml`                 |

### Tests (`tests/`)

Suite tests run through `tests/run.mjs`. They are hermetic: no network, no
browser. DOM and `localStorage` are replaced by stubs inside each suite.

| Blueprint Component               | Physical Path                                |
| --------------------------------- | -------------------------------------------- |
| Test runner                       | `tests/run.mjs`                              |
| Mode label regression tests       | `tests/transport-mode-labels.test.mjs`       |
| Time tests                        | `tests/time.test.mjs`                        |
| Fetch loop tests                  | `tests/fetch-loop.test.mjs`                  |
| UI tick tests                     | `tests/ui.tick.test.mjs`                     |
| Mode emoji tests                  | `tests/ui.emoji.test.mjs`                    |
| Language detection tests          | `tests/i18n.test.mjs`                        |
| Share button tests                | `tests/share-button-reset.test.mjs`          |
| Share link tests                  | `tests/share-link.test.mjs`                  |
| Share GPS tests                   | `tests/share-gps.test.mjs`                   |
| Settings limits tests             | `tests/settings-limits.test.mjs`             |
| Favorites tests                   | `tests/favorites.test.mjs`                   |
| Favorites GPS tests               | `tests/favorites-gps.test.mjs`               |
| Remove favorites tests            | `tests/remove-favorites.test.mjs`            |
| Station dropdown tests            | `tests/station-dropdown.test.mjs`            |
| Toggle-all tests                  | `tests/toggle-all.test.mjs`                  |
| Footer link tests                 | `tests/footer-link.test.mjs`                 |
| OSM button tests                  | `tests/osm-button.test.mjs`                  |
| SW tests                          | `tests/sw.test.mjs`                          |
| SW API caching tests              | `tests/sw-api-caching.test.mjs`              |
| SW updater tests                  | `tests/sw-updater.test.mjs`                  |
| Entur parser tests                | `tests/entur.parse.test.mjs`                 |
| Entur parse mode tests            | `tests/entur.parse.mode.test.mjs`            |
| Entur modes tests                 | `tests/entur.modes.test.mjs`                 |
| Entur cableway tests              | `tests/entur.cableway.test.mjs`              |
| Entur cableway real-API tests     | `tests/entur.cableway.real.test.mjs`         |
| Entur query tests                 | `tests/entur.query.line.test.mjs`            |
| Entur empty tests                 | `tests/entur.empty.test.mjs`                 |
| Entur fetch tests                 | `tests/entur.fetch.test.mjs`                 |
| No-filter client-side filtering   | `tests/entur.no-filter.test.mjs`             |
| Entur lookup tests                | `tests/entur.lookup.test.mjs`                |
| Entur Norwegian chars tests       | `tests/entur.norwegian.chars.test.mjs`       |
| Entur Blindern autocomplete tests | `tests/entur.autocomplete.blindern.test.mjs` |
| Entur GPS nearby tests            | `tests/entur.gps-nearby.test.mjs`            |
| Autocomplete input-wipe tests     | `tests/autocomplete-input-wipe.test.mjs`     |
| Departure delay tests             | `tests/departure-delay.test.mjs`             |
| Platform label tests              | `tests/platform-label.test.mjs`              |
| Cancelled strike placement tests  | `tests/departure-cancelled-line.test.mjs`    |
| Theme toggle tests                | `tests/theme-toggle.test.mjs`                |
| Theme bootstrap tests             | `tests/theme-bootstrap.test.mjs`             |
| Options autocomplete tests        | `tests/options-autocomplete.test.mjs`        |
| Search filtering tests            | `tests/search-filtering.test.mjs`            |
| GPS dropdown click tests          | `tests/gps-dropdown-click.test.mjs`          |
| Codebase sync script tests        | `tests/codebase-sync.test.mjs`               |
| CSP policy regression tests       | `tests/csp-policy.test.mjs`                  |

Manual checks hit the live Entur API and are not imported by `tests/run.mjs`.
Run them by hand with `node tests/<file>`.

| Blueprint Component       | Physical Path                              |
| ------------------------- | ------------------------------------------ |
| Norwegian live-API check  | `tests/entur.norwegian.real.test.mjs`      |
| Storen ranking live check | `tests/entur.storen.autocomplete.test.mjs` |
| Mode-filter live check    | `tests/entur.mode-filter.real.test.mjs`    |

### Scripts (`scripts/`)

| Blueprint Component  | Physical Path                     |
| -------------------- | --------------------------------- |
| Version bump         | `scripts/bump-version.sh`         |
| Serve source         | `scripts/serve-src.sh`            |
| Validate changelog   | `scripts/validate-changelog.sh`   |
| Verify codebase sync | `scripts/verify-codebase-sync.sh` |

### Documentation (`docs/`)

| Blueprint Component    | Physical Path                |
| ---------------------- | ---------------------------- |
| Entur API docs         | `docs/entur-apis/`           |
| OSM docs               | `docs/openstreetmap/`        |
| PWA docs               | `docs/pwa/`                  |
| Share URL encoding     | `docs/share_url_encoding.md` |
| Memory store           | `docs/memory/`               |
| Architecture decisions | `docs/adr/`                  |

Folder entries above are mapped as a whole: their individual files are reference
material (`docs/entur-apis/`, `docs/openstreetmap/`, `docs/pwa/`) or dated
entries that grow without a code change (`docs/memory/archive/`).

### CI/CD workflows (`.github/workflows/`)

| Blueprint Component              | Physical Path                              |
| -------------------------------- | ------------------------------------------ |
| CI quality gate                  | `.github/workflows/ci.yml`                 |
| Production publish               | `.github/workflows/static.yml`             |
| Pull-request preview publish     | `.github/workflows/pr-preview.yml`         |
| Pull-request preview removal     | `.github/workflows/pr-preview-cleanup.yml` |
| Stale preview garbage collection | `.github/workflows/pr-preview-gc.yml`      |

### Repository documentation

| Blueprint Component        | Physical Path        |
| -------------------------- | -------------------- |
| User documentation         | `README.md`          |
| Developer documentation    | `CONTRIBUTING.md`    |
| Architecture specification | `BLUEPRINT.md`       |
| File-to-component mapping  | `CODEBASE.md`        |
| Version history            | `CHANGELOG.md`       |
| Agent workflow rules       | `AGENTS.md`          |
| Project constraints        | `.opencode/RULES.md` |

## Dependency Graph (Module Imports)

```
src/app.js
├── src/config.js
├── src/i18n.js → src/i18n/index.js → src/i18n/store.js
│   ├── src/i18n/translations.js
│   ├── src/i18n/languages.js
│   └── src/i18n/detect.js
├── src/ui/theme-toggle.js
├── src/ui/ui.js
│   ├── src/i18n.js
│   ├── src/config.js
│   ├── src/ui/station-dropdown.js
│   │   ├── src/i18n.js
│   │   ├── src/config.js
│   │   ├── src/ui/mode-utils.js
│   │   │   └── src/config.js
│   │   └── src/ui/station-storage.js
│   │       ├── src/config.js
│   │       └── src/ui/share-code.js
│   │           └── src/config.js
│   └── src/ui/footer.js
│       ├── src/i18n.js
│       └── src/config.js
├── src/ui/options/index.js
│   ├── src/i18n.js
│   ├── src/config.js
│   ├── src/ui/options/field-events.js
│   │   ├── src/i18n.js
│   │   └── src/config.js
│   ├── src/ui/options/settings-store.js
│   ├── src/ui/options/transport-modes.js
│   │   ├── src/config.js
│   │   └── src/ui/mode-utils.js
│   ├── src/ui/options/station-autocomplete.js
│   │   ├── src/config.js
│   │   ├── src/entur/index.js
│   │   └── src/ui/options/autocomplete-candidates.js
│   ├── src/ui/options/language-switcher.js
│   │   └── src/i18n.js
│   └── src/ui/options/panel-lifecycle.js
│       └── src/i18n.js
├── src/app/settings.js
├── src/app/url-import.js
│   ├── src/config.js
│   ├── src/i18n.js
│   ├── src/ui/share-code.js
│   └── src/app/settings.js
├── src/app/render.js
│   ├── src/time.js
│   ├── src/ui/ui.js
│   ├── src/ui/departure.js
│   │   ├── src/config.js
│   │   ├── src/ui/mode-utils.js
│   │   └── src/ui/platform-label.js
│   └── src/i18n.js
├── src/app/fetch-loop.js
│   ├── src/config.js
│   ├── src/entur/index.js
│   ├── src/time.js
│   ├── src/i18n.js
│   └── src/app/render.js
├── src/app/handlers.js
│   ├── src/config.js
│   ├── src/i18n.js
│   ├── src/ui/ui.js
│   ├── src/ui/station-dropdown.js
│   ├── src/app/settings.js
│   └── src/app/fetch-loop.js
├── src/app/action-bar.js
│   ├── src/config.js
│   ├── src/i18n.js
│   ├── src/ui/share-button.js
│   │   ├── src/i18n.js
│   │   ├── src/config.js
│   │   └── src/ui/share-code.js
│   │       └── src/config.js
│   ├── src/ui/theme-toggle.js
│   └── src/ui/ui.js
├── src/app/gps-bar.js
│   ├── src/ui/gps-dropdown.js
│   │   ├── src/entur/gps-search.js
│   │   ├── src/ui/gps-dropdown-items.js
│   │   │   ├── src/config.js
│   │   │   └── src/i18n.js
│   │   ├── src/config.js
│   │   └── src/i18n.js
│   └── src/ui/osm-button.js
│       ├── src/config.js
│       └── src/i18n.js
├── src/app/sw-updater.js
│   ├── src/config.js
│   └── src/i18n.js
└── src/app/scroll-more.js
    ├── src/config.js
    └── src/app/scroll-more-indicator.js
        ├── src/config.js
        └── src/i18n.js

src/entur/index.js
├── src/entur/parser.js
│   └── src/entur/modes.js
├── src/entur/departures.js
│   ├── src/entur/query.js
│   ├── src/entur/http.js
│   └── src/entur/parser.js
├── src/entur/geocoder.js
│   └── src/entur/http.js
└── src/entur/gps-search.js
    └── src/config.js
```

## LocalStorage Keys

| Key                  | Value Type                     | Managed By                                                         |
| -------------------- | ------------------------------ | ------------------------------------------------------------------ |
| `departure:settings` | JSON object                    | `src/app/settings.js` (loadSettings/saveSettings)                  |
| `departure:language` | string (BCP-47 code)           | `src/i18n/store.js` (setLanguage)                                  |
| `kollektiv-theme`    | string (`light`/`auto`/`dark`) | `src/ui/theme-toggle.js`                                           |
| `recent-stations`    | JSON array                     | `src/ui/station-storage.js` (addRecentStation/removeFromFavorites) |

## Version Tracking

| File            | Key          | Current Value                                   |
| --------------- | ------------ | ----------------------------------------------- |
| `src/config.js` | `VERSION`    | bumped per release by `scripts/bump-version.sh` |
| `src/sw.js`     | `VERSION`    | bumped per release by `scripts/bump-version.sh` |
| `package.json`  | `version`    | bumped per release by `scripts/bump-version.sh` |
| `CHANGELOG.md`  | latest entry | version history                                 |
