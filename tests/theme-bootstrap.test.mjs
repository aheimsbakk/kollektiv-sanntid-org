/**
 * theme-bootstrap.test.mjs — tests for the REAL src/theme-bootstrap.js
 *
 * The bootstrap is a classic (non-module) script that runs before first paint.
 * Each scenario executes the file's text in a fresh node:vm context with
 * stubbed document/localStorage/window globals, so the real boot logic runs
 * without a browser.
 *
 * Covers:
 *   1. Stored 'light'/'dark' apply the class, background, and collapse the
 *      two theme-color metas into one unconditional tag.
 *   2. Auto/unset/invalid values follow the OS preference and leave the
 *      media-query metas untouched.
 *   3. A throwing localStorage (private browsing) falls back to the OS
 *      preference with a warning instead of killing the bootstrap.
 *   4. index.html loads the script as a classic script — a type="module"
 *      load would defer it past first paint and break the contract.
 *
 * Hermetic: no browser, no network.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

console.log('Running theme-bootstrap.test.mjs');

const here = path.dirname(fileURLToPath(import.meta.url));
const scriptPath = path.join(here, '..', 'src', 'theme-bootstrap.js');
const scriptText = readFileSync(scriptPath, 'utf8');

// ── Scenario runner ───────────────────────────────────────────────────────────

function makeMeta(content, media) {
  return {
    name: 'theme-color',
    content,
    removed: false,
    _attrs: media ? { media } : {},
    remove() {
      this.removed = true;
    },
    removeAttribute(k) {
      delete this._attrs[k];
    },
    getAttribute(k) {
      return this._attrs[k] ?? null;
    },
  };
}

function runBootstrap({ stored, throwsOnRead = false, prefersLight = true }) {
  const classSet = new Set();
  const rootEl = {
    classList: {
      add: (c) => classSet.add(c),
      remove: (c) => classSet.delete(c),
      contains: (c) => classSet.has(c),
    },
    style: {},
  };
  // Two theme-color metas, exactly like index.html ships them
  const metas = [
    makeMeta('#f5f7fa', '(prefers-color-scheme: light)'),
    makeMeta('#0b0f1a', '(prefers-color-scheme: dark)'),
  ];
  const warnings = [];

  const sandbox = {
    console: {
      warn: (...args) => warnings.push(args),
    },
    localStorage: {
      getItem(k) {
        if (throwsOnRead) throw new Error('storage blocked');
        return k === 'kollektiv-theme' ? stored : null;
      },
    },
    window: {
      matchMedia(query) {
        assert.equal(query, '(prefers-color-scheme: light)');
        return { matches: prefersLight };
      },
    },
    document: {
      documentElement: rootEl,
      querySelectorAll(sel) {
        assert.equal(sel, 'meta[name="theme-color"]');
        return metas.filter((m) => !m.removed);
      },
    },
  };

  vm.runInNewContext(scriptText, sandbox);
  return { rootEl, metas, classSet, warnings };
}

// ── Test 1: stored 'light' — class, background, collapsed metas ──────────────
{
  const { rootEl, metas, classSet } = runBootstrap({ stored: 'light' });
  assert.ok(classSet.has('theme-light'), 'light class applied to <html>');
  assert.equal(rootEl.style.backgroundColor, '#f5f7fa', 'light background forced');

  const live = metas.filter((m) => !m.removed);
  assert.equal(live.length, 1, 'two metas collapse into one');
  assert.equal(live[0].content, '#f5f7fa', 'collapsed meta carries the light color');
  assert.equal(live[0].getAttribute('media'), null, 'collapsed meta has no media attribute');
}

// ── Test 2: stored 'dark' — no class, dark background, collapsed metas ───────
{
  const { rootEl, metas, classSet } = runBootstrap({ stored: 'dark' });
  assert.ok(!classSet.has('theme-light'), 'no light class in dark mode');
  assert.equal(rootEl.style.backgroundColor, '#0b0f1a', 'dark background forced');

  const live = metas.filter((m) => !m.removed);
  assert.equal(live.length, 1, 'two metas collapse into one');
  assert.equal(live[0].content, '#0b0f1a', 'collapsed meta carries the dark color');
}

// ── Test 3: auto/unset/invalid follow the OS and keep both metas ─────────────
{
  // Unset + light OS
  const a = runBootstrap({ stored: null, prefersLight: true });
  assert.ok(a.classSet.has('theme-light'), 'unset storage + light OS → light class');
  assert.equal(a.metas.filter((m) => !m.removed).length, 2, 'auto mode keeps both metas');

  // Explicit 'auto' + dark OS
  const b = runBootstrap({ stored: 'auto', prefersLight: false });
  assert.ok(!b.classSet.has('theme-light'), 'auto storage + dark OS → no light class');
  assert.equal(b.rootEl.style.backgroundColor, '#0b0f1a', 'dark background in auto+dark');
  assert.equal(b.metas.filter((m) => !m.removed).length, 2, 'auto mode keeps both metas');

  // Invalid value behaves like auto
  const c = runBootstrap({ stored: 'not-a-theme', prefersLight: true });
  assert.ok(c.classSet.has('theme-light'), 'invalid stored value falls back to OS');
}

// ── Test 4: throwing storage must not kill the bootstrap ─────────────────────
{
  const { rootEl, warnings, metas } = runBootstrap({
    stored: 'light',
    throwsOnRead: true,
    prefersLight: false,
  });
  assert.equal(
    rootEl.style.backgroundColor,
    '#0b0f1a',
    'blocked storage falls back to the OS preference (dark)'
  );
  assert.ok(warnings.length >= 1, 'the storage failure is logged, not silent');
  assert.equal(metas.filter((m) => !m.removed).length, 2, 'no meta collapse when theme is unknown');
}

// ── Test 5: index.html loads it as a classic script ──────────────────────────
{
  const html = readFileSync(path.join(here, '..', 'src', 'index.html'), 'utf8');
  assert.match(
    html,
    /<script src="\.\/theme-bootstrap\.js"><\/script>/,
    'bootstrap must load as a classic script (no type="module" — deferred execution would flash the wrong theme)'
  );
}

console.log('theme-bootstrap.test.mjs OK');
