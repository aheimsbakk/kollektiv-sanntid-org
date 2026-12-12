/**
 * fetch-loop.test.mjs — tests for the REAL src/app/fetch-loop.js
 *
 * Covers (per BLUEPRINT testing rules: import the module under test, no
 * re-implementations):
 *   1. The unified 1-second loop decrements the counter and triggers exactly
 *      one refresh per FETCH_INTERVAL.
 *   2. Countdown cells and the status chip update on every tick.
 *   3. A failed refresh flips the status chip to the error state (stale data
 *      is kept) and the next success restores the countdown.
 *   4. A network-level failure aborts the GraphQL variant walk after ONE
 *      request instead of firing all variants.
 *   5. The last successful query variant is remembered and tried first.
 *   6. stopRefreshLoop clears the interval and removes the visibility handler;
 *      restarting the loop does not accumulate visibility listeners.
 *
 * Hermetic: fetch, document, localStorage, setInterval/clearInterval are
 * stubbed; no network, no browser. Globals are restored at the end.
 */
import assert from 'node:assert/strict';

console.log('Running fetch-loop.test.mjs');

// ── Save originals so later suites in the shared runner see a clean world ────
// localStorage is deliberately NOT saved/restored: Node 26 exposes an
// experimental file-backed global, and reading it triggers a warning. The
// in-memory stub below stays installed — later suites overwrite it anyway
// (existing convention in this test suite).
const orig = {
  document: globalThis.document,
  fetch: globalThis.fetch,
  setInterval: globalThis.setInterval,
  clearInterval: globalThis.clearInterval,
};

// ── Minimal DOM stubs ─────────────────────────────────────────────────────────

function makeClassList() {
  const set = new Set();
  return {
    add(c) {
      set.add(c);
    },
    remove(c) {
      set.delete(c);
    },
    contains(c) {
      return set.has(c);
    },
    toggle(c, force) {
      const on = force === undefined ? !set.has(c) : !!force;
      if (on) set.add(c);
      else set.delete(c);
      return on;
    },
  };
}

function makeElement(tag) {
  const attrs = {};
  return {
    tag,
    className: '',
    textContent: '',
    dataset: {},
    style: {},
    children: [],
    firstChild: null,
    classList: makeClassList(),
    append(...nodes) {
      this.children.push(...nodes);
    },
    appendChild(node) {
      this.children.push(node);
      return node;
    },
    removeChild(node) {
      this.children = this.children.filter((c) => c !== node);
      return node;
    },
    setAttribute(k, v) {
      attrs[k] = String(v);
    },
    getAttribute(k) {
      return k in attrs ? attrs[k] : null;
    },
    hasAttribute(k) {
      return k in attrs;
    },
    removeAttribute(k) {
      delete attrs[k];
    },
    querySelectorAll() {
      return [];
    },
    querySelector() {
      return null;
    },
  };
}

const docListeners = {};
globalThis.document = {
  createElement: makeElement,
  addEventListener(type, fn) {
    (docListeners[type] ||= []).push(fn);
  },
  removeEventListener(type, fn) {
    if (docListeners[type]) docListeners[type] = docListeners[type].filter((f) => f !== fn);
  },
};
globalThis.localStorage = {
  store: {},
  getItem(k) {
    return this.store[k] ?? null;
  },
  setItem(k, v) {
    this.store[k] = String(v);
  },
};

// ── Timer stubs: capture the loop interval instead of running it ─────────────

let intervalCb = null;
let intervalIdCounter = 0;
let clearedIntervalIds = [];
globalThis.setInterval = (fn) => {
  intervalCb = fn;
  return ++intervalIdCounter;
};
globalThis.clearInterval = (id) => {
  clearedIntervalIds.push(id);
};

// ── Fetch stub: records every call, replies per-test ─────────────────────────

let fetchCalls = [];
let fetchImpl = async () => ({
  ok: true,
  headers: { get: () => 'application/json' },
  json: async () => ({ data: { stopPlace: { estimatedCalls: [] } } }),
});
globalThis.fetch = async (url, opts) => {
  fetchCalls.push({ url, opts });
  return fetchImpl(url, opts);
};

const nextTick = () => new Promise((resolve) => setImmediate(resolve));

// ── Import the real module under test ────────────────────────────────────────

