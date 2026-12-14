/**
 * @file Regression tests: share button success state + clipboard fallback
 *
 * Two behaviours are covered:
 *
 * 1. Reset timer on rapid clicks (original regression). Root cause: each click
 *    captured `originalText` as UI_EMOJIS.shareSuccess (already set), so
 *    stacked setTimeout callbacks restored the wrong value. Fix: single
 *    `_resetTimer` ref with clearTimeout before each re-arm.
 *
 * 2. Clipboard fallback (audit finding 4.1). The success checkmark must only
 *    appear after clipboard.writeText actually succeeded. When the clipboard
 *    is unavailable (insecure context, missing API) or the write rejects,
 *    the selectable URL box opens instead — no false success.
 *
 * Hermetic: DOM, window, navigator, and timers are stubbed; no browser.
 */

import assert from 'assert/strict';

console.log('Running share-button-reset.test.mjs');

// ── Minimal DOM stubs ─────────────────────────────────────────────────────────

class MockElement {
  constructor(tag) {
    this.tag = tag;
    this.textContent = '';
    this.className = '';
    this.type = '';
    this.readOnly = false;
    this.value = '';
    this.style = { display: '' };
    this._listeners = {};
    this.children = [];
  }
  setAttribute() {}
  getAttribute() {
    return null;
  }
  appendChild(child) {
    this.children.push(child);
  }
  addEventListener(event, fn) {
    if (!this._listeners[event]) this._listeners[event] = [];
    this._listeners[event].push(fn);
  }
  async _trigger(event, detail = {}) {
    for (const fn of this._listeners[event] || []) await fn(detail);
  }
  select() {}
}

global.document = {
  createElement(tag) {
    return new MockElement(tag);
  },
};

global.window = {
  location: { origin: 'https://example.com', pathname: '/' },
  isSecureContext: false,
};
Object.defineProperty(global, 'navigator', { value: {}, configurable: true, writable: true });

// ── Fake timers ───────────────────────────────────────────────────────────────

let _timers = [];
let _idCounter = 0;

global.setTimeout = (fn, ms) => {
  const id = ++_idCounter;
  _timers.push({ id, fn, ms });
  return id;
};
global.clearTimeout = (id) => {
  _timers = _timers.filter((t) => t.id !== id);
};

function flushTimers() {
  const pending = _timers.slice();
  _timers = [];
  for (const t of pending) t.fn();
}

// ── Import module under test ──────────────────────────────────────────────────

const { createShareButton } = await import('../src/ui/share-button.js');

const mockSettings = {
  STATION_NAME: 'Oslo S',
  STOP_ID: 'NSR:StopPlace:59872',
  TRANSPORT_MODES: ['bus'],
};
const { button, urlBox } = createShareButton(() => mockSettings);

// ── Helpers ───────────────────────────────────────────────────────────────────

// Grab UI_EMOJIS values by inspecting what the button starts with
const SHARE_EMOJI = button.textContent;

// urlBox > urlBoxContent > urlInput
function urlBoxInput() {
  const content = urlBox.children[0];
  return content ? content.children[0] : null;
}

function enableClipboard(writeImpl) {
  global.window.isSecureContext = true;
  global.navigator.clipboard = { writeText: writeImpl || (async () => {}) };
}

function disableClipboard() {
  global.window.isSecureContext = false;
  delete global.navigator.clipboard;
}

// ── Test 1: single click with working clipboard shows success, then reverts ──
{
  enableClipboard();
  _timers = [];
  button.textContent = SHARE_EMOJI;

  await button._trigger('click', {});
  assert.notEqual(button.textContent, SHARE_EMOJI, 'Button should show success emoji after click');

  const successEmoji = button.textContent;

  flushTimers();
  assert.equal(
    button.textContent,
    SHARE_EMOJI,
    'Button should revert to share emoji after timer fires'
  );
  assert.notEqual(button.textContent, successEmoji, 'Button must not remain as success emoji');
}

// ── Test 2: rapid clicks — only one timer pending at a time ───────────────────
{
  enableClipboard();
  _timers = [];
  button.textContent = SHARE_EMOJI;

  await button._trigger('click', {});
  const afterFirst = _timers.length;

  await button._trigger('click', {});
  const afterSecond = _timers.length;

  await button._trigger('click', {});
  const afterThird = _timers.length;

  assert.equal(afterFirst, 1, 'After 1st click: exactly 1 pending timer');
  assert.equal(afterSecond, 1, 'After 2nd click: still exactly 1 pending timer (old one cleared)');
  assert.equal(afterThird, 1, 'After 3rd click: still exactly 1 pending timer');
}

// ── Test 3: after rapid clicks the button eventually reverts to share emoji ───
{
  enableClipboard();
  _timers = [];
  button.textContent = SHARE_EMOJI;

  await button._trigger('click', {});
  await button._trigger('click', {});
  await button._trigger('click', {});

  flushTimers();

  assert.equal(
    button.textContent,
    SHARE_EMOJI,
    'Button must revert to share emoji after rapid clicks and timer flush'
  );
}

// ── Test 4: clipboard unavailable → URL box opens, NO false success ──────────
{
  disableClipboard(); // insecure context + missing API
  _timers = [];
  button.textContent = SHARE_EMOJI;

  await button._trigger('click', {});

  assert.equal(
    button.textContent,
    SHARE_EMOJI,
    'Button must NOT show the success emoji when nothing was copied'
  );
  assert.equal(_timers.length, 0, 'No success-reset timer is armed');
  assert.equal(urlBox.style.display, 'flex', 'URL box opens as the recovery path');

  const input = urlBoxInput();
  assert.ok(input, 'URL input exists inside the box');
  assert.ok(
    input.value.startsWith('https://example.com/?b='),
    'URL box holds the share link, got: ' + input.value
  );

  // Close button hides it again
  const closeBtn = urlBox.children[0].children[1];
  await closeBtn._trigger('click', {});
  assert.equal(urlBox.style.display, 'none', 'close button hides the URL box');
}

// ── Test 5: clipboard write rejects → URL box opens, NO false success ────────
{
  enableClipboard(async () => {
    throw new Error('write rejected');
  });
  _timers = [];
  button.textContent = SHARE_EMOJI;

  await button._trigger('click', {});

  assert.equal(button.textContent, SHARE_EMOJI, 'Rejected write must not claim success');
  assert.equal(urlBox.style.display, 'flex', 'URL box opens after a rejected write');
  assert.ok(
    urlBoxInput().value.includes('?b='),
    'URL box holds the share link after a rejected write'
  );
}

console.log('share-button-reset.test.mjs OK');
