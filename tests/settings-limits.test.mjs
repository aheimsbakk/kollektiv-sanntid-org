/**
 * @file tests/settings-limits.test.mjs — regression tests for the shared
 * SETTINGS_LIMITS bounds: the storage loader rejects out-of-range values and
 * the options-panel validator clamps them, so the same numbers mean the same
 * thing on every settings path (share-link decoding is covered in
 * share-link.test.mjs, test 8).
 *
 * Hermetic: in-memory localStorage stub; DEFAULTS snapshot restored at the end.
 */
import assert from 'node:assert/strict';

console.log('Running settings-limits.test.mjs');

// ── localStorage stub (convention: later suites overwrite it) ────────────────
const store = {};
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => {
    store[k] = String(v);
  },
};

const { DEFAULTS, SETTINGS_LIMITS } = await import('../src/config.js');
const { loadSettings } = await import('../src/app/settings.js');
const { validateOptions } = await import('../src/ui/options/settings-store.js');

// Snapshot the keys loadSettings may touch so later suites see clean values.
const snapshot = {
  NUM_DEPARTURES: DEFAULTS.NUM_DEPARTURES,
  FETCH_INTERVAL: DEFAULTS.FETCH_INTERVAL,
};

function loadWith(payload) {
  store['departure:settings'] = JSON.stringify(payload);
  loadSettings();
}

// ── 1. loadSettings accepts values inside the shared bounds ─────────────────
DEFAULTS.NUM_DEPARTURES = 5;
DEFAULTS.FETCH_INTERVAL = 60;
loadWith({ NUM_DEPARTURES: 100, FETCH_INTERVAL: 600 });
assert.equal(DEFAULTS.NUM_DEPARTURES, 100, 'max departures accepted');
assert.equal(DEFAULTS.FETCH_INTERVAL, 600, 'max interval accepted');

DEFAULTS.NUM_DEPARTURES = 5;
DEFAULTS.FETCH_INTERVAL = 60;
loadWith({ NUM_DEPARTURES: 1, FETCH_INTERVAL: 20 });
assert.equal(DEFAULTS.NUM_DEPARTURES, 1, 'min departures accepted');
assert.equal(DEFAULTS.FETCH_INTERVAL, 20, 'min interval accepted');

// ── 2. loadSettings rejects out-of-range values (keeps the current one) ─────
DEFAULTS.NUM_DEPARTURES = 5;
DEFAULTS.FETCH_INTERVAL = 60;
loadWith({ NUM_DEPARTURES: 101, FETCH_INTERVAL: 601 });
assert.equal(DEFAULTS.NUM_DEPARTURES, 5, '101 departures rejected, previous value kept');
assert.equal(DEFAULTS.FETCH_INTERVAL, 60, '601s interval rejected, previous value kept');

DEFAULTS.NUM_DEPARTURES = 5;
DEFAULTS.FETCH_INTERVAL = 60;
loadWith({ NUM_DEPARTURES: 0, FETCH_INTERVAL: 10 });
assert.equal(DEFAULTS.NUM_DEPARTURES, 5, '0 departures rejected');
assert.equal(DEFAULTS.FETCH_INTERVAL, 60, '10s interval rejected (shared min is 20)');

// ── 3. validateOptions clamps into the shared bounds ────────────────────────
const defaults = { NUM_DEPARTURES: 5, FETCH_INTERVAL: 60 };

const clampedHigh = validateOptions({ NUM_DEPARTURES: 150, FETCH_INTERVAL: 900 }, defaults);
assert.equal(clampedHigh.NUM_DEPARTURES, SETTINGS_LIMITS.NUM_DEPARTURES_MAX, 'high clamp');
assert.equal(clampedHigh.FETCH_INTERVAL, SETTINGS_LIMITS.FETCH_INTERVAL_MAX, 'high clamp');

const clampedLow = validateOptions({ NUM_DEPARTURES: -5, FETCH_INTERVAL: 5 }, defaults);
assert.equal(clampedLow.NUM_DEPARTURES, SETTINGS_LIMITS.NUM_DEPARTURES_MIN, 'low clamp');
assert.equal(clampedLow.FETCH_INTERVAL, SETTINGS_LIMITS.FETCH_INTERVAL_MIN, 'low clamp');

const inRange = validateOptions({ NUM_DEPARTURES: 42, FETCH_INTERVAL: 90 }, defaults);
assert.equal(inRange.NUM_DEPARTURES, 42, 'in-range departures untouched');
assert.equal(inRange.FETCH_INTERVAL, 90, 'in-range interval untouched');

// ── Restore globals for the rest of the runner ──────────────────────────────
DEFAULTS.NUM_DEPARTURES = snapshot.NUM_DEPARTURES;
DEFAULTS.FETCH_INTERVAL = snapshot.FETCH_INTERVAL;
delete store['departure:settings'];

console.log('settings-limits.test.mjs OK');
