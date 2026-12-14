// Version is defined here and in src/sw.js (service worker)
// Both must be kept in sync - use scripts/bump-version.sh to update both
export const VERSION = '1.45.1';

// Brand name used in the options panel title and HTML <title>.
// Intentionally not translated — this is a proper name.
export const APP_NAME = 'Kollektiv.Sanntid.org';

export const DEFAULTS = {
  STATION_NAME: 'Jernbanetorget, Oslo',
  STOP_ID: null, // When set, skip lookup and use this ID directly
  /** GPS latitude of the current station/stop (WGS 84). null when unknown. */
  LAT: null,
  /** GPS longitude of the current station/stop (WGS 84). null when unknown. */
  LON: null,
  NUM_DEPARTURES: 5,
  NUM_FAVORITES: 8,
  FETCH_INTERVAL: 60,
  TRANSPORT_MODES: ['bus', 'tram', 'metro', 'rail', 'water', 'coach', 'cableway'],
  CLIENT_NAME: 'kollektiv-sanntid-org',
  API_URL: 'https://api.entur.io/journey-planner/v3/graphql',
  GITHUB_URL: 'https://github.com/aheimsbakk/kollektiv-sanntid-org/#kollektivsanntidorg',
};

// Default favorite station encoded as base64 share link
// (5-element format: [name, stopId, modes, lat, lon]).
// Used when user has no favorites stored. Set to null to disable.
export const DEFAULT_FAVORITE =
  'WyJPc2xvIFMiLCJOU1I6U3RvcFBsYWNlOjU5ODcyIixbInRyYW0iLCJidXMiLCJtZXRybyIsImNvYWNoIiwicmFpbCIsIndhdGVyIiwiY2FibGV3YXkiXSw1OS45MTAzNTcsMTAuNzUzMDUxXQ';

// Shared numeric limits for user-settable settings. One source of truth for
// the options panel inputs, the storage loader, and the share-link decoder,
// so a value accepted in one path is never silently rejected in another.
export const SETTINGS_LIMITS = {
  NUM_DEPARTURES_MIN: 1,
  NUM_DEPARTURES_MAX: 100,
  FETCH_INTERVAL_MIN: 20,
  FETCH_INTERVAL_MAX: 600,
};

// Immutable list of all transport modes for fallback when no modes are selected.
// 'cableway' is a user-facing family: the API modes cableway, funicular and
// lift all canonicalize to it (see src/entur/modes.js).
export const ALL_TRANSPORT_MODES = ['bus', 'tram', 'metro', 'rail', 'water', 'coach', 'cableway'];

// Canonical display order for mode icons (favorites dropdown, shared helpers).
// Single source of truth — components must not declare their own mode order.
export const MODE_ORDER = ['bus', 'metro', 'tram', 'rail', 'water', 'coach', 'cableway'];

// Client-side timeout for every Entur API request (ms). A hung request is
// aborted instead of freezing the refresh loop indefinitely.
export const API_TIMEOUT_MS = 10_000;

// Transport modes checkbox grid layout for the options panel: [row][col]
export const MODE_GRID = [['tram', 'bus'], ['metro', 'coach'], ['rail', 'water'], ['cableway']];

// Realtime data indicators
// Used in the departure line template via {indicator} placeholder
export const REALTIME_INDICATORS = {
  realtime: '●', // Solid dot for live realtime data
  scheduled: '○', // Hollow dot for scheduled/static data
  delayed: '●', // Solid dot for delayed departures
};

// Minimum delay in milliseconds before the realtime indicator turns red.
// Entur's live feed continuously adjusts expectedDepartureTime by small amounts
// (±30–60 s) even for on-time vehicles. A threshold prevents normal tracking
// noise from being shown as a delay. 120 000 ms = 2 minutes.
export const DELAY_THRESHOLD_MS = 120_000;

// Transport mode emojis
// Used to visually identify the type of transport in departures and UI
export const TRANSPORT_MODE_EMOJIS = {
  bus: '🚌',
  tram: '🚋',
  metro: '🚇',
  rail: '🚅',
  water: '🛳️',
  coach: '🚍',
  cableway: '🚡',
  default: '🚆', // Fallback for unknown transport types
};

