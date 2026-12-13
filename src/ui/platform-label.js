/**
 * platform-label.js — Platform/quay label resolution
 *
 * Pure functions deciding what the platform cell shows for a departure:
 * the quay's public code when present, otherwise the quay's stop place name
 * with the board station name stripped from its prefix. The strip exists
 * because the board header already shows the station name — repeating it in
 * the platform cell ("Oslo S Trelastgata" on the Oslo S board) adds no
 * information; only the distinguishing remainder ("Trelastgata") does. When
 * nothing distinguishes the name from the station, nothing is shown.
 *
 * Motivating data: Entur returns publicCode "" (empty string, not null) for
 * rail-replacement services at the sentinel quay NSR:Quay:1, whose stop
 * place is a street-side stop near the station — the fallback turns that
 * blank cell into the street name passengers actually need.
 */

/**
 * Escape a string for literal use inside a RegExp.
 *
 * @param {string} s
 * @returns {string}
 */
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Strip a leading station-name prefix from a place name.
 *
 * The prefix may be the full station name or its comma-core: Norwegian stop
 * names follow the "Stop, City" convention ("Jernbanetorget, Oslo"), and the
 * core is the part that appears inside quay stop place names. Matching is
 * case-insensitive and requires a token boundary after the prefix, so the
 * station "Berg" never strips from "Bergensgata".
 *
 * @param {string} name                 - Quay stop place name ("Oslo S Trelastgata")
 * @param {string|null} stationName     - Board station name ("Oslo S")
 * @returns {string} The remainder, '' when the name is exactly the station
 *   name, or the full name when nothing matches or no station name is given.
 */
export function stripStationPrefix(name, stationName) {
  if (typeof name !== 'string') return '';
  const trimmed = name.trim();
  if (!trimmed) return '';
  if (typeof stationName !== 'string' || !stationName.trim()) return trimmed;

  const full = stationName.trim().toLowerCase();
  const commaIdx = stationName.indexOf(',');
  const core = (commaIdx === -1 ? stationName : stationName.slice(0, commaIdx))
    .trim()
    .toLowerCase();

  // Full name first, then the comma-core; first token-boundary match wins.
  const candidates = full === core ? [full] : [full, core];
  for (const prefix of candidates) {
    if (!prefix) continue;
    // The lookahead enforces the token boundary: the prefix must be followed
    // by a separator or the end of the string, never another letter/digit.
    const re = new RegExp('^' + escapeRegExp(prefix) + '(?![\\p{L}\\p{N}])', 'iu');
    const m = re.exec(trimmed);
    if (!m) continue;
    return trimmed.slice(m[0].length).replace(/^[\s,–—-]+|[\s,–—-]+$/g, '');
  }
  return trimmed;
}

/**
 * Resolve the platform cell text for a departure.
 *
 * Resolution order: public code → stop place name minus the board station
 * name → nothing. The code always wins; the name is only a fallback for
 * quays the API leaves unlabelled (e.g. rail-replacement buses).
 *
 * @param {Object|null} quay        - Normalised quay { publicCode, stopPlaceName }
 * @param {string|null} stationName - The board's current station name
 * @returns {string|null} Text to show, or null when the cell stays empty.
 */
export function resolvePlatformText(quay, stationName) {
  if (!quay || typeof quay !== 'object') return null;

  const code = typeof quay.publicCode === 'string' ? quay.publicCode.trim() : '';
  if (code) return code;

  const name = typeof quay.stopPlaceName === 'string' ? quay.stopPlaceName.trim() : '';
  if (!name) return null;

  return stripStationPrefix(name, stationName) || null;
}
