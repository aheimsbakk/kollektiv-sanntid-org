/**
 * sw-updater.test.mjs — tests for the REAL src/app/sw-updater.js
 *
 * The previous version of this file re-implemented the old and new timer
 * logic inside the test and compared the copies; it could never catch a
 * regression in the actual module. This version drives registerServiceWorker()
 * through stubbed navigator.serviceWorker, document, window.location, fetch,
 * and timers.
 *
 * Covered: registration wiring, update detection via updatefound/statechange,
 * version scraping from the incoming SW script, the 5-second countdown toast,
 * SKIP_WAITING postMessage, the 2 s fallback reload, controllerchange
 * reload, toast de-duplication, and non-fatal registration failure.
 *
 * Hermetic: no network, no browser. Globals are restored at the end.
 */
import assert from 'node:assert/strict';

console.log('Running sw-updater.test.mjs');

// ── Save originals ────────────────────────────────────────────────────────────
const orig = {
  navigator: globalThis.navigator,
  window: globalThis.window,
  document: globalThis.document,
  fetch: globalThis.fetch,
  setInterval: globalThis.setInterval,
  clearInterval: globalThis.clearInterval,
  setTimeout: globalThis.setTimeout,
  clearTimeout: globalThis.clearTimeout,
};

// ── Element stub ──────────────────────────────────────────────────────────────