const { doRefresh, startRefreshLoop, tickCountdowns, stopRefreshLoop, data } = await import(
  '../src/app/fetch-loop.js'
);
const { DEFAULTS } = await import('../src/config.js');
const { t } = await import('../src/i18n.js');

const origDefaults = { STOP_ID: DEFAULTS.STOP_ID, FETCH_INTERVAL: DEFAULTS.FETCH_INTERVAL };
DEFAULTS.STOP_ID = 'NSR:StopPlace:1'; // skip the geocoder lookup path
DEFAULTS.FETCH_INTERVAL = 3;

// A list element whose countdown cells the ticker can find
function makeListEl(cellCount = 1) {
  const cells = [];
  const el = makeElement('div');
  el.className = 'departures';
  for (let i = 0; i < cellCount; i++) {
    const countdown = { textContent: '' };
    cells.push({
      dataset: { epochMs: String(Date.now() + 90_000) },
      querySelector: (sel) => (sel === '.departure-countdown' ? countdown : null),
      _countdown: countdown,
    });
  }
  el.querySelectorAll = (sel) => (sel === '.departure-time' ? cells : []);
  el._cells = cells;
  return el;
}

// ── Test 1: the loop ticks the counter and fires one refresh per interval ────
{
  fetchCalls = [];
  const listEl = makeListEl();
  const statusEl = makeElement('div');
  startRefreshLoop(listEl, statusEl);
  assert.ok(intervalCb, 'startRefreshLoop must register an interval');

  intervalCb(); // tick 1 → 2 left
  assert.equal(fetchCalls.length, 0, 'no fetch before the counter reaches zero');
  assert.equal(statusEl.textContent, `${t('updatingIn')} 2${t('seconds')}`);

  intervalCb(); // tick 2 → 1 left
  assert.equal(fetchCalls.length, 0);

  intervalCb(); // tick 3 → 0 → refresh fires, counter resets to 3
  assert.equal(fetchCalls.length, 1, 'exactly one refresh per FETCH_INTERVAL');
  assert.equal(statusEl.textContent, `${t('updatingIn')} 3${t('seconds')}`);

  await nextTick(); // let the in-flight fetch settle
  assert.match(
    listEl._cells[0]._countdown.textContent,
    /^\d{2}:\d{2}$/,
    'countdown cell ticks every second'
  );
  stopRefreshLoop();
}

// ── Test 2: failed refresh → error state; network failure fires ONE request ──
{
  fetchCalls = [];
  fetchImpl = async () => {
    throw new TypeError('network down'); // fetch-level failure (TypeError)
  };
  const listEl = makeListEl();
  const statusEl = makeElement('div');

  const ok = await doRefresh(listEl);
  assert.equal(ok, false, 'doRefresh reports failure to the caller');
  assert.equal(fetchCalls.length, 1, 'network failure must not walk all 14 query variants');

  tickCountdowns(listEl, statusEl);
  assert.equal(statusEl.textContent, t('error'), 'status chip shows the error state after failure');
  assert.ok(
    statusEl.classList.contains('status-chip--error'),
    'status chip gets the error modifier class'
  );
  assert.equal(
    statusEl.getAttribute('aria-live'),
    'polite',
    'error state turns the chip into a live region so the failure is announced'
  );

  // In-flight skip: a second concurrent doRefresh must report false without fetching
  fetchImpl = async () => ({
    ok: true,
    headers: { get: () => 'application/json' },
    json: async () => ({ data: { stopPlace: { estimatedCalls: [] } } }),
  });
  fetchCalls = [];
  const inFlight = doRefresh(listEl);
  const skipped = await doRefresh(listEl);
  assert.equal(skipped, false, 'concurrent doRefresh is skipped and reports false');
  assert.equal(fetchCalls.length, 1, 'the skipped call must not fire a second request');
  const inFlightResult = await inFlight;
  assert.equal(inFlightResult, true, 'the in-flight refresh itself still succeeds');
}

