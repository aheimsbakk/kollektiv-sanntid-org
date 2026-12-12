/**
 * theme-toggle.test.mjs — tests for the REAL src/ui/theme-toggle.js
 *
 * Covers (audit finding 4.3):
 *   1. getTheme returns the stored theme, falls back to 'auto' for invalid
 *      values, and survives a throwing localStorage (private-browsing style
 *      blocks must not break boot — initTheme() runs at module top level).
 *   2. saveTheme swallows write failures; the toggle keeps cycling.
 *   3. Theme cycle light → auto → dark → light with the onChange callback.
 *   4. Auto mode follows the system prefers-color-scheme.
 *   5. <meta name="theme-color"> collapse/restore when switching modes.
 *   6. destroy() removes the matchMedia change listener.
 *
 * Hermetic: no browser, no network. Globals are restored at the end.
 */
import assert from 'node:assert/strict';

console.log('Running theme-toggle.test.mjs');

// ── Save originals ────────────────────────────────────────────────────────────
const orig = {
  document: globalThis.document,
  window: globalThis.window,
  consoleWarn: console.warn,
};

// ── Storage stub ──────────────────────────────────────────────────────────────

const storage = {
  store: {},
  getItem(k) {
    return this.store[k] ?? null;
  },
  setItem(k, v) {
    this.store[k] = String(v);
  },
};
globalThis.localStorage = storage;

// ── DOM stub ──────────────────────────────────────────────────────────────────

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
  };
}

function makeElement(tag) {
  return {
    tag,
    name: '',
    content: '',
    type: '',
    title: '',
    textContent: '',
    className: '',
    children: [],
    style: {},
    _attrs: {},
    _listeners: {},
    classList: makeClassList(),
    setAttribute(k, v) {
      this._attrs[k] = v;
    },
    getAttribute(k) {
      return this._attrs[k] ?? null;
    },
    removeAttribute(k) {
      delete this._attrs[k];
    },
    addEventListener(type, fn) {
      (this._listeners[type] ||= []).push(fn);
    },
    removeEventListener(type, fn) {
      this._listeners[type] = (this._listeners[type] || []).filter((f) => f !== fn);
    },
    dispatch(type, event = {}) {
      for (const fn of this._listeners[type] || []) fn(event);
    },
    appendChild(node) {
      this.children.push(node);
      return node;
    },
    remove() {
      // Meta elements are tracked in the metas array; remove itself from there
      const idx = metas.indexOf(this);
      if (idx >= 0) metas.splice(idx, 1);
    },
    insertAdjacentElement(position, node) {
      if (position !== 'afterend') throw new Error('unsupported position: ' + position);
      const idx = metas.indexOf(this);
      metas.splice(idx + 1, 0, node);
    },
  };
}

// Two initial theme-color metas, exactly like index.html ships them
const metas = [
  {
    ...makeElement('meta'),
    name: 'theme-color',
    content: '#f5f7fa',
    _attrs: { media: '(prefers-color-scheme: light)' },
  },
  {
    ...makeElement('meta'),
    name: 'theme-color',
    content: '#0b0f1a',
    _attrs: { media: '(prefers-color-scheme: dark)' },
  },
];
// The spread copies do not share the remove()/insertAdjacentElement closures
// with the live metas array — rewire them:
for (const m of metas) {
  m.remove = function () {
    const idx = metas.indexOf(this);
    if (idx >= 0) metas.splice(idx, 1);
  };
  m.insertAdjacentElement = function (position, node) {
    const idx = metas.indexOf(this);
    metas.splice(idx + 1, 0, node);
  };
}

const rootEl = makeElement('html');
rootEl.style = {};

globalThis.document = {
  documentElement: rootEl,
  head: {
    appendChild(node) {
      metas.push(node);
      return node;
    },
  },
  createElement: makeElement,
  querySelectorAll(sel) {
    if (sel === 'meta[name="theme-color"]') return metas.filter((m) => m.name === 'theme-color');
    return [];
  },
  querySelector(sel) {
    if (sel === 'meta[name="theme-color"]')
      return metas.find((m) => m.name === 'theme-color') || null;
    return null;
  },
};

// ── matchMedia stub ───────────────────────────────────────────────────────────

let prefersDark = false;
let mediaListenerCount = 0;

globalThis.window = {
  matchMedia(query) {
    assert.equal(query, '(prefers-color-scheme: dark)');
    const listeners = [];
    return {
      get matches() {
        return prefersDark;
      },
      addEventListener(type, fn) {
        if (type === 'change') {
          listeners.push(fn);
          mediaListenerCount++;
        }
      },
      removeEventListener(type, fn) {
        if (type === 'change') {
          const idx = listeners.indexOf(fn);
          if (idx >= 0) {
            listeners.splice(idx, 1);
            mediaListenerCount--;
          }
        }
      },
    };
  },
};

// Silence the expected console.warn from the storage-block tests
const warnings = [];
console.warn = (...args) => warnings.push(args);

// ── Import the real module under test ────────────────────────────────────────

