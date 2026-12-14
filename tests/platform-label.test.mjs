/**
 * @file Tests for src/ui/platform-label.js — platform label resolution.
 *
 * The resolver is a pure function: no DOM, no stubs, no globals. It decides
 * what the platform cell shows for a departure:
 *   1. the quay's public code when present,
 *   2. otherwise the quay's stop place name with the board station name
 *      stripped from its prefix ("Oslo S Trelastgata" on the Oslo S board
 *      shows "Trelastgata" — the station name repeats the header),
 *   3. nothing when no distinguishing text remains,
 *   4. nothing when the remainder is a single character — a stop-name suffix
 *      (the "T" in "Munkelia T") that only looks like a platform code.
 *
 * Motivating data: Entur returns publicCode "" for rail-replacement services
 * at the sentinel quay NSR:Quay:1, whose stop place is "Oslo S Trelastgata".
 * Entur also names bus quays at metro stations "<station> T" (Munkelia:
 * quay NSR:Quay:10671, stop place "Munkelia T", publicCode "").
 */

import assert from 'assert/strict';

console.log('Running platform-label.test.mjs');

const { resolvePlatformText, stripStationPrefix } = await import('../src/ui/platform-label.js');

const QUAY = (publicCode, stopPlaceName) => ({
  id: 'NSR:Quay:1',
  publicCode,
  stopPlaceName,
});

// ── resolvePlatformText ───────────────────────────────────────────────────────

// Test 1: the public code always wins when present
assert.equal(resolvePlatformText(QUAY('3', 'Oslo S P'), 'Oslo S'), '3');

// Test 2: empty code falls back to the stop place name, station prefix stripped
assert.equal(
  resolvePlatformText(QUAY('', 'Oslo S Trelastgata'), 'Oslo S'),
  'Trelastgata',
  'empty code → stop place name minus station prefix'
);

// Test 3: name identical to the station name leaves nothing → show nothing
assert.equal(resolvePlatformText(QUAY('', 'Oslo S'), 'Oslo S'), null);

// Test 4: no stopPlaceName and no code → nothing
assert.equal(resolvePlatformText(QUAY(null, null), 'Oslo S'), null);

// Test 5: whitespace-only code counts as absent
assert.equal(resolvePlatformText(QUAY('   ', 'Trelastgata'), 'Oslo S'), 'Trelastgata');

// Test 6: null quay → nothing
assert.equal(resolvePlatformText(null, 'Oslo S'), null);

// Test 7: name without redundancy is shown whole
assert.equal(resolvePlatformText(QUAY('', 'Trelastgata'), 'Oslo S'), 'Trelastgata');

// Test 8: comma-core matching — "Jernbanetorget, Oslo" reduces to "Jernbanetorget";
// a quay name equal to the core leaves nothing
assert.equal(resolvePlatformText(QUAY('', 'Jernbanetorget'), 'Jernbanetorget, Oslo'), null);

// Test 9: comma-core with a distinguishing suffix keeps the suffix
assert.equal(resolvePlatformText(QUAY('', 'Jernbanetorget øst'), 'Jernbanetorget, Oslo'), 'øst');

// Test 10: matching is case-insensitive; the remainder keeps the API's casing
assert.equal(resolvePlatformText(QUAY('', 'Oslo S Trelastgata'), 'oslo s'), 'Trelastgata');

// Test 11: token boundary — "Berg" must not strip from inside "Bergensgata"
assert.equal(resolvePlatformText(QUAY('', 'Bergensgata'), 'Berg'), 'Bergensgata');

// Test 12: no station context → full name (the redundancy rule cannot apply)
assert.equal(resolvePlatformText(QUAY('', 'Oslo S Trelastgata'), null), 'Oslo S Trelastgata');

// Test 13: separators after the stripped prefix are trimmed (en dash variant)
assert.equal(resolvePlatformText(QUAY('', 'Oslo S – Trelastgata'), 'Oslo S'), 'Trelastgata');

// Test 14: backward compatibility — a normal train keeps its numeric code
assert.equal(resolvePlatformText(QUAY('13', 'Oslo S'), 'Oslo S'), '13');

// Test 15: null code + real name → stripped name
assert.equal(resolvePlatformText(QUAY(null, 'Oslo S Trelastgata'), 'Oslo S'), 'Trelastgata');

// Test 20: single-character remainder is a stop-name suffix, not a platform —
// the Munkelia bus quays (empty code, stop place "Munkelia T") show nothing
assert.equal(resolvePlatformText(QUAY('', 'Munkelia T'), 'Munkelia'), null);

// Test 21: a remainder of two or more characters still shows
assert.equal(resolvePlatformText(QUAY('', 'Munkelia T-bane'), 'Munkelia'), 'T-bane');

// Test 22: the minimum length guards only the name fallback — a one-character
// public code still shows (metro platform "1")
assert.equal(resolvePlatformText(QUAY('1', 'Munkelia'), 'Munkelia'), '1');

// ── stripStationPrefix ────────────────────────────────────────────────────────

// Test 16: strips a matching prefix and cleans separators
assert.equal(stripStationPrefix('Oslo S Trelastgata', 'Oslo S'), 'Trelastgata');

// Test 17: exact match returns empty string (the caller shows nothing)
assert.equal(stripStationPrefix('Oslo S', 'Oslo S'), '');

// Test 18: non-matching name is returned unchanged
assert.equal(stripStationPrefix('Trelastgata', 'Oslo S'), 'Trelastgata');

// Test 19: degenerate inputs
assert.equal(stripStationPrefix('', 'Oslo S'), '');
assert.equal(stripStationPrefix(null, 'Oslo S'), '');
assert.equal(stripStationPrefix('Oslo S Trelastgata', ''), 'Oslo S Trelastgata');

console.log('platform-label.test.mjs OK');
