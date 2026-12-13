/**
 * platform-label.js — Platform/quay label resolution
 *
 * Pure functions deciding what the platform cell shows for a departure:
 * the quay's public code when present, otherwise the quay's stop place name
 * with the board station name stripped from its prefix. The strip exists
 * because the board header already shows the station name — repeating it in
 * the platform cell ("Oslo S Trelastgata" on the Oslo S board) adds no
 * information; only the distinguishing remainder ("Trelastgata") does. When
 * nothing distinguishes the name from the station, nothing is shown. The
 * remainder must also be at least MIN_FALLBACK_LENGTH characters: Entur
 * names some bus quays "<station> T" (e.g. "Munkelia T"), and a bare "T"
 * reads like a platform code but is only a stop-name suffix.
 *
 * Motivating data: Entur returns publicCode "" (empty string, not null) for
 * rail-replacement services at the sentinel quay NSR:Quay:1, whose stop
 * place is a street-side stop near the station — the fallback turns that
 * blank cell into the street name passengers actually need.
 */

/**
 * Minimum length of the stop-place-name fallback text.
 *
 * A one-character remainder after the station prefix is stripped is a
 * stop-name suffix, not a platform identifier: the bus quays at the
 * Munkelia metro station carry an empty publicCode and their stop place
 * name is "Munkelia T" — showing the bare "T" misleads passengers into
 * reading it as a platform. Such remainders show nothing. Two characters
 * or more ("Trelastgata", "T-bane") are real distinguishing text and
 * still show.
 */
const MIN_FALLBACK_LENGTH = 2;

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
 * quays the API leaves unlabelled (e.g. rail-replacement buses). The name
 * fallback shows only when the stripped remainder reaches
 * MIN_FALLBACK_LENGTH characters — a shorter remainder is a stop-name
 * suffix, not a platform identifier.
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

  const remainder = stripStationPrefix(name, stationName);
  return remainder.length >= MIN_FALLBACK_LENGTH ? remainder : null;
}
