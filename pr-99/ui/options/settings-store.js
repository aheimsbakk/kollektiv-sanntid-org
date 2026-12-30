// settings-store.js — input validation and change detection for the options panel
import { ALL_TRANSPORT_MODES, SETTINGS_LIMITS } from '../../config.js';

/**
 * Validate and normalise raw form values against defaults.
 * Enforces the shared SETTINGS_LIMITS bounds (clamp, never reject) and fills
 * missing fields.
 * @param {object} raw   — { STATION_NAME, STOP_ID, LAT, LON, NUM_DEPARTURES, FETCH_INTERVAL, TRANSPORT_MODES, TEXT_SIZE }
 * @param {object} defaults
 * @returns {object} normalised options object
 */
export function validateOptions(raw, defaults) {
  let numDepartures = Number(raw.NUM_DEPARTURES) || defaults.NUM_DEPARTURES;
  numDepartures = Math.min(
    SETTINGS_LIMITS.NUM_DEPARTURES_MAX,
    Math.max(SETTINGS_LIMITS.NUM_DEPARTURES_MIN, numDepartures)
  );

  let fetchInterval = Number(raw.FETCH_INTERVAL) || defaults.FETCH_INTERVAL;
  fetchInterval = Math.min(
    SETTINGS_LIMITS.FETCH_INTERVAL_MAX,
    Math.max(SETTINGS_LIMITS.FETCH_INTERVAL_MIN, fetchInterval)
  );

  const modes =
    Array.isArray(raw.TRANSPORT_MODES) && raw.TRANSPORT_MODES.length
      ? raw.TRANSPORT_MODES
      : ALL_TRANSPORT_MODES;

  return {
    STATION_NAME: raw.STATION_NAME || defaults.STATION_NAME,
    STOP_ID: raw.STOP_ID || null,
    LAT: typeof raw.LAT === 'number' ? raw.LAT : null,
    LON: typeof raw.LON === 'number' ? raw.LON : null,
    NUM_DEPARTURES: numDepartures,
    FETCH_INTERVAL: fetchInterval,
    TRANSPORT_MODES: modes,
    TEXT_SIZE: raw.TEXT_SIZE || defaults.TEXT_SIZE || 'large',
  };
}

/**
 * Returns true if any field differs between two options objects.
 * TRANSPORT_MODES compared as sorted JSON.
 */
export function diffOptions(a, b) {
  return (
    a.STATION_NAME !== b.STATION_NAME ||
    a.STOP_ID !== b.STOP_ID ||
    a.NUM_DEPARTURES !== b.NUM_DEPARTURES ||
    a.FETCH_INTERVAL !== b.FETCH_INTERVAL ||
    a.TEXT_SIZE !== b.TEXT_SIZE ||
    JSON.stringify((a.TRANSPORT_MODES || []).slice().sort()) !==
      JSON.stringify((b.TRANSPORT_MODES || []).slice().sort())
  );
}
