/**
 * Manual integration test: mode-filter invariant against the live Entur API.
 * Not imported by tests/run.mjs — the suite stays hermetic. Run by hand with
 * `node tests/entur.mode-filter.real.test.mjs`.
 *
 * Invariant: for a server-filtered query, every parsed departure's mode must
 * be one of the requested modes. Entur filters on serviceJourney.transportMode,
 * and the parser resolves the same field first — so a bus+tram selection at a
 * station with rail-replacement services must yield only bus/tram rows, even
 * though the replacement services run on rail lines (e.g. R13 at Oslo S).
 */
import { fetchDepartures } from '../src/entur/index.js';

const TEST_NAME = 'entur.mode-filter.real.test.mjs';

// Live calls need a deadline. `fetchDepartures` has no signal option, so the
// timeout is attached at the fetch layer instead of per call.
const LIVE_TIMEOUT_MS = 15000;
const fetchWithTimeout = (url, opts = {}) =>
  fetch(url, { ...opts, signal: AbortSignal.timeout(LIVE_TIMEOUT_MS) });

const OSLO_S = 'NSR:StopPlace:59872';
const SELECTED_MODES = ['bus', 'tram'];

async function runTest() {
  console.log(`Running ${TEST_NAME} (uses real Entur API)`);
  console.log(`\n1. Fetching Oslo S departures, modes [${SELECTED_MODES.join(', ')}]`);

  const departures = await fetchDepartures({
    stopId: OSLO_S,
    numDepartures: 10,
    modes: SELECTED_MODES,
    clientName: 'test-mode-filter',
    fetchFn: fetchWithTimeout,
  });

  console.log(`   Found ${departures.length} departures`);

  const composition = {};
  for (const d of departures) {
    composition[d.mode ?? 'null'] = (composition[d.mode ?? 'null'] || 0) + 1;
  }
  console.log('   Mode composition:', JSON.stringify(composition));
  for (const d of departures.slice(0, 10)) {
    console.log(`     ${d.mode ?? '?'} | ${d.publicCode ?? '?'} | ${d.destination}`);
  }

  const violations = departures.filter((d) => !SELECTED_MODES.includes(d.mode));
  if (violations.length > 0) {
    console.error(
      `   ✗ ${violations.length} departure(s) outside the selection:`,
      violations.map((v) => `${v.mode}/${v.publicCode}`).join(', ')
    );
    process.exit(1);
  }

  console.log('   ✓ Invariant holds: every parsed mode is within the selection');
  console.log(`\n${TEST_NAME} OK`);
}

// Only run if fetch is available (browser or Node 18+)
if (typeof fetch === 'undefined') {
  console.log(`${TEST_NAME} SKIPPED: fetch not available`);
  process.exit(0);
} else {
  runTest().catch((err) => {
    console.error(`${TEST_NAME} FAILED:`, err.message);
    console.error(err.stack);
    process.exit(1);
  });
}