const { getTheme, createThemeToggle, initTheme } = await import('../src/ui/theme-toggle.js');
const { UI_EMOJIS } = await import('../src/config.js');

// ── Test 1: getTheme reads storage, validates, survives failures ─────────────
{
  storage.store = {};
  assert.equal(getTheme(), 'auto', 'empty storage defaults to auto');

  storage.store['kollektiv-theme'] = 'dark';
  assert.equal(getTheme(), 'dark', 'stored dark theme is returned');

  storage.store['kollektiv-theme'] = 'not-a-theme';
  assert.equal(getTheme(), 'auto', 'invalid stored value falls back to auto');

  // Throwing storage (private browsing / locked-down webview)
  const origGetItem = storage.getItem;
  storage.getItem = () => {
    throw new Error('storage blocked');
  };
  warnings.length = 0;
  assert.equal(getTheme(), 'auto', 'throwing getItem must fall back to auto, not propagate');
  assert.ok(warnings.length >= 1, 'the failure is logged, not silent');
  storage.getItem = origGetItem;
}

// ── Test 2: blocked writes do not break the toggle ───────────────────────────
{
  storage.store = {};
  const origSetItem = storage.setItem;
  storage.setItem = () => {
    throw new Error('quota exceeded');
  };
  warnings.length = 0;

  const seen = [];
  const button = createThemeToggle((theme) => seen.push(theme));
  // Initial theme is auto; one click → dark (saveTheme throws internally)
  button.dispatch('click');
  assert.deepEqual(seen, ['dark'], 'toggle still cycles when writes are blocked');
  assert.equal(button.textContent, UI_EMOJIS.themeDark, 'button icon updated');

  button.destroy();
  storage.setItem = origSetItem;
}

// ── Test 3: full cycle light → auto → dark → light ───────────────────────────
{
  storage.store['kollektiv-theme'] = 'light';
  const seen = [];
  const button = createThemeToggle((theme) => seen.push(theme));
  assert.equal(button.textContent, UI_EMOJIS.themeLight);

  button.dispatch('click'); // light → auto
  button.dispatch('click'); // auto → dark
  button.dispatch('click'); // dark → light

  assert.deepEqual(seen, ['auto', 'dark', 'light'], 'onChange receives every new theme');
  assert.equal(button.textContent, UI_EMOJIS.themeLight, 'icon back to light');
  assert.equal(storage.store['kollektiv-theme'], 'light', 'final theme persisted');
  assert.ok(rootEl.classList.contains('theme-light'), 'light theme applied to <html>');

  button.destroy();
}

// ── Test 4: auto mode follows the system preference ──────────────────────────
{
  prefersDark = true;
  storage.store['kollektiv-theme'] = 'auto';
  const button = createThemeToggle();
  assert.ok(!rootEl.classList.contains('theme-light'), 'dark system → no light class');
  assert.equal(rootEl.style.backgroundColor, '#0b0f1a');
  assert.equal(button.textContent, UI_EMOJIS.themeAuto);
  button.destroy();

  prefersDark = false;
  const button2 = createThemeToggle();
  assert.ok(rootEl.classList.contains('theme-light'), 'light system → light class');
  assert.equal(rootEl.style.backgroundColor, '#f5f7fa');
  button2.destroy();
}

// ── Test 5: theme-color meta collapse (manual) and restore (auto) ────────────
{
  storage.store['kollektiv-theme'] = 'light';
  const button = createThemeToggle();
  // light is manual: both meta tags collapse into one unconditional tag
  assert.equal(metas.length, 1, 'manual theme collapses the two metas into one');
  assert.equal(metas[0].content, '#f5f7fa');
  assert.equal(metas[0]._attrs.media, undefined, 'collapsed meta has no media attribute');

  // One click: light → auto → the two media-driven metas are restored
  button.dispatch('click');
  assert.equal(metas.length, 2, 'auto mode restores both media-query metas');
  assert.equal(metas[0]._attrs.media, '(prefers-color-scheme: light)');
  assert.equal(metas[1]._attrs.media, '(prefers-color-scheme: dark)');

  button.destroy();
}

// ── Test 6: initTheme survives fully blocked storage ─────────────────────────
{
  const origGetItem = storage.getItem;
  storage.getItem = () => {
    throw new Error('storage blocked');
  };
  warnings.length = 0;
  assert.doesNotThrow(() => initTheme(), 'initTheme must never throw at boot');
  storage.getItem = origGetItem;
}

// ── Test 7: destroy() removes the matchMedia listener ────────────────────────
{
  storage.store['kollektiv-theme'] = 'auto';
  const before = mediaListenerCount;
  const button = createThemeToggle();
  assert.equal(mediaListenerCount, before + 1, 'listener attached on create');
  button.destroy();
  assert.equal(mediaListenerCount, before, 'listener removed on destroy');
}

// ── Restore globals ───────────────────────────────────────────────────────────
console.warn = orig.consoleWarn;
globalThis.document = orig.document;
globalThis.window = orig.window;

console.log('theme-toggle.test.mjs OK');
