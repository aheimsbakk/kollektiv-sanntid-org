// Share button component for sharing departure board configuration via URL
import { t } from '../i18n.js';
import { UI_EMOJIS, ALL_TRANSPORT_MODES, SETTINGS_LIMITS } from '../config.js';

/**
 * Encode settings to compact base64 URL parameter
 * Uses minimal array format: [name, stopId, modes, lat, lon]
 * lat/lon are numbers or null when coordinates are not available.
 * @param {Object} settings - Full settings object
 * @returns {string} Base64-encoded compact settings
 */
export function encodeSettings(settings) {
  try {
    // Encode as compact array: [name, stopId, modes, lat, lon]
    // lat/lon are null when not available (e.g. manually-typed station)
    const lat = typeof settings.LAT === 'number' ? settings.LAT : null;
    const lon = typeof settings.LON === 'number' ? settings.LON : null;
    const data = [settings.STATION_NAME, settings.STOP_ID, settings.TRANSPORT_MODES, lat, lon];

    const json = JSON.stringify(data);
    // Use TextEncoder for correct UTF-8 → binary → base64 (replaces deprecated unescape/encodeURIComponent trick)
    const bytes = new TextEncoder().encode(json);
    // Safe loop: spreading a large Uint8Array as function arguments can exceed
    // the engine's maximum argument count and throw RangeError for long station
    // names (user-controlled input). Iterate instead.
    let binary = '';
    for (const b of bytes) binary += String.fromCharCode(b);
    const base64 = btoa(binary);

    // Make URL-safe
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  } catch (e) {
    console.warn('Failed to encode settings:', e.message);
    return null;
  }
}

/**
 * Decode and validate settings from base64 URL parameter
 * Supports the current 5-element format, the previous 3-element format,
 * and the legacy 7-element array / object formats.
 * @param {string} encoded - Base64-encoded string
 * @returns {Object|null} Validated settings object or null if invalid
 */
export function decodeSettings(encoded) {
  try {
    // Restore URL-safe base64 to standard base64
    let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');

    // Add padding if needed
    while (base64.length % 4) {
      base64 += '=';
    }

    // Use TextDecoder for correct base64 → binary → UTF-8 (replaces deprecated escape/decodeURIComponent trick)
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const data = JSON.parse(json);

    // Support array formats:
    // - Current: [name, stopId, modes, lat, lon]  (5 elements, v1.40+)
    // - Previous: [name, stopId, modes]            (3 elements, v1.24–v1.39)
    // - Legacy: [name, stopId, modes, departures, interval, size, lang] (7 elements)
    // - Also legacy object format: {n, s, m, d, i, t, l}
    let n, s, m, d, i, t, l, coordLat, coordLon;

    if (Array.isArray(data)) {
      if (data.length >= 7) {
        // Legacy format: [name, stopId, modes, departures, interval, size, lang]
        [n, s, m, d, i, t, l] = data;
      } else if (data.length >= 5) {
        // Current format: [name, stopId, modes, lat, lon]
        [n, s, m, coordLat, coordLon] = data;
      } else if (data.length >= 3) {
        // Previous format: [name, stopId, modes]
        [n, s, m] = data;
      } else {
        return null; // Invalid array length
      }
    } else {
      // Legacy object format
      ({ n, s, m, d, i, t, l } = data);
    }

    // Validate all fields.
    // Optional fields (numDepartures, fetchInterval, textSize, language, lat, lon) are
    // initialised to null so callers can distinguish "field was present in the
    // URL" from "field was absent and we fell back to a hardcoded default".
    // The 3-element new format only contains stationName / stopId / transportModes;
    // all other fields stay null and must NOT overwrite existing localStorage data.
    const settings = {
      stationName: null,
      stopId: null,
      transportModes: [],
      numDepartures: null,
      fetchInterval: null,
      textSize: null,
      language: null,
      /** WGS 84 latitude decoded from the share URL, or null when absent */
      lat: null,
      /** WGS 84 longitude decoded from the share URL, or null when absent */
      lon: null,
    };

    // Validate station name (required string)
    if (typeof n === 'string' && n.length > 0 && n.length < 200) {
      settings.stationName = n;
    } else {
      return null;
    }

    // Validate stop ID (required string, NSR format)
    if (typeof s === 'string' && s.length > 0 && s.length < 100) {
      settings.stopId = s;
    } else {
      return null;
    }

    // Validate transport modes (array of valid modes)
    if (Array.isArray(m)) {
      const modes = m.filter((mode) => ALL_TRANSPORT_MODES.includes(mode));
      settings.transportModes = modes.length > 0 ? modes : ALL_TRANSPORT_MODES;
    } else {
      settings.transportModes = ALL_TRANSPORT_MODES;
    }

    // Number of departures — clamp into the shared limits (legacy format only).
    // Out-of-range values are clamped rather than dropped, so a link built
    // under different limits still applies a valid setting.
    if (typeof d === 'number' && Number.isFinite(d)) {
      settings.numDepartures = Math.min(
        SETTINGS_LIMITS.NUM_DEPARTURES_MAX,
        Math.max(SETTINGS_LIMITS.NUM_DEPARTURES_MIN, Math.floor(d))
      );
    }

    // Fetch interval — clamp into the shared limits (legacy format only).
    if (typeof i === 'number' && Number.isFinite(i)) {
      settings.fetchInterval = Math.min(
        SETTINGS_LIMITS.FETCH_INTERVAL_MAX,
        Math.max(SETTINGS_LIMITS.FETCH_INTERVAL_MIN, Math.floor(i))
      );
    }

    // Validate text size (one of the valid sizes) - only from legacy format
    const validSizes = ['tiny', 'small', 'medium', 'large', 'xlarge'];
    if (typeof t === 'string' && validSizes.includes(t)) {
      settings.textSize = t;
    }

    // Validate language (2-3 letter code) - only from legacy format
    if (typeof l === 'string' && /^[a-z]{2,3}$/.test(l)) {
      settings.language = l;
    }

    // Validate GPS coordinates — present in the 5-element current format only
    // Latitude: -90 to +90; Longitude: -180 to +180 (strict WGS 84 bounds)
    if (
      typeof coordLat === 'number' &&
      Number.isFinite(coordLat) &&
      coordLat >= -90 &&
      coordLat <= 90
    ) {
      settings.lat = coordLat;
    }
    if (
      typeof coordLon === 'number' &&
      Number.isFinite(coordLon) &&
      coordLon >= -180 &&
      coordLon <= 180
    ) {
      settings.lon = coordLon;
    }

    return settings;
  } catch (e) {
    console.warn('Failed to decode settings:', e.message);
    return null;
  }
}

