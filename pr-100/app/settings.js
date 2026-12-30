/**
 * settings.js — Settings persistence and text-size management
 *
 * Responsibilities:
 *   - Load persisted settings from localStorage into DEFAULTS
 *   - Save current DEFAULTS back to localStorage
 *   - Apply text-size CSS class to <html>
 */

import { DEFAULTS, ALL_TRANSPORT_MODES, SETTINGS_LIMITS } from '../config.js';

const STORAGE_KEY = 'departure:settings';

/** All supported text-size CSS class names */
const TEXT_SIZE_CLASSES = [
  'text-size-tiny',
  'text-size-small',
  'text-size-medium',
  'text-size-large',
  'text-size-xlarge',
];

/** Valid text-size tokens */
const VALID_TEXT_SIZES = ['tiny', 'small', 'medium', 'large', 'xlarge'];

/** Valid transport mode tokens — canonical list from config.js */
const VALID_MODES = ALL_TRANSPORT_MODES;

/**
 * Load persisted settings from localStorage into DEFAULTS.
 * Only known keys are merged, and each value is validated for type and range
 * before being applied — prevents prototype pollution and corrupt-storage bugs.
 * (Rule §5: validate all external inputs.)
 */
export function loadSettings() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;

    if (typeof parsed.STATION_NAME === 'string') {
      DEFAULTS.STATION_NAME = parsed.STATION_NAME;
    }
    if (typeof parsed.STOP_ID === 'string' || parsed.STOP_ID === null) {
      DEFAULTS.STOP_ID = parsed.STOP_ID;
    }
    if (
      typeof parsed.NUM_DEPARTURES === 'number' &&
      Number.isFinite(parsed.NUM_DEPARTURES) &&
      parsed.NUM_DEPARTURES >= SETTINGS_LIMITS.NUM_DEPARTURES_MIN &&
      parsed.NUM_DEPARTURES <= SETTINGS_LIMITS.NUM_DEPARTURES_MAX
    ) {
      DEFAULTS.NUM_DEPARTURES = Math.floor(parsed.NUM_DEPARTURES);
    }
    if (
      typeof parsed.FETCH_INTERVAL === 'number' &&
      Number.isFinite(parsed.FETCH_INTERVAL) &&
      parsed.FETCH_INTERVAL >= SETTINGS_LIMITS.FETCH_INTERVAL_MIN &&
      parsed.FETCH_INTERVAL <= SETTINGS_LIMITS.FETCH_INTERVAL_MAX
    ) {
      DEFAULTS.FETCH_INTERVAL = Math.floor(parsed.FETCH_INTERVAL);
    }
    if (Array.isArray(parsed.TRANSPORT_MODES)) {
      const modes = parsed.TRANSPORT_MODES.filter(
        (m) => typeof m === 'string' && VALID_MODES.includes(m)
      );
      if (modes.length > 0) DEFAULTS.TRANSPORT_MODES = modes;
    }
    if (typeof parsed.TEXT_SIZE === 'string' && VALID_TEXT_SIZES.includes(parsed.TEXT_SIZE)) {
      DEFAULTS.TEXT_SIZE = parsed.TEXT_SIZE;
    }
    // GPS coordinates — stored so the OSM button works after reload / share-link import
    if (
      typeof parsed.LAT === 'number' &&
      Number.isFinite(parsed.LAT) &&
      parsed.LAT >= -90 &&
      parsed.LAT <= 90
    ) {
      DEFAULTS.LAT = parsed.LAT;
    }
    if (
      typeof parsed.LON === 'number' &&
      Number.isFinite(parsed.LON) &&
      parsed.LON >= -180 &&
      parsed.LON <= 180
    ) {
      DEFAULTS.LON = parsed.LON;
    }
  } catch (err) {
    console.warn('[settings] Failed to load settings from localStorage', err);
  }
}

/**
 * Persist only user-preference keys to localStorage.
 * This module is the sole owner of the `departure:settings` key: every write
 * path (options-panel apply, station selection) goes through here after the
 * shared DEFAULTS state has been updated.
 * Runtime/config constants (CLIENT_NAME, API_URL, GITHUB_URL, NUM_FAVORITES)
 * are intentionally excluded — serialising them would cause stale values to
 * override the correct config.js defaults on the next load.
 */
export function saveSettings() {
  try {
    const toSave = {
      STATION_NAME: DEFAULTS.STATION_NAME,
      STOP_ID: DEFAULTS.STOP_ID,
      NUM_DEPARTURES: DEFAULTS.NUM_DEPARTURES,
      FETCH_INTERVAL: DEFAULTS.FETCH_INTERVAL,
      TRANSPORT_MODES: DEFAULTS.TRANSPORT_MODES,
      TEXT_SIZE: DEFAULTS.TEXT_SIZE,
      // GPS coords — persisted so the OSM button survives reload and share-link import
      LAT: typeof DEFAULTS.LAT === 'number' ? DEFAULTS.LAT : null,
      LON: typeof DEFAULTS.LON === 'number' ? DEFAULTS.LON : null,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  } catch (err) {
    console.warn('[settings] Failed to save settings to localStorage', err);
  }
}

/**
 * Apply the given text-size class to <html>, removing any previous one.
 * @param {string} size - One of: tiny | small | medium | large | xlarge
 */
export function applyTextSize(size) {
  try {
    document.documentElement.classList.remove(...TEXT_SIZE_CLASSES);
    document.documentElement.classList.add(`text-size-${size || 'medium'}`);
  } catch (err) {
    console.warn('[settings] Failed to apply text-size class', err);
  }
}
