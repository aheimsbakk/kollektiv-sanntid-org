/**
 * gps-dropdown-items.js — Node builders for the GPS nearby-stops dropdown
 *
 * Split from gps-dropdown.js: pure DOM construction for the dropdown's
 * status messages and stop items. Component state (open/close, keyboard
 * navigation, geolocation flow) stays in gps-dropdown.js; the stop registry
 * (stopsMap) is owned there and passed in so delegated clicks keep working
 * without per-item listeners.
 */

import { ALL_TRANSPORT_MODES, TRANSPORT_MODE_EMOJIS, GPS_STOP_LINE_TEMPLATE } from '../config.js';
import { t } from '../i18n.js';

/**
 * Build a mode-emoji string for the given modes array.
 * Only includes known transport modes; unknown modes are silently skipped.
 *
 * @param {string[]} modes
 * @returns {string}
 */
function getModeEmojis(modes) {
  if (!Array.isArray(modes) || modes.length === 0) return '';
  return modes
    .map((m) => String(m).toLowerCase())
    .filter((m) => ALL_TRANSPORT_MODES.includes(m))
    .map((m) => TRANSPORT_MODE_EMOJIS[m] || '')
    .filter(Boolean)
    .join('');
}

/** Build a plain status / error message node. */
export function statusNode(text, isError = false) {
  const el = document.createElement('div');
  el.className = 'gps-dropdown-status' + (isError ? ' gps-dropdown-error' : '');
  el.textContent = text;
  return el;
}

/**
 * Build a clickable stop item from a fetchNearbyStops result entry.
 * The stop data is registered in stopsMap so the delegated listener can
 * retrieve it without attaching a per-item event listener (Rule §11).
 *
 * @param {object} stop - fetchNearbyStops result entry
 * @param {Map<Element, object>} stopsMap - element → stop registry owned by the dropdown
 * @returns {HTMLButtonElement}
 */
export function buildStopItem(stop, stopsMap) {
  const item = document.createElement('button');
  item.className = 'gps-dropdown-item';
  item.type = 'button';
  item.setAttribute('role', 'option');

  // Render from GPS_STOP_LINE_TEMPLATE.
  // {distance} includes the unit (e.g. "186m"); empty string when unavailable.
  const distStr = stop.distance != null ? `${stop.distance}${t('gpsMeters')}` : '';
  const text = GPS_STOP_LINE_TEMPLATE.replace('{name}', stop.name)
    .replace('{modes}', getModeEmojis(stop.modes))
    .replace('{distance}', distStr)
    .replace(/[ \t]{2,}/g, ' ') // collapse double spaces when {modes} is empty
    .trim();
  item.textContent = text;

  // Stable id so aria-activedescendant can reference the highlighted option
  item.id = 'gps-item-' + stopsMap.size;

  // Register stop data keyed by element — no per-item listener needed.
  stopsMap.set(item, stop);

  return item;
}