/**
 * Create share button component
 * @param {Function} getSettings - Function that returns current settings object
 * @returns {Object} { button, showUrlBox }
 */
export function createShareButton(getSettings) {
  const button = document.createElement('button');
  button.className = 'header-btn share-button';
  button.setAttribute('aria-label', t('shareBoard'));
  button.title = t('shareBoard');
  button.textContent = UI_EMOJIS.share;

  // URL display box (fallback if clipboard fails)
  const urlBox = document.createElement('div');
  urlBox.className = 'share-url-box';
  urlBox.style.display = 'none';

  const urlBoxContent = document.createElement('div');
  urlBoxContent.className = 'share-url-content';

  const urlInput = document.createElement('input');
  urlInput.type = 'text';
  urlInput.readOnly = true;
  urlInput.className = 'share-url-input';

  const closeBtn = document.createElement('button');
  closeBtn.textContent = t('close');
  closeBtn.className = 'share-url-close';

  urlBoxContent.appendChild(urlInput);
  urlBoxContent.appendChild(closeBtn);
  urlBox.appendChild(urlBoxContent);

  closeBtn.addEventListener('click', () => {
    urlBox.style.display = 'none';
  });

  // Click outside to close
  urlBox.addEventListener('click', (e) => {
    if (e.target === urlBox) {
      urlBox.style.display = 'none';
    }
  });

  function showUrlBox(url) {
    urlInput.value = url;
    urlBox.style.display = 'flex';
    urlInput.select();
  }

  let _resetTimer = null;

  /**
   * Show a temporary warning on the button without blocking the JS thread.
   * The translated message goes to title/aria-label so the button stays
   * compact while the reason is still available to users and screen readers.
   */
  function showButtonError(msg) {
    clearTimeout(_resetTimer);
    button.textContent = '⚠️';
    button.title = msg;
    button.setAttribute('aria-label', msg);
    _resetTimer = setTimeout(() => {
      button.textContent = UI_EMOJIS.share;
      button.title = t('shareBoard');
      button.setAttribute('aria-label', t('shareBoard'));
    }, 2500);
  }

  button.addEventListener('click', async () => {
    const settings = getSettings();
    if (!settings || !settings.STATION_NAME || !settings.STOP_ID) {
      showButtonError(t('noStationToShare'));
      console.warn('[share-button] noStationToShare');
      return;
    }

    const encoded = encodeSettings(settings);
    if (!encoded) {
      showButtonError(t('shareFailed'));
      console.warn('[share-button] shareFailed — encodeSettings returned null');
      return;
    }

    const url = `${window.location.origin}${window.location.pathname}?b=${encoded}`;

    // Try to copy to clipboard. The fallback URL box is only skipped when the
    // write actually succeeded — showing the success checkmark after a failed
    // or unavailable clipboard would tell the user the link was copied when
    // it was not.
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch (e) {
      // Clipboard write is a best-effort operation; the URL box below is the
      // recovery path, so this is not fatal.
      console.warn('clipboard.writeText failed:', e);
    }

    if (!copied) {
      // Clipboard unavailable (insecure context, missing API) or write failed:
      // show the selectable URL so the user can copy it manually.
      showUrlBox(url);
      return;
    }

    // Show brief success indicator; reset any in-flight timer so repeated
    // clicks restart the 2-second window rather than stacking callbacks that
    // would restore to the wrong (already-success) emoji.
    clearTimeout(_resetTimer);
    button.textContent = UI_EMOJIS.shareSuccess;
    _resetTimer = setTimeout(() => {
      button.textContent = UI_EMOJIS.share;
    }, 2000);
  });

  return { button, urlBox, showUrlBox };
}
