/**
 * mode-utils.js — Shared transport-mode display helper
 *
 * Single source of truth for mode→emoji mapping. Import from here instead of
 * duplicating this function across departure.js, station-dropdown.js, and
 * transport-modes.js. Readable mode labels for the UI come from the i18n
 * translation keys (t(mode)); there is no separate English label map.
 */

import { TRANSPORT_MODE_EMOJIS } from '../config.js';

/**
 * Map a transport mode string to its display emoji.
 * Handles localised aliases (trikk, t-bane, tog, ferje, boat, train).
 *
 * @param {string|null|undefined} mode
 * @returns {string} Emoji character or the default fallback emoji
 */
export function emojiForMode(mode) {
  if (!mode) return TRANSPORT_MODE_EMOJIS.default;
  const m = String(mode).toLowerCase();
  if (m.includes('bus')) return TRANSPORT_MODE_EMOJIS.bus;
  if (m.includes('tram') || m.includes('trikk')) return TRANSPORT_MODE_EMOJIS.tram;
  if (m.includes('metro') || m.includes('t-bane') || m.includes('tbane'))
    return TRANSPORT_MODE_EMOJIS.metro;
  if (m.includes('rail') || m.includes('train') || m.includes('tog'))
    return TRANSPORT_MODE_EMOJIS.rail;
  if (m.includes('water') || m.includes('ferry') || m.includes('ferje') || m.includes('boat'))
    return TRANSPORT_MODE_EMOJIS.water;
  if (m.includes('coach')) return TRANSPORT_MODE_EMOJIS.coach;
  // Canonical 'cableway' covers the aerial family (cableway, funicular, lift);
  // the mapper canonicalizes before this runs, so no per-member checks needed.
  if (m.includes('cableway') || m.includes('funicular')) return TRANSPORT_MODE_EMOJIS.cableway;
  return TRANSPORT_MODE_EMOJIS.default;
}
