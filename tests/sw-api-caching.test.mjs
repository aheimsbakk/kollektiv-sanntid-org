/**
 * sw-api-caching.test.mjs — fetch-routing behavior tests for the REAL src/sw.js
 *
 * The previous version of this file asserted with string greps over the sw.js
 * source ("contains isExternalAPI", "no ignoreSearch:true"). This version
 * stubs the SW global scope and drives the real fetch handler:
 *
 *   - external API requests bypass the cache entirely (network-only)
 *   - same-origin assets are cache-first (exact match, no ignoreSearch)
 *   - cache misses fall through to the network and repopulate the cache
 *   - offline responses degrade to a 503 "Offline" response
 *   - navigations are network-first with a cached fallback
 *
 * Hermetic: no network, no browser. Globals are restored at the end.
 */
import assert from 'node:assert/strict';

console.log('Running sw-api-caching.test.mjs');

// ── Save originals ────────────────────────────────────────────────────────────
const orig = {
  self: globalThis.self,
  caches: globalThis.caches,
  fetch: globalThis.fetch,
};

// ── SW global scope stubs ─────────────────────────────────────────────────────

const listeners = {};
globalThis.self = {
  location: { hostname: 'kollektiv.sanntid.org' },
  addEventListener: (type, fn) => {
    (listeners[type] ||= []).push(fn);
  },
};

const spies = { openCalls: [], putCalls: [], matchCalls: [], fetchCalls: [] };
let matchBehavior = async () => undefined;
let fetchBehavior = async () => ({ ok: true, clone: () => ({ cloned: true }) });

const cacheStub = {
  put: async (req, res) => {
    spies.putCalls.push({ req, res });
  },
  match: async (req, opts) => {
    spies.matchCalls.push({ req, opts });
    return matchBehavior(req);
  },
};

globalThis.caches = {
  open: async (name) => {
    spies.openCalls.push(name);
    return cacheStub;
  },
  // The navigation fallback calls caches.match(req) / caches.match('./')
  // directly on the CacheStorage object (see sw.js fetch handler).
  match: async (req, opts) => {
    spies.matchCalls.push({ req, opts });
    return matchBehavior(req);
  },
};

globalThis.fetch = async (req) => {
  spies.fetchCalls.push(req);
  return fetchBehavior(req);
};

/** Drive the real fetch handler with one request and resolve its response. */
async function handleFetch(request) {
  let resolved = null;
  const ev = {
    request,
    respondWith: (p) => {
      resolved = p;
    },
  };
  for (const fn of listeners.fetch || []) fn(ev);
  assert.ok(resolved, 'handler called respondWith');
  return resolved;
}

function makeRequest(overrides = {}) {
  return {
    url: 'https://kollektiv.sanntid.org/app.js',
    method: 'GET',
    mode: 'default',
    headers: {
      get: (h) => (h === 'accept' ? '*/*' : null),
    },
    ...overrides,
  };
}

function resetSpies() {
  spies.openCalls.length = 0;
  spies.putCalls.length = 0;
  spies.matchCalls.length = 0;
  spies.fetchCalls.length = 0;
}

// ── Import the real service worker (cache-busted query = fresh instance) ─────

await import('../src/sw.js?suite=sw-api');

// ── Test 1: external API requests are network-only ───────────────────────────
{
  resetSpies();
  const apiRes = { ok: true, api: true };
  fetchBehavior = async () => apiRes;
  const req = makeRequest({ url: 'https://api.entur.io/journey-planner/v3/graphql' });
  const result = await handleFetch(req);

  assert.equal(spies.fetchCalls.length, 1, 'external request hits the network');
  assert.equal(spies.openCalls.length, 0, 'external request never touches the cache');
  assert.equal(spies.putCalls.length, 0, 'external response is never cached');
  assert.equal(result, apiRes, 'external response passed through');
}

// ── Test 2: same-origin asset — cache hit is served without network ──────────
{
  resetSpies();
  const cachedResponse = { cached: true };
  matchBehavior = async () => cachedResponse;

  const req = makeRequest();
  const result = await handleFetch(req);

  assert.equal(result, cachedResponse, 'cache hit returned as-is');
  assert.equal(spies.fetchCalls.length, 0, 'no network request on a cache hit');
  assert.equal(spies.matchCalls.length, 1, 'exactly one cache lookup');
  assert.equal(
    spies.matchCalls[0].opts,
    undefined,
    'cache.match must not use ignoreSearch (stale-asset risk)'
  );
}

// ── Test 3: same-origin asset — miss falls through to network + repopulate ───
{
  resetSpies();
  matchBehavior = async () => undefined;
  const netRes = { ok: true, clone: () => ({ cloned: true }) };
  fetchBehavior = async () => netRes;

  const req = makeRequest();
  const result = await handleFetch(req);

  assert.equal(result, netRes, 'network response returned to the page');
  assert.equal(spies.putCalls.length, 1, 'network response cached for next time');
  assert.deepEqual(
    spies.putCalls[0].res,
    { cloned: true },
    'the clone is stored, not the original'
  );
}

// ── Test 4: same-origin asset — offline and uncached degrades to 503 ─────────
{
  resetSpies();
  matchBehavior = async () => undefined;
  fetchBehavior = async () => {
    throw new TypeError('network down');
  };

  const req = makeRequest();
  const result = await handleFetch(req);

  assert.equal(result.status, 503, 'offline fallback returns 503');
  assert.equal(await result.text(), 'Offline');
}

// ── Test 5: navigation — network-first, fresh HTML cached ────────────────────
{
  resetSpies();
  matchBehavior = async () => undefined;
  const netRes = { ok: true, clone: () => ({ clonedHtml: true }) };
  fetchBehavior = async () => netRes;

  const req = makeRequest({
    url: 'https://kollektiv.sanntid.org/',
    mode: 'navigate',
    headers: { get: (h) => (h === 'accept' ? 'text/html' : null) },
  });
  const result = await handleFetch(req);

  assert.equal(result, netRes, 'fresh navigation response returned');
  assert.equal(spies.putCalls.length, 1, 'fresh HTML written back to the cache');
}

// ── Test 6: navigation offline — cached fallback wins ────────────────────────
{
  resetSpies();
  const cachedNav = { offlineNav: true };
  // The handler tries caches.match(request) first, then caches.match('./')
  matchBehavior = async (r) => (r === './' || (r && r.url === './') ? cachedNav : undefined);
  fetchBehavior = async () => {
    throw new TypeError('network down');
  };

  const req = makeRequest({
    url: 'https://kollektiv.sanntid.org/',
    mode: 'navigate',
    headers: { get: (h) => (h === 'accept' ? 'text/html' : null) },
  });
  const result = await handleFetch(req);

  assert.equal(result, cachedNav, 'cached navigation served when offline');
}

// ── Test 7: navigation offline with nothing cached degrades to 503 ───────────
{
  resetSpies();
  matchBehavior = async () => undefined;
  fetchBehavior = async () => {
    throw new TypeError('network down');
  };

  const req = makeRequest({
    url: 'https://kollektiv.sanntid.org/',
    mode: 'navigate',
    headers: { get: (h) => (h === 'accept' ? 'text/html' : null) },
  });
  const result = await handleFetch(req);

  assert.equal(result.status, 503, 'uncached offline navigation returns 503');
}

// ── Restore globals ───────────────────────────────────────────────────────────
globalThis.self = orig.self;
globalThis.caches = orig.caches;
globalThis.fetch = orig.fetch;

console.log('sw-api-caching.test.mjs OK');
