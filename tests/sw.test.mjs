/**
 * sw.test.mjs — behavior tests for the REAL src/sw.js + version invariants
 *
 * The previous version of this file asserted with regexes over the service
 * worker source text ("has an install listener", "contains SKIP_WAITING").
 * Source-text greps cannot catch broken behavior. This version stubs the SW
 * global scope (self, caches, clients, fetch) and drives the real event
 * handlers: install precache, activate cleanup, and SKIP_WAITING messaging.
 *
 * Cross-file version/asset invariants (VERSION consistency, exhaustive ASSETS
 * completeness) are kept — those are legitimate manifest checks, not behavior greps.
 *
 * Hermetic: no network, no browser. Globals are restored at the end.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

console.log('Running sw.test.mjs');

// ── Save originals ────────────────────────────────────────────────────────────
const orig = {
  self: globalThis.self,
  caches: globalThis.caches,
  clients: globalThis.clients,
  fetch: globalThis.fetch,
  Request: globalThis.Request,
};

// ── SW global scope stubs ─────────────────────────────────────────────────────

const listeners = {};
let skipWaitingCalls = 0;

globalThis.self = {
  location: { hostname: 'kollektiv.sanntid.org' },
  addEventListener: (type, fn) => {
    (listeners[type] ||= []).push(fn);
  },
  skipWaiting: () => {
    skipWaitingCalls++;
  },
};

const spies = {
  openCalls: [],
  addAllCalls: [],
  putCalls: [],
  matchCalls: [],
  deleteCalls: [],
  keysResult: [],
};
let matchBehavior = async () => undefined;

const cacheStub = {
  addAll: async (requests) => {
    spies.addAllCalls.push(requests);
  },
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
  keys: async () => spies.keysResult,
  delete: async (name) => {
    spies.deleteCalls.push(name);
  },
};

let claimCalls = 0;
globalThis.clients = {
  claim: async () => {
    claimCalls++;
  },
};

globalThis.Request = class FakeRequest {
  constructor(url, init) {
    this.url = url;
    this.init = init || {};
    this.cache = this.init.cache;
  }
};

function fire(type, event) {
  for (const fn of listeners[type] || []) fn(event);
}

// ── Import the real service worker (cache-busted query = fresh instance) ─────

await import('../src/sw.js?suite=sw-behavior');

// ── Test 1: install precaches every asset, bypassing the HTTP cache ──────────
{
  let installPromise = null;
  fire('install', { waitUntil: (p) => (installPromise = p) });
  await installPromise;

  assert.equal(spies.addAllCalls.length, 1, 'install opens one cache and calls addAll');
  const requests = spies.addAllCalls[0];

  // The ASSETS list in the source must match what was precached
  const swSource = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8');
  const assetsBlock = swSource.match(/const ASSETS = \[([\s\S]*?)\];/);
  assert.ok(assetsBlock, 'ASSETS array found in sw.js');
  // Note: [^']* allows the bare './' root entry (zero chars after the slash)
  const declaredCount = (assetsBlock[1].match(/'\.\/[^']*'/g) || []).length;
  assert.equal(requests.length, declaredCount, 'every declared ASSETS entry is precached');

  assert.ok(
    requests.every((r) => r.cache === 'reload'),
    'precache requests must bypass the HTTP cache (cache: reload)'
  );
  assert.ok(
    requests.some((r) => r.url === './index.html') && requests.some((r) => r.url === './app.js'),
    'core assets present in the precache list'
  );
}

// ── Test 2: activate deletes old caches and claims clients ───────────────────
{
  spies.keysResult = ['departures-v0.0.1', 'departures-v1.2.3', 'some-other-cache'];
  const currentCacheName = spies.openCalls[0]; // captured from install: departures-v<VERSION>

  let activatePromise = null;
  fire('activate', { waitUntil: (p) => (activatePromise = p) });
  await activatePromise;

  assert.deepEqual(
    spies.deleteCalls.sort(),
    ['departures-v0.0.1', 'departures-v1.2.3', 'some-other-cache']
      .filter((k) => k !== currentCacheName)
      .sort(),
    'only caches other than the current versioned cache are deleted'
  );
  assert.equal(claimCalls, 1, 'clients.claim() called so controllerchange fires reliably');
}

// ── Test 3: SKIP_WAITING message triggers skipWaiting; junk is ignored ───────
{
  fire('message', { data: { type: 'SKIP_WAITING' } });
  assert.equal(skipWaitingCalls, 1, 'SKIP_WAITING forwards to skipWaiting()');

  fire('message', { data: null });
  fire('message', { data: { type: 'SOMETHING_ELSE' } });
  assert.equal(skipWaitingCalls, 1, 'non-SKIP_WAITING messages ignored');
}

// ── Test 4: version invariants across files (manifest checks) ────────────────
{
  const swContent = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8');
  const configContent = readFileSync(new URL('../src/config.js', import.meta.url), 'utf8');
  const pkgContent = readFileSync(new URL('../package.json', import.meta.url), 'utf8');

  const swVersion = swContent.match(/const VERSION = '([0-9]+\.[0-9]+\.[0-9]+)';/);
  const configVersion = configContent.match(/export const VERSION = '([0-9]+\.[0-9]+\.[0-9]+)';/);
  assert.ok(swVersion, 'VERSION constant found in sw.js');
  assert.ok(configVersion, 'VERSION constant found in config.js');
  assert.equal(swVersion[1], configVersion[1], 'sw.js and config.js versions must match');

  const pkgVersion = pkgContent.match(/"version":\s*"([0-9]+\.[0-9]+\.[0-9]+)"/);
  assert.ok(pkgVersion, 'version found in package.json');
  assert.equal(pkgVersion[1], configVersion[1], 'package.json version must match config.js');

  assert.match(
    swContent,
    /const CACHE_NAME = [`']departures-v\$\{VERSION\}[`'];/,
    'CACHE_NAME must derive from VERSION so releases rotate the cache'
  );

  // Exhaustive ASSETS completeness, both directions:
  //   forward — every file shipped under src/ must be precached, except the
  //             documented exclusions. Catches a newly added module that was
  //             never listed (the gap that hid ui/platform-label.js).
  //   reverse — ASSETS must not name a file that no longer exists (renames,
  //             deletions). The './' root entry is a directory index, not a file.
  const assetsBlock = swContent.match(/const ASSETS = \[([\s\S]*?)\];/);
  assert.ok(assetsBlock, 'ASSETS array found in sw.js');
  const assets = new Set([...assetsBlock[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]));

  const NOT_CACHED = new Set(['./sw.js', './sitemap.xml']);

  const srcDir = fileURLToPath(new URL('../src', import.meta.url));
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const full = join(dir, e.name);
      return e.isDirectory() ? walk(full) : ['./' + relative(srcDir, full).split(sep).join('/')];
    });
  const shippedFiles = walk(srcDir);

  const missing = shippedFiles.filter((f) => !NOT_CACHED.has(f) && !assets.has(f));
  assert.deepEqual(missing, [], `ASSETS is missing shipped files: ${missing.join(', ')}`);

  const stale = [...assets].filter((a) => a !== './' && !shippedFiles.includes(a));
  assert.deepEqual(stale, [], `ASSETS references files that no longer exist: ${stale.join(', ')}`);
}

// ── Restore globals ───────────────────────────────────────────────────────────
globalThis.self = orig.self;
globalThis.caches = orig.caches;
globalThis.clients = orig.clients;
globalThis.fetch = orig.fetch;
globalThis.Request = orig.Request;

console.log('sw.test.mjs OK');