// UI Button emojis
export const UI_EMOJIS = {
  settings: '⚙️',
  share: '📋',
  shareSuccess: '✓',
  themeLight: '🌞',
  themeAuto: '🌤️',
  themeDark: '🌥️',
  heartSave: '🩶', // Not in favorites — click to save (gray, theme-neutral)
  heartSaved: '❤️', // Already in favorites — click to remove
  footerLink: '🔗', // Entur data attribution link
  footerReadme: '📘', // GitHub README link
  compass: '🧭', // GPS nearby-stops button (top-left toolbar)
  map: '🗺️', // OpenStreetMap button (top-left toolbar, below compass)
};

// Platform/Quay display symbols
// Defines the visual symbols used to represent different types of boarding locations.
// The symbol is selected using PLATFORM_SYMBOL_RULES (see below).
export const PLATFORM_SYMBOLS = {
  bay: '▣', // Square for bus bays (terminals with alphanumeric codes like B10, C2)
  gate: '◆', // Diamond for gates (single-letter codes at transit hubs like A, P)
  platform: '⚏', // Railroad track for train/metro platforms (numeric codes like 1, 2)
  stop: '▪', // Small square for tram/bus stops (simple letter codes)
  berth: '⚓', // Anchor for ferry/boat berths
  default: '•', // Bullet for unknown/unclassified quays
};

// Platform symbol selection rules
// Rules are evaluated in order; the first matching rule determines the symbol.
// Each rule has:
//   - transportMode: array of modes to match (from API), or null for any mode
//   - publicCodePattern: regex to match quay.publicCode, or null to skip pattern check
//   - symbol: key from PLATFORM_SYMBOLS to use
//
// The logic combines authoritative transport mode from the API with observable
// publicCode patterns to distinguish between different physical quay types
// (e.g., bus bay vs bus gate, both have transportMode=bus but different codes).
export const PLATFORM_SYMBOL_RULES = [
  // Water transport always gets berth symbol
  { transportMode: ['water'], publicCodePattern: null, symbol: 'berth' },

  // Bus/Coach with alphanumeric codes = bay (e.g., B10, C2, A18 at terminals)
  { transportMode: ['bus', 'coach'], publicCodePattern: /^[A-Z]\d+$/i, symbol: 'bay' },

  // Bus/Coach with single letter = gate (e.g., A, P, R at transit hubs)
  { transportMode: ['bus', 'coach'], publicCodePattern: /^[A-Z]$/i, symbol: 'gate' },

  // Bus/Coach fallback = stop
  { transportMode: ['bus', 'coach'], publicCodePattern: null, symbol: 'stop' },

  // Tram = stop
  { transportMode: ['tram'], publicCodePattern: null, symbol: 'stop' },

  // Rail/Metro with numeric codes = platform
  { transportMode: ['rail', 'metro'], publicCodePattern: /^\d+$/, symbol: 'platform' },

  // Rail/Metro fallback = platform
  { transportMode: ['rail', 'metro'], publicCodePattern: null, symbol: 'platform' },

  // Final fallback for any unmatched mode
  { transportMode: null, publicCodePattern: null, symbol: 'default' },
];

// Departure line display template
// Available placeholders:
//   {lineNumber}   - Line/route number (e.g., "L2", "81")
//   {destination}  - Destination name (e.g., "Ski", "Myrvoll stasjon")
//   {emoji}        - Transport mode emoji (e.g., 🚅, 🚌, 🚇)
//   {platform}     - Platform/gate display (stacked symbol+code)
//   {indicator}    - Realtime indicator (● for live data, ○ for scheduled)
//   {strike-open}  - Start of the cancellation strike range: cancelled rows
//                    strike exactly the text between {strike-open} and
//                    {strike-close}; non-cancelled rows render without them
//   {strike-close} - End of the cancellation strike range
//
// Template examples:
//   '{lineNumber} · {destination} {emoji}{platform}'       - Line first (old format)
//   '{destination} {indicator} {lineNumber} {emoji}{platform}' - Destination first with realtime indicator
//   '{destination} {emoji}{platform} ({lineNumber})'       - Line in parentheses
//   '{emoji} {lineNumber} - {destination}{platform}'       - Emoji first
//
// Note: {platform} is automatically empty if no platform info is available
export const DEPARTURE_LINE_TEMPLATE =
  '{strike-open}{destination} {indicator} {lineNumber} {emoji}{strike-close} {platform}';

