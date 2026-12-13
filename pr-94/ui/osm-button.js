/**
 * osm-button.js — OpenStreetMap map button
 *
 * Responsibilities:
 *   - Render a single .header-btn button with the 🗺️ emoji
 *   - On click: build an OSM Transport Layer URL from the current station
 *     coordinates and open it in a new tab; the board tab is never
 *     navigated
 *   - When no coordinates are available, show a transient status message
 *     below the button using the same style as the GPS dropdown status text
 *   - Expose updateTooltip() so language changes are applied without re-mounting
 *
 * URL format (per docs/openstreetmap/howto.md):
 *   https://www.openstreetmap.org/?mlat={lat}&mlon={lon}&zoom=16&layers=T
 */

import { UI_EMOJIS } from '../config.js';
import { t } from '../i18n.js';

/** Zoom level chosen for ~500 m radius view (see docs/openstreetmap/howto.md). */
const OSM_ZOOM = 16;

/** OSM base URL */
const OSM_BASE = 'https://www.openstreetmap.org/';

/**
 * Build an OpenStreetMap Transport Layer URL for a given coordinate.
 *
 * @param {number} lat - WGS 84 latitude
 * @param {number} lon - WGS 84 longitude
 * @returns {string} Full OSM URL with pin marker and Transport layer
 */
export function buildOsmUrl(lat, lon) {
  if (typeof lat !== 'number' || typeof lon !== 'number') {
    throw new TypeError('lat and lon must be numbers');
  }
  // Round to 6 decimal places (~11 cm precision) — sufficient for transit stops
  const latStr = lat.toFixed(6);
  const lonStr = lon.toFixed(6);
  return `${OSM_BASE}?mlat=${latStr}&mlon=${lonStr}&zoom=${OSM_ZOOM}&layers=T`;
}

/**
 * Create the OSM map button element.
 *
 * @param {Function} getCoords - Returns { lat: number|null, lon: number|null }
 *   for the currently active station. Called on every click so it always
 *   reflects the live state without closures capturing stale values.
 * @returns {HTMLButtonElement} Button element; exposes .updateTooltip() and .statusEl
 */
export function createOsmButton(getCoords) {
  const btn = document.createElement('button');
  btn.className = 'header-btn osm-btn';
  btn.type = 'button';
  btn.tabIndex = 1; // Shares the left-bar tab order with the compass button
  btn.textContent = UI_EMOJIS.map;
  btn.title = t('osmTooltip');
  btn.setAttribute('aria-label', t('osmTooltip'));

  // Status shell — mirrors .gps-dropdown-menu (bg, padding:6px, shadow)
  // Contains an inner text node that mirrors .gps-dropdown-status.gps-dropdown-error
  // (padding:8px, danger color) — exact same two-level structure as GPS dropdown.
  const statusShell = document.createElement('div');
  statusShell.className = 'osm-status';

  const statusInner = document.createElement('div');
  statusInner.className = 'gps-dropdown-status gps-dropdown-error';
  statusInner.setAttribute('aria-live', 'polite');
  statusShell.appendChild(statusInner);

  let _onDocClick = null;

  function hideStatus() {
    statusShell.classList.remove('visible');
    if (_onDocClick) {
      document.removeEventListener('click', _onDocClick);
      _onDocClick = null;
    }
  }

  function showStatus(msg) {
    statusInner.textContent = msg;
    statusShell.classList.add('visible');

    // Dismiss on any click outside the OSM container (the status shell's parent)
    if (_onDocClick) {
      document.removeEventListener('click', _onDocClick);
    }
    _onDocClick = (e) => {
      const container = statusShell.parentElement;
      if (!container || !container.contains(e.target)) {
        hideStatus();
      }
    };
    // Defer by one tick so the current click that triggered showStatus doesn't
    // immediately dismiss the message.
    setTimeout(() => document.addEventListener('click', _onDocClick), 0);
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();

    const coords = getCoords();
    if (coords == null || typeof coords.lat !== 'number' || typeof coords.lon !== 'number') {
      showStatus(t('osmNoCoords'));
      return;
    }

    // New tab keeps the board state intact (README + BLUEPRINT promise this).
    // There is no same-tab fallback: with `noopener` the return value is
    // always null, so a blocked pop-up is indistinguishable from success,
    // and navigating the board tab would destroy the state the new tab
    // protects.
    const url = buildOsmUrl(coords.lat, coords.lon);
    window.open(url, '_blank', 'noopener,noreferrer');
  });

  /** Re-read translation after a language change (called by onLanguageChange). */
  btn.updateTooltip = function () {
    btn.title = t('osmTooltip');
    btn.setAttribute('aria-label', t('osmTooltip'));
  };

  // Expose shell so gps-bar.js can mount it inside the container
  btn.statusEl = statusShell;

  return btn;
}
