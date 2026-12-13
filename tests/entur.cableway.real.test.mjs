/**
 * Manual integration test: combined aerial mode against the live Entur API.
 * Not imported by tests/run.mjs — the suite stays hermetic. Run by hand with
 * `node tests/entur.cableway.real.test.mjs`.
 *
 * Destination: Hafjell Alpinsenter Gondol (NSR:StopPlace:61983), served by
 * the Hafjell gondola lines whose serviceJourney.transportMode is 'cableway'.
 *
 * Invariants:
 *   1. With the user-facing mode ['cableway'] selected, the server-side
 *      filter (expanded to cableway,funicular,lift) is accepted and every
 *      parsed departure classifies as 'cableway'.
 *   2. With ['bus'] selected, no gondola departures leak through.
 *   3. Departures at a funicular stop (Fløibanen, NSR:StopPlace:58066) would
 *      classify the same way — checked opportunistically when the timetable
 *      has data (the funicular is seasonal/daily; empty data is not a failure).
 */
import assert from 'assert/strict';
import { fetchDepartures } from '../src/entur/index.js';

const TEST_NAME = 'entur.cableway.real.test.mjs';

const LIVE_TIMEOUT_MS = 15000;
const fetchWithTimeout = (url, opts = {}) =>
  fetch(url, { ...opts, signal: AbortSignal.timeout(LIVE_TIMEOUT_MS) });

const HAFJELL_GONDOL = 'NSR:StopPlace:61983';
const FLOIBANEN = 'NSR:StopPlace:58066';

async function runTest() {
  console.log(`Running ${TEST_NAME} (uses real Entur API)`);

  // ── Invariant 1: cableway selection returns and classifies gondola rides ──
  console.log(`\n1. Fetching Hafjell Alpinsenter Gondol, modes [cableway]`);
  const departures = await fetchDepartures({
    stopId: HAFJELL_GONDOL,
    numDepartures: 10,
    modes: ['cableway'],
    clientName: 'test-cableway-real',
    fetchFn: fetchWithTimeout,
  });
  console.log(`   Found ${departures.length} departures`);

  if (departures.length === 0) {
    throw new Error('Expected gondola departures — none returned. Is the lift out of season?');
  }
  for (const d of departures) {
    assert(d.mode === 'cableway', `departure mode must be 'cableway', got '${d.mode}'`);
  }
  console.log(
    `   ✓ All departures classify as 'cableway' (next: ${departures[0].destination} at ${
      departures[0].expectedDepartureISO ?? '?'
    })`
  );

  // ── Invariant 2: an unrelated mode excludes the gondola ──────────────────
  console.log(`\n2. Fetching same stop, modes [bus]`);
  const busOnly = await fetchDepartures({
    stopId: HAFJELL_GONDOL,
    numDepartures: 10,
    modes: ['bus'],
    clientName: 'test-cableway-real',
    fetchFn: fetchWithTimeout,
  });
  console.log(`   Found ${busOnly.length} departures`);
  assert.strictEqual(busOnly.length, 0, 'gondola departures must not appear under bus filter');
  console.log(`   ✓ No departures leak through the bus filter`);

  // ── Invariant 3 (opportunistic): funicular stop classifies as cableway ───
  console.log(`\n3. Fetching Fløibanen (funicular), modes [cableway]`);
  const floi = await fetchDepartures({
    stopId: FLOIBANEN,
    numDepartures: 10,
    modes: ['cableway'],
    clientName: 'test-cableway-real',
    fetchFn: fetchWithTimeout,
  });
  if (floi.length === 0) {
    console.log('   – No Fløibanen departures in the timetable right now (skipped, not failed)');
  } else {
    for (const d of floi) {
      assert(d.mode === 'cableway', `Fløibanen departure mode must be 'cableway', got '${d.mode}'`);
    }
    console.log(`   ✓ ${floi.length} funicular departures classify as 'cableway'`);
  }

  console.log(`\n${TEST_NAME} OK`);
}

runTest().catch((err) => {
  console.error(`\n${TEST_NAME} FAILED:`, err.message);
  process.exit(1);
});
