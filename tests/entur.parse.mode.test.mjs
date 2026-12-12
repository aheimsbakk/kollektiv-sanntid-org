import assert from 'assert/strict';
import { parseEnturResponse } from '../src/entur/index.js';

console.log('Running entur.parse.mode.test.mjs');

const fakeResponse = {
  data: {
    stopPlace: {
      estimatedCalls: [
        {
          expectedDepartureTime: '2026-02-15T01:00:00Z',
          destinationDisplay: { frontText: 'Central' },
          situations: [],
          serviceJourney: {
            journeyPattern: { line: { transportMode: 'BUS', publicCode: '31' } },
          },
        },
        {
          expectedDepartureTime: '2026-02-15T01:05:00Z',
          destinationDisplay: { frontText: 'Harbor' },
          situations: [],
          serviceJourney: {
            journeyPattern: { line: { transportMode: 'TRAM', publicCode: '12' } },
          },
        },
        // Rail-replacement service: Entur reports the OPERATING VEHICLE on
        // serviceJourney.transportMode ('bus') while the line stays 'rail'.
        // The service mode must win — it is the field whiteListedModes
        // filters on, so display and filter agree.
        {
          expectedDepartureTime: '2026-02-15T01:10:00Z',
          destinationDisplay: { frontText: 'Lillestrøm bussterminal' },
          situations: [],
          serviceJourney: {
            transportMode: 'bus',
            transportSubmode: 'railReplacementBus',
            journeyPattern: { line: { transportMode: 'rail', publicCode: 'R13' } },
          },
        },
        // Service mode and line mode agree — priority change must not alter
        // the result for normal services.
        {
          expectedDepartureTime: '2026-02-15T01:15:00Z',
          destinationDisplay: { frontText: 'Drammen' },
          situations: [],
          serviceJourney: {
            transportMode: 'rail',
            journeyPattern: { line: { transportMode: 'rail', publicCode: 'L2' } },
          },
        },
        // Unmappable service mode (air is not a supported app mode): fall
        // through to the line's mode instead of losing the mode entirely.
        {
          expectedDepartureTime: '2026-02-15T01:20:00Z',
          destinationDisplay: { frontText: 'Airport' },
          situations: [],
          serviceJourney: {
            transportMode: 'air',
            journeyPattern: { line: { transportMode: 'rail', publicCode: 'RE10' } },
          },
        },
      ],
    },
  },
};

const parsed = parseEnturResponse(fakeResponse);
assert(Array.isArray(parsed), 'parsed should be array');
assert(parsed.length === 5, 'should parse five departures');
assert(parsed[0].mode === 'bus', 'first item should have normalized mode "bus"');
assert(parsed[1].mode === 'tram', 'second item should have normalized mode "tram"');
assert(
  parsed[2].mode === 'bus',
  'rail-replacement service must resolve to the operating vehicle mode (bus)'
);
assert(parsed[2].publicCode === 'R13', 'rail-replacement keeps the line number');
assert(parsed[3].mode === 'rail', 'agreeing service/line modes resolve to rail');
assert(parsed[4].mode === 'rail', 'unmappable service mode falls back to the line mode');

console.log('entur.parse.mode.test.mjs OK');
