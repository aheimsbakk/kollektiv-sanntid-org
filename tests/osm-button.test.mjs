/**
 * @file Tests for src/ui/osm-button.js — buildOsmUrl() + click behaviour
 *
 * buildOsmUrl is a pure function, so those tests need no mocks. The click
 * tests drive createOsmButton() through a minimal DOM stub and assert the
 * new-tab contract (README + BLUEPRINT promise a new tab), that the board
 * tab is never navigated whatever window.open returns, and the translated
 * no-coords status message. The stub models the real browser contract:
 * with `noopener` in the feature list, window.open() returns null even when
 * the tab opened successfully.
 *
 * Tests are hermetic (no real DOM, no fetch, no real tabs/timers).
 */

import assert from 'assert/strict';

console.log('Running osm-button.test.mjs');

// ── Minimal DOM shims ─────────────────────────────────────────────────────────

function makeEl(tag) {
  const classes = new Set();
  return {
    tag,
    className: '',
    textContent: '',
    title: '',
    type: '',
    tabIndex: 0,
    children: [],
    parentElement: null,
    _listeners: {},
    _attrs: {},
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
    },
    setAttribute(k, v) {
      this._attrs[k] = v;
    },
    getAttribute(k) {
      return this._attrs[k] ?? null;
    },
    addEventListener(type, fn) {
      (this._listeners[type] ||= []).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of this._listeners[type] || []) fn(event);
    },
    appendChild(node) {
      this.children.push(node);
      node.parentElement = this;
      return node;
    },
  };
}

// ── window / timer stubs ──────────────────────────────────────────────────────

const openCalls = [];
let openResult = { fake: 'window' };

const orig = {
  window: global.window,
  document: global.document,
  setTimeout: global.setTimeout,
  clearTimeout: global.clearTimeout,
};

// Capture deferred timers: showStatus() defers its outside-click listener by
// one tick; the tests never run it, so document listener bookkeeping stays
// out of scope here.
const deferred = [];

global.window = {
  open: (...args) => {
    openCalls.push(args);
    return openResult;
  },
  location: { href: '' },
};
global.document = {
  createElement: makeEl,
  addEventListener() {},
  removeEventListener() {},
};
global.setTimeout = (fn, ms) => {
  deferred.push({ fn, ms });
  return deferred.length;
};
global.clearTimeout = () => {};

const { buildOsmUrl, createOsmButton } = await import('../src/ui/osm-button.js');
const { t } = await import('../src/i18n.js');

// ── buildOsmUrl ───────────────────────────────────────────────────────────────

// Test 1: Basic well-known coordinates (Oslo Central Station)
{
  const url = buildOsmUrl(59.9111, 10.7528);
  assert.ok(url.startsWith('https://www.openstreetmap.org/'), 'URL must start with OSM base');
  assert.ok(url.includes('mlat=59.911100'), 'URL must contain mlat');
  assert.ok(url.includes('mlon=10.752800'), 'URL must contain mlon');
  assert.ok(url.includes('zoom=16'), 'URL must include zoom=16');
  assert.ok(url.includes('layers=T'), 'URL must include Transport layer');
}

// Test 2: Negative coordinates (southern hemisphere / west of meridian)
{
  const url = buildOsmUrl(-33.8688, 151.2093); // Sydney
  assert.ok(url.includes('mlat=-33.868800'), 'Negative lat should be preserved');
  assert.ok(url.includes('mlon=151.209300'), 'Positive lon should be preserved');
}

// Test 3: Coordinates are rounded to 6 decimal places
{
  const url = buildOsmUrl(59.123456789, 10.987654321);
  assert.ok(url.includes('mlat=59.123457'), '6 decimal rounding for lat');
  assert.ok(url.includes('mlon=10.987654'), '6 decimal rounding for lon');
}

// Test 4: Throws on non-number inputs
{
  assert.throws(() => buildOsmUrl('59.9111', 10.7528), TypeError, 'string lat should throw');
  assert.throws(() => buildOsmUrl(59.9111, null), TypeError, 'null lon should throw');
  assert.throws(() => buildOsmUrl(undefined, 10.7528), TypeError, 'undefined lat should throw');
}

// Test 5: Zero coordinates (valid — null island)
{
  const url = buildOsmUrl(0, 0);
  assert.ok(url.includes('mlat=0.000000'), 'Zero lat');
  assert.ok(url.includes('mlon=0.000000'), 'Zero lon');
}

// Test 6: Boundary values
{
  const url = buildOsmUrl(90, 180);
  assert.ok(url.includes('mlat=90.000000'), 'North pole lat');
  assert.ok(url.includes('mlon=180.000000'), 'Date line lon');
}

// ── createOsmButton click behaviour ───────────────────────────────────────────

const clickEvent = { stopPropagation() {} };

// Test 7: with coordinates the map opens in a NEW TAB and the board tab is
// NOT navigated. The stub returns null to model the real browser contract:
// with `noopener` in the feature list, window.open() returns null even when
// the tab opened successfully.
{
  const btn = createOsmButton(() => ({ lat: 59.9111, lon: 10.7528 }));
  openCalls.length = 0;
  window.location.href = '';
  openResult = null; // real noopener contract: always null

  btn.dispatch('click', clickEvent);

  assert.equal(openCalls.length, 1, 'one window.open per click');
  const [url, target, features] = openCalls[0];
  assert.ok(url.includes('openstreetmap.org'), 'opens the OSM map');
  assert.ok(url.includes('mlat=59.911100'), 'URL carries the station coordinates');
  assert.equal(target, '_blank', 'map must open in a new tab (README promise)');
  assert.equal(features, 'noopener,noreferrer', 'new tab is sandboxed from the opener');
  assert.equal(window.location.href, '', 'board tab must not navigate (BLUEPRINT: new tab only)');
}

// Test 8 (regression, 2026-12-13): the board tab must never navigate to the
// map, whatever window.open returns. Real browsers return null for every
// noopener call, so a return-value check cannot tell "blocked" from
// "opened". The old `if (!opened) location.href = url` fallback therefore
// fired on every click and hijacked the board tab.
{
  for (const result of [null, { fake: 'window' }]) {
    const btn = createOsmButton(() => ({ lat: 59.9111, lon: 10.7528 }));
    openCalls.length = 0;
    window.location.href = '';
    openResult = result;

    btn.dispatch('click', clickEvent);

    assert.equal(openCalls.length, 1, 'one window.open per click');
    assert.equal(
      window.location.href,
      '',
      'board tab untouched for window.open return ' + String(result)
    );
  }
  openResult = { fake: 'window' }; // restore default for later suites
}

// Test 9: without coordinates nothing opens and the status message shows
{
  const btn = createOsmButton(() => null);
  openCalls.length = 0;

  btn.dispatch('click', clickEvent);

  assert.equal(openCalls.length, 0, 'no coordinates: nothing may open');
  assert.ok(btn.statusEl.classList.contains('visible'), 'status shell is shown');
  const inner = btn.statusEl.children[0];
  assert.equal(inner.textContent, t('osmNoCoords'), 'status carries the translated message');
  assert.equal(inner.getAttribute('aria-live'), 'polite', 'status is announced politely');
  assert.equal(deferred.length, 1, 'outside-click dismiss listener is deferred by one tick');
}

// ── Restore globals ───────────────────────────────────────────────────────────
global.window = orig.window;
global.document = orig.document;
global.setTimeout = orig.setTimeout;
global.clearTimeout = orig.clearTimeout;

console.log('osm-button.test.mjs OK');