// ── Test 3: recovery — a successful refresh restores the countdown chip ──────
{
  fetchCalls = [];
  fetchImpl = async () => ({
    ok: true,
    headers: { get: () => 'application/json' },
    json: async () => ({ data: { stopPlace: { estimatedCalls: [] } } }),
  });
  const listEl = makeListEl();
  const statusEl = makeElement('div');

  const ok = await doRefresh(listEl);
  assert.equal(ok, true, 'doRefresh reports success to the caller');
  assert.ok(
    Array.isArray(data) && data.length === 0,
    'data export reflects the fresh empty result'
  );
  tickCountdowns(listEl, statusEl);
  assert.equal(statusEl.classList.contains('status-chip--error'), false, 'error class cleared');
  assert.equal(
    statusEl.getAttribute('aria-live'),
    null,
    'live region removed on recovery so per-second countdown ticks are not announced'
  );
  assert.equal(
    statusEl.textContent,
    `${t('updatingIn')} 3${t('seconds')}`,
    'countdown chip restored with the reset interval'
  );
}

// ── Test 4: variant memory — the last good variant is tried first ────────────
{
  // Phase A: every filtered query shape is rejected with a GraphQL errors
  // array. The walk must therefore step past whatever variant memory holds
  // (an extended variant in the shared runner, or null in a standalone run)
  // and land on an unfiltered variant. Unfiltered variants carry the mode
  // fields (transportSubmode) so the client-side filter has parsed mode
  // data — see src/entur/query.js buildVariants.
  fetchCalls = [];
  fetchImpl = async (url, opts) => {
    const query = JSON.parse(opts.body).query;
    const isNoFilter = !query.includes('whiteListedModes');
    if (!isNoFilter) {
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({ errors: [{ message: 'selection rejected' }] }),
      };
    }
    return {
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({ data: { stopPlace: { estimatedCalls: [] } } }),
    };
  };
  const listEl = makeListEl();
  await doRefresh(listEl);
  const phaseA = fetchCalls.length;
  assert.ok(phaseA >= 2, `phase A should walk past rejected variants (got ${phaseA})`);
  const lastQueryA = JSON.parse(fetchCalls[phaseA - 1].opts.body).query;
  assert.ok(!lastQueryA.includes('whiteListedModes'), 'phase A ends on the no-filter variant');
  assert.ok(
    lastQueryA.includes('transportSubmode'),
    'the unfiltered variant carries the mode fields for client-side filtering'
  );

  // Phase B: memory kicks in — the working variant is tried first, one request.
  fetchCalls = [];
  await doRefresh(listEl);
  assert.equal(
    fetchCalls.length,
    1,
    `remembered variant must be tried first (got ${fetchCalls.length})`
  );
  const phaseBQuery = JSON.parse(fetchCalls[0].opts.body).query;
  assert.equal(phaseBQuery, lastQueryA, 'phase B must replay the remembered variant');
}

// ── Test 5: HttpError from a non-OK response also fails fast ─────────────────
{
  fetchCalls = [];
  fetchImpl = async () => ({
    ok: false,
    status: 500,
    statusText: 'Server Error',
    headers: { get: () => 'application/json' },
    text: async () => 'boom',
  });
  const listEl = makeListEl();
  await doRefresh(listEl);
  assert.equal(fetchCalls.length, 1, 'HTTP error must not walk all query variants');
  tickCountdowns(listEl, makeElement('div'));
}

// ── Test 6: stopRefreshLoop + no listener accumulation on restart ────────────
{
  fetchImpl = async () => ({
    ok: true,
    headers: { get: () => 'application/json' },
    json: async () => ({ data: { stopPlace: { estimatedCalls: [] } } }),
  });
  const listEl = makeListEl();
  const statusEl = makeElement('div');

  startRefreshLoop(listEl, statusEl);
  startRefreshLoop(listEl, statusEl); // restart must replace, not accumulate
  assert.equal(
    (docListeners.visibilitychange || []).length,
    1,
    'restarting the loop must not stack visibilitychange handlers'
  );

  stopRefreshLoop();
  assert.ok(clearedIntervalIds.length >= 1, 'stopRefreshLoop clears the interval');
  assert.equal((docListeners.visibilitychange || []).length, 0, 'visibility handler removed');
}

// ── Restore globals and defaults for the rest of the runner ──────────────────
DEFAULTS.STOP_ID = origDefaults.STOP_ID;
DEFAULTS.FETCH_INTERVAL = origDefaults.FETCH_INTERVAL;
globalThis.document = orig.document;
globalThis.fetch = orig.fetch;
globalThis.setInterval = orig.setInterval;
globalThis.clearInterval = orig.clearInterval;

console.log('fetch-loop.test.mjs OK');