function makeEl(tag) {
  return {
    tag,
    id: '',
    textContent: '',
    style: {},
    children: [],
    classList: {
      add() {},
      remove() {},
      contains() {
        return false;
      },
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    appendChild(node) {
      this.children.push(node);
      return node;
    },
    setAttribute() {},
  };
}

// ── Document stub: body tracks appended toasts for getElementById ────────────

const bodyChildren = [];
globalThis.document = {
  createElement: makeEl,
  getElementById: (id) => bodyChildren.find((el) => el.id === id) || null,
  querySelector: () => null,
  body: {
    appendChild: (el) => {
      bodyChildren.push(el);
      return el;
    },
  },
};

globalThis.window = {
  location: { pathname: '/', href: '' },
};

// ── Timer stubs ───────────────────────────────────────────────────────────────

let tid = 0;
let intervals = [];
let timeouts = [];
let clearedIntervalIds = [];
let clearedTimeoutIds = [];

globalThis.setInterval = (fn, ms) => {
  intervals.push({ id: ++tid, fn, ms });
  return tid;
};
globalThis.clearInterval = (id) => {
  clearedIntervalIds.push(id);
  intervals = intervals.filter((i) => i.id !== id);
};
globalThis.setTimeout = (fn, ms) => {
  timeouts.push({ id: ++tid, fn, ms });
  return tid;
};
globalThis.clearTimeout = (id) => {
  clearedTimeoutIds.push(id);
  timeouts = timeouts.filter((t) => t.id !== id);
};

function fireInterval(n) {
  for (let i = 0; i < n; i++) {
    const live = intervals[intervals.length - 1];
    if (!live) break;
    live.fn();
  }
}

// ── Fetch stub: serves a fake incoming SW script ─────────────────────────────

const fetchArgs = [];
globalThis.fetch = async (url, opts) => {
  fetchArgs.push({ url, opts });
  return { text: async () => "const VERSION = '9.9.9';\n" };
};

// ── navigator.serviceWorker stub ──────────────────────────────────────────────

const registerArgs = [];
const swListeners = {};
const regListeners = {};
let updateCalled = false;

const reg = {
  waiting: null,
  installing: null,
  update: async () => {
    updateCalled = true;
  },
  addEventListener: (type, fn) => {
    (regListeners[type] ||= []).push(fn);
  },
};

function makeNavigatorStub(registerImpl) {
  return {
    serviceWorker: {
      controller: null,
      addEventListener: (type, fn) => {
        (swListeners[type] ||= []).push(fn);
      },
      register:
        registerImpl ||
        (async (url, opts) => {
          registerArgs.push({ url, opts });
          return reg;
        }),
    },
  };
}

Object.defineProperty(globalThis, 'navigator', {
  value: makeNavigatorStub(),
  configurable: true,
  writable: true,
});

// ── Import the real module under test ────────────────────────────────────────

const { registerServiceWorker } = await import('../src/app/sw-updater.js');
const { VERSION } = await import('../src/config.js');
const { t } = await import('../src/i18n.js');

// ── Test 1: registration wiring ──────────────────────────────────────────────
{
  await registerServiceWorker();
  assert.equal(registerArgs.length, 1, 'register called once');
  assert.equal(registerArgs[0].url, './sw.js');
  assert.equal(registerArgs[0].opts.updateViaCache, 'none', 'SW updates must bypass HTTP cache');
  assert.ok(updateCalled, 'reg.update() probed immediately after register');
  assert.ok(swListeners.controllerchange?.length >= 1, 'controllerchange wired before register');
}

// ── Test 2: updatefound + installed state shows the countdown toast ─────────
{
  // Simulate the platform reporting a newly installed worker
  const installing = {
    state: 'installing',
    _listeners: {},
    addEventListener(type, fn) {
      (this._listeners[type] ||= []).push(fn);
    },
  };
  reg.installing = installing;
  for (const fn of regListeners.updatefound || []) fn();
  assert.ok(
    installing._listeners.statechange?.length === 1,
    'statechange wired on installing worker'
  );

  navigator.serviceWorker.controller = { fake: true }; // an existing controller ⇒ update flow
  installing.state = 'installed';
  for (const fn of installing._listeners.statechange) await fn();

  assert.equal(fetchArgs.length, 1, 'incoming SW script fetched to scrape the new version');
  assert.equal(fetchArgs[0].url, './sw.js');
  assert.equal(fetchArgs[0].opts.cache, 'reload', 'version scrape must bypass the SW cache');

  const toast = bodyChildren.find((el) => el.id === 'sw-update-toast');
  assert.ok(toast, 'update toast appended to body');
  const [lineAvail, lineFrom, lineCount] = toast.children;
  assert.equal(lineAvail.textContent, t('newVersionAvailable'));
  assert.equal(lineFrom.textContent, `${t('upgradingFrom')} ${VERSION} ${t('to')} 9.9.9`);
  assert.match(lineCount.textContent, /\d/);
  assert.equal(intervals.length, 1, 'countdown interval started');
  assert.equal(intervals[0].ms, 1000);
}

// ── Test 3: countdown reaches zero → SKIP_WAITING + fallback reload ─────────
{
  const posted = [];
  reg.waiting = {
    postMessage: (msg) => posted.push(msg),
  };

  fireInterval(5); // 5 → 0

  assert.deepEqual(posted, [{ type: 'SKIP_WAITING' }], 'SKIP_WAITING sent to the waiting worker');
  assert.equal(clearedIntervalIds.length >= 1, true, 'countdown interval cleared at zero');
  assert.equal(timeouts.length, 1, 'fallback reload timer armed');
  assert.equal(timeouts[0].ms, 2000, 'fallback fires after 2 s');
}

// ── Test 4: controllerchange reloads and cancels the fallback ────────────────
{
  for (const fn of swListeners.controllerchange) fn();
  assert.ok(clearedTimeoutIds.length >= 1, 'fallback reload cancelled on controllerchange');
  assert.ok(
    window.location.href.startsWith('/?t='),
    'page reloaded with a cache-bust timestamp, got: ' + window.location.href
  );
}

// ── Test 5: a second update does not stack toasts or intervals ───────────────
{
  const intervalsBefore = intervals.length;
  const installing = {
    state: 'installing',
    _listeners: {},
    addEventListener(type, fn) {
      (this._listeners[type] ||= []).push(fn);
    },
  };
  reg.installing = installing;
  for (const fn of regListeners.updatefound || []) fn();
  installing.state = 'installed';
  for (const fn of installing._listeners.statechange) await fn();

  assert.equal(
    bodyChildren.filter((el) => el.id === 'sw-update-toast').length,
    1,
    'toast de-duplicated via getElementById guard'
  );
  assert.equal(intervals.length, intervalsBefore, 'no second countdown interval');
}

// ── Test 6: registration failure is non-fatal ────────────────────────────────
{
  Object.defineProperty(globalThis, 'navigator', {
    value: makeNavigatorStub(async () => {
      throw new Error('registration blocked');
    }),
    configurable: true,
    writable: true,
  });
  await registerServiceWorker(); // must not throw
}

// ── Restore globals ───────────────────────────────────────────────────────────
Object.defineProperty(globalThis, 'navigator', {
  value: orig.navigator,
  configurable: true,
  writable: true,
});
globalThis.window = orig.window;
globalThis.document = orig.document;
globalThis.fetch = orig.fetch;
globalThis.setInterval = orig.setInterval;
globalThis.clearInterval = orig.clearInterval;
globalThis.setTimeout = orig.setTimeout;
globalThis.clearTimeout = orig.clearTimeout;

console.log('sw-updater.test.mjs OK');
