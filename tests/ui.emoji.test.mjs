/**
 * ui.emoji.test.mjs — transport mode emoji helper
 *
 * Tests the pure function in src/ui/mode-utils.js. The older version of this
 * file asserted against DOM nodes returned by createDepartureNode, which needs
 * a browser. This helper is the single source of truth for the emoji the
 * departure row shows, so testing it directly keeps the coverage hermetic.
 * Readable mode labels come from i18n translation keys (t(mode)), not from
 * mode-utils.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emojiForMode } from '../src/ui/mode-utils.js';
import { TRANSPORT_MODE_EMOJIS } from '../src/config.js';

test('emojiForMode maps canonical modes to their emoji', () => {
  const cases = [
    ['bus', TRANSPORT_MODE_EMOJIS.bus],
    ['tram', TRANSPORT_MODE_EMOJIS.tram],
    ['metro', TRANSPORT_MODE_EMOJIS.metro],
    ['rail', TRANSPORT_MODE_EMOJIS.rail],
    ['water', TRANSPORT_MODE_EMOJIS.water],
    ['coach', TRANSPORT_MODE_EMOJIS.coach],
  ];
  for (const [mode, emoji] of cases) {
    assert.equal(emojiForMode(mode), emoji, `${mode} should map to its emoji`);
  }
});

test('emojiForMode accepts localised Norwegian aliases', () => {
  const cases = [
    ['trikk', TRANSPORT_MODE_EMOJIS.tram],
    ['t-bane', TRANSPORT_MODE_EMOJIS.metro],
    ['tbane', TRANSPORT_MODE_EMOJIS.metro],
    ['tog', TRANSPORT_MODE_EMOJIS.rail],
    ['ferje', TRANSPORT_MODE_EMOJIS.water],
    ['båt', TRANSPORT_MODE_EMOJIS.default], // 'båt' is not an ASCII 'boat' match
  ];
  for (const [mode, emoji] of cases) {
    assert.equal(emojiForMode(mode), emoji, `${mode} should map to the expected emoji`);
  }
});

test('emojiForMode falls back to the default emoji', () => {
  for (const mode of [null, undefined, '', 'airplane', 'unknown-mode']) {
    assert.equal(
      emojiForMode(mode),
      TRANSPORT_MODE_EMOJIS.default,
      `${String(mode)} should fall back to the default emoji`
    );
  }
});
