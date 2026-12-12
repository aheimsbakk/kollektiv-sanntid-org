/**
 * entur.no-filter.test.mjs — tests for the REAL src/entur fetch layer's
 * client-side mode filtering when the server accepts no whiteListedModes.
 *
 * Scenario: every filtered query shape is rejected (GraphQL errors array);
 * the walk lands on the unfiltered variant. The fetcher must then honour the
 * caller's mode selection client-side, using the PARSED mode — the same
 * field Entur's whiteListedModes matches on — so rail-replacement services
 * (service = bus, line = rail) behave identically to server-filtered
 * responses.
 *
 * ORDERING NOTE: departures.js keeps the last good variant in module-level
 * state and the runner shares one module graph. This suite deliberately ends
 * on an unfiltered variant, so it is registered LAST in tests/run.mjs — no
 * later suite calls fetchDepartures.
 *
 * Hermetic: no browser, no network.
 */
import assert from 'node:assert/strict';
import { fetchDepartures } from '../src/entur/index.js';

console.log('Running entur.no-filter.test.mjs');

const okJson = (json) => ({
  ok: true,
  headers: { get: () => 'application/json' },
  json: async () => json,
});
const gqlRejected = () => okJson({ errors: [{ message: 'AST rejected' }] });

// Two calls: a rail-replacement bus (service = bus, line = rail) and a real
// train. Both carry the mode fields the unfiltered variant must request.
const fixture = {
  data: {
    stopPlace: {
      estimatedCalls: [
        {
          expectedDepartureTime: '2026-02-15T01:00:00Z',
          destinationDisplay: { frontText: 'Lillestrøm bussterminal' },
          situations: [],
          serviceJourney: {
            transportMode: 'bus',
            transportSubmode: 'railReplacementBus',
            journeyPattern: { line: { transportMode: 'rail', publicCode: 'R13' } },
          },
        },
        {
          expectedDepartureTime: '2026-02-15T01:05:00Z',
          destinationDisplay: { frontText: 'Drammen' },
          situations: [],
          serviceJourney: {
            transportMode: 'rail',
            journeyPattern: { line: { transportMode: 'rail', publicCode: 'R12' } },
          },
        },
      ],
    },
  },
};

// Reject every query that carries a mode filter; accept the unfiltered ones.
const queries = [];
const mockFetch = async (url, opts) => {
  const query = JSON.parse(opts.body).query;
  queries.push(query);
  return query.includes('whiteListedModes') ? gqlRejected() : okJson(fixture);
};

// ── Test 1: bus selection keeps the replacement, drops the train ─────────────
{
  queries.length = 0;
  const parsed = await fetchDepartures({
    stopId: 'X',
    numDepartures: 5,
    modes: ['bus'],
    apiUrl: 'http://fake',
    fetchFn: mockFetch,
  });

  const accepted = queries[queries.length - 1];
  assert.ok(
    !accepted.includes('whiteListedModes'),
    'the accepted variant must carry no mode filter'
  );
  assert.ok(
    /serviceJourney\s*\{[^}]*\btransportMode\b/.test(accepted),
    'the unfiltered variant must request serviceJourney.transportMode for client-side filtering'
  );

  assert.equal(parsed.length, 1, 'client-side filter must drop the train call');
  assert.equal(parsed[0].mode, 'bus', 'the replacement service resolves to bus');
  assert.equal(parsed[0].publicCode, 'R13', 'the replacement keeps its line number');
}

// ── Test 2: rail selection drops the replacement, keeps the train ────────────
{
  const parsed = await fetchDepartures({
    stopId: 'X',
    numDepartures: 5,
    modes: ['rail'],
    apiUrl: 'http://fake',
    fetchFn: mockFetch,
  });

  assert.equal(parsed.length, 1, 'client-side filter must drop the replacement bus');
  assert.equal(parsed[0].mode, 'rail', 'the real train survives the rail selection');
  assert.equal(parsed[0].publicCode, 'R12');
}

// ── Test 3: no mode selection means no client-side filtering ─────────────────
{
  const parsed = await fetchDepartures({
    stopId: 'X',
    numDepartures: 5,
    modes: [],
    apiUrl: 'http://fake',
    fetchFn: mockFetch,
  });

  assert.equal(parsed.length, 2, 'an empty selection returns everything the server sent');
}

console.log('entur.no-filter.test.mjs OK');
