/**
 * entur.cableway.test.mjs — combined aerial mode (cableway + funicular + lift)
 *
 * The app exposes one user-facing mode 'cableway' that bundles the three
 * JourneyPlanner TransportMode enum values cableway, funicular and lift.
 * Covers: token canonicalization, emoji mapping, server-side filter expansion,
 * end-to-end parsing of a funicular departure, and GPS mode extraction.
 */
import assert from 'assert/strict';
import { mapTokenToCanonical, SERVER_MODE_EXPANSION } from '../src/entur/modes.js';
import { buildVariants } from '../src/entur/query.js';
import { emojiForMode } from '../src/ui/mode-utils.js';
import { ALL_TRANSPORT_MODES, TRANSPORT_MODE_EMOJIS } from '../src/config.js';
import { fetchDepartures } from '../src/entur/index.js';
import { fetchNearbyStops } from '../src/entur/gps-search.js';

console.log('Running entur.cableway.test.mjs');

// ── 1. Token canonicalization ────────────────────────────────────────────────
// All three enum values must resolve to the single canonical mode — by
// explicit map entry, not by substring accident.
for (const token of ['cableway', 'funicular', 'lift']) {
  assert.strictEqual(mapTokenToCanonical(token), 'cableway', `token '${token}' → cableway`);
}
assert.strictEqual(mapTokenToCanonical('Funicular'), 'cableway', 'case-insensitive');
assert.strictEqual(mapTokenToCanonical('rail'), 'rail', 'existing mapping untouched');

// ── 2. Emoji mapping ─────────────────────────────────────────────────────────
assert.strictEqual(emojiForMode('cableway'), TRANSPORT_MODE_EMOJIS.cableway);
assert.ok(TRANSPORT_MODE_EMOJIS.cableway, 'cableway emoji is defined in config');
assert.strictEqual(emojiForMode('funicular'), TRANSPORT_MODE_EMOJIS.cableway);

// ── 3. Server-side filter expansion ─────────────────────────────────────────
// whiteListedModes: ["cableway"] alone would exclude funicular/lift
// departures server-side, so every filtered variant must carry the family.
assert.deepStrictEqual(
  SERVER_MODE_EXPANSION.get('cableway'),
  ['cableway', 'funicular', 'lift'],
  'expansion map lists the full aerial family'
);

const variants = buildVariants(['cableway', 'bus']);
for (const v of variants) {
  if (!v.opts.includeModes) continue;
  // Variants exist in lower- and upper-case forms, so compare case-insensitively.
  const filterJson = JSON.stringify(
    v.opts.variableValues ?? v.opts.modesLiteral ?? ''
  ).toLowerCase();
  assert.ok(filterJson.includes('funicular'), `variant '${v.name}' carries funicular`);
  assert.ok(filterJson.includes('lift'), `variant '${v.name}' carries lift`);
  assert.ok(filterJson.includes('bus'), `variant '${v.name}' keeps other selected modes`);
}
// No expansion for plain modes — the filter stays exactly what was selected.
const plain = buildVariants(['bus']);
for (const v of plain) {
  if (!v.opts.includeModes) continue;
  const filterJson = JSON.stringify(
    v.opts.variableValues ?? v.opts.modesLiteral ?? ''
  ).toLowerCase();
  assert.ok(!filterJson.includes('funicular'), `variant '${v.name}' not polluted by expansion`);
}

// ── 4. End-to-end parse: funicular departure classifies as cableway ─────────
const FUNICULAR_CALL = {
  destinationDisplay: { frontText: 'Mosetertoppen' },
  expectedDepartureTime: '2026-12-14T08:30:00+01:00',
  realtime: false,
  cancellation: false,
  quay: { id: 'NSR:Quay:1', publicCode: '1', stopPlace: { name: 'Hafjell Alpinsenter Gondol' } },
  serviceJourney: {
    transportMode: 'funicular',
    journeyPattern: { line: { publicCode: null, transportMode: 'cableway' } },
  },
};

const mockFetch = async () => ({
  ok: true,
  json: async () => ({ data: { stopPlace: { estimatedCalls: [FUNICULAR_CALL] } } }),
  headers: { get: () => 'application/json' },
});

const parsed = await fetchDepartures({
  stopId: 'NSR:StopPlace:61983',
  numDepartures: 5,
  modes: ['cableway'],
  apiUrl: 'http://fake',
  clientName: 'test',
  fetchFn: mockFetch,
});
assert.strictEqual(parsed.length, 1, 'funicular departure is returned');
assert.strictEqual(parsed[0].mode, 'cableway', 'funicular service classifies as cableway');

// ── 5. GPS mode extraction: geocoder aerial modes canonicalize ──────────────
const aerialStop = {
  features: [
    {
      properties: {
        layer: 'venue',
        id: 'NSR:StopPlace:61983',
        name: 'Hafjell Alpinsenter Gondol',
        distance: 0.5,
        mode: [{ funicular: null }],
      },
    },
    {
      properties: {
        layer: 'venue',
        id: 'NSR:StopPlace:61985',
        name: 'Mosetertoppen',
        distance: 0.6,
        category: ['liftStation', 'onstreetBus'],
      },
    },
  ],
};
const geoFetch = async () => ({
  ok: true,
  json: async () => aerialStop,
  headers: { get: () => 'application/json' },
});
const stops = await fetchNearbyStops({
  lat: 61.225,
  lon: 10.53,
  fetchFn: geoFetch,
});
assert.deepStrictEqual(stops[0].modes, ['cableway'], 'raw funicular mode canonicalizes');
assert.deepStrictEqual(
  stops[1].modes,
  ['cableway', 'bus'],
  'liftStation category maps into the aerial family'
);

// ── 6. Config registration ───────────────────────────────────────────────────
assert.ok(ALL_TRANSPORT_MODES.includes('cableway'), 'cableway is a selectable mode');

console.log('entur.cableway.test.mjs OK');