// Departure time cell display template
// Available placeholders:
//   {time}      - Display clock time, HH:MM in the browser's local timezone,
//                 from the expected departure time (empty when unavailable)
//   {countdown} - Live countdown to departure (MM:SS, HH:MM:SS, or "Now")
//
// Only {countdown} is a live element; everything else is static text written
// once at render time. The clock may sit before or after the countdown; the
// separator is literal template text and stays static either way.
//
// Template examples:
//   '{countdown} → {time}'  — default: "03:20 → 14:05"
//   '{time} · {countdown}'  — clock first with middle-dot separator
//   '{countdown}'           — countdown only
export const DEPARTURE_TIME_TEMPLATE = '{countdown} → {time}';

// GPS nearby-stop search settings
export const GPS_MAX_RESULTS = 8; // maximum stop places returned in the dropdown
export const GPS_SEARCH_RADIUS_KM = 2; // search radius for Entur Geocoder (boundary.circle.radius, unit: km)

// GPS nearby-stop dropdown item template
// Available placeholders:
//   {name}      - Stop name (e.g. "Bergkrystallen")
//   {modes}     - Transport mode emojis (e.g. "🚇🚌"), empty string when unknown
//   {distance}  - Distance from current position with unit (e.g. "186m"), empty string when unavailable
//
// Post-processing collapses repeated spaces, so the line stays clean in all
// cases, including when {modes} or {distance} is empty.
//
// Examples:
//   '{name} 🏃‍➡️ {distance} {modes}'  — current: "Bergkrystallen 🏃‍➡️ 186m 🚇🚌"
//   '{name} {modes} · {distance}'     — "Bergkrystallen 🚇🚌 · 186m"
//   '{modes} {name} ({distance})'     — parenthesised distance: "🚇🚌 Bergkrystallen (186m)"
export const GPS_STOP_LINE_TEMPLATE = '{name} 🏃‍➡️ {distance} {modes}';

// Favorites dropdown item template
// Available placeholders:
//   {name}   - Station name (e.g. "Jernbanetorget, Oslo")
//   {modes}  - Transport mode emojis for the saved filter (e.g. "🚌🚇"),
//              empty string when all modes are selected (the default state)
//
// Examples:
//   '{name} {modes}'        — default: "Jernbanetorget, Oslo" or "Oslo S 🚅"
//   '{modes} {name}'        — emojis first: "🚅 Oslo S"
//   '{name} [{modes}]'      — bracketed: "Oslo S [🚅]"
export const STATION_LINE_TEMPLATE = '{name} {modes}';

// Station dropdown arrow symbols
// ARROW_COLLAPSED — symbol shown on the station title button when the dropdown is closed
// ARROW_EXPANDED  — symbol shown on the station title button when the dropdown is open
export const STATION_DROPDOWN = {
  ARROW_COLLAPSED: '🔻',
  ARROW_EXPANDED: '🔺',
};

// Scroll-more (pull-to-load-more) tuning
// SCROLL_STEPS        — Fibonacci-like departure count progression
// PULL_THRESHOLD      — pixels of upward drag required to trigger a load (touch/mouse)
// RESISTANCE          — drag resistance factor: higher = harder to pull (logarithmic curve)
// WHEEL_THRESHOLD     — accumulated wheel deltaY required to trigger a load (desktop)
// WHEEL_RESET_MS      — ms of wheel inactivity before the accumulator resets
// MAX_HINT_DURATION   — ms the "for more change in ⚙️" hint stays visible
// DEBOUNCE_MS         — minimum ms between consecutive load-more triggers (prevents double-fires)
// SYMBOL_ARROW        — symbol shown when more departures are available (pull-to-load)
// SYMBOL_MAX          — symbol shown when the maximum departure count is reached
export const SCROLL_MORE = {
  SCROLL_STEPS: [1, 2, 3, 5, 8, 13, 21],
  PULL_THRESHOLD: 200,
  WHEEL_THRESHOLD: 500,
  WHEEL_RESET_MS: 800,
  MAX_HINT_DURATION: 4000,
  /** Minimum ms between consecutive load-more triggers (debounce guard) */
  DEBOUNCE_MS: 600,
  /** Symbol shown on the scroll-more indicator when more departures can be loaded */
  SYMBOL_ARROW: '▼',
  /** Symbol shown on the scroll-more indicator when the maximum step is reached */
  SYMBOL_MAX: '●',
};
