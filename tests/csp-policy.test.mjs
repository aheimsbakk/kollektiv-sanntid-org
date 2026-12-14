/**
 * csp-policy.test.mjs — regression tests for the Content-Security-Policy
 * declared in src/index.html.
 *
 * The policy is declarative configuration that the browser enforces
 * verbatim, so the delivered text is the behavior under test: this suite
 * parses the CSP meta tag and asserts the invariants the app depends on.
 *
 * Regression guarded: the service-worker update flow
 * (src/app/sw-updater.js) fetches ./sw.js — a same-origin request — to read
 * the new version number for the update toast. A connect-src that omits
 * 'self' makes the browser block that fetch (TypeError plus console
 * violations), so the toast degrades to a placeholder and every update logs
 * CSP errors.
 *
 * Hermetic: file read only, no DOM, no network.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

console.log('Running csp-policy.test.mjs');

const here = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.join(here, '..', 'src', 'index.html');
const html = readFileSync(htmlPath, 'utf8');

// Extract the CSP meta tag content.
const metaMatch = html.match(
  /<meta[^>]*http-equiv="Content-Security-Policy"[^>]*content="([^"]+)"/
);
assert.ok(metaMatch, 'index.html must declare a Content-Security-Policy meta tag');
const policy = metaMatch[1];

// Parse "directive source source; directive source" into a map.
const directives = {};
for (const part of policy.split(';')) {
  const tokens = part.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) continue;
  directives[tokens[0]] = tokens.slice(1);
}

// ── Test 1: connect-src allows same-origin requests ──────────────────────────
// The SW updater fetches ./sw.js (same origin) to show the new version in the
// update toast. Without 'self' the browser blocks it.
{
  const connect = directives['connect-src'];
  assert.ok(connect, 'policy must declare connect-src');
  assert.ok(
    connect.includes("'self'"),
    "connect-src must include 'self' so same-origin fetches (sw.js version probe) are allowed"
  );
}

// ── Test 2: connect-src still allows the Entur API ───────────────────────────
{
  const connect = directives['connect-src'] || [];
  assert.ok(
    connect.includes('https://api.entur.io'),
    "connect-src must allow the Entur API — the app's only data source"
  );
}

// ── Test 3: connect-src stays a narrow whitelist ─────────────────────────────
// Besides 'self', only the Entur API may be contacted. Guards against silent
// policy widening (wildcards or unknown hosts).
{
  const connect = directives['connect-src'] || [];
  const external = connect.filter((s) => s !== "'self'");
  assert.deepEqual(
    external,
    ['https://api.entur.io'],
    'connect-src must not widen beyond self + the Entur API'
  );
}

// ── Test 4: no inline scripts, by policy and by markup ───────────────────────
// The theme bootstrap lives in an external same-origin file, so script-src
// needs no hash allowlist and the document must never grow an inline <script>
// (a hash-based allowlist would silently go stale on every edit).
{
  const script = directives['script-src'] || [];
  assert.ok(
    !script.includes("'unsafe-inline'"),
    'script-src must not allow unrestricted inline scripts'
  );
  assert.deepEqual(
    script,
    ["'self'"],
    'script-src must stay a plain self allowlist — no hashes, no inline sources'
  );

  // Every <script> element in the document must carry a src attribute.
  // HTML comments are stripped first: documentation may mention the tag.
  const markup = html.replace(/<!--[\s\S]*?-->/g, '');
  const inlineScript = markup.match(/<script(?![^>]*\bsrc=)[^>]*>/i);
  assert.ok(
    !inlineScript,
    `index.html must not contain inline scripts (found: ${inlineScript?.[0]})`
  );
}

console.log('csp-policy.test.mjs OK');
