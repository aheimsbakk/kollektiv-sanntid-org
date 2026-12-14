/**
 * toggle-all.test.mjs — tests for the REAL src/ui/options/transport-modes.js
 *
 * Drives createModesSection() through a minimal DOM stub and asserts the
 * tri-state toggle-all behaviour, the debounced individual-checkbox apply,
 * checkAll(), and destroy() timer cleanup. The previous version of this file
 * tested a re-implementation of the logic, which could not catch regressions
 * in the real module.
 *
 * Hermetic: no browser, no network. Globals are restored at the end.
 */
import assert from 'node:assert/strict';

console.log('Running toggle-all.test.mjs');

// ── Save originals ────────────────────────────────────────────────────────────
const orig = {
  document: globalThis.document,
  setTimeout: globalThis.setTimeout,
  clearTimeout: globalThis.clearTimeout,
};

// ── Minimal DOM stub ──────────────────────────────────────────────────────────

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

// Selector support for the two forms transport-modes.js uses
function matchesSel(el, sel) {
  if (sel === 'input[type=checkbox]') return el.tag === 'input' && el.type === 'checkbox';
  if (sel === 'input[type=checkbox]:checked')
    return el.tag === 'input' && el.type === 'checkbox' && el.checked === true;
  if (sel.startsWith('.')) return (el.className || '').split(/\s+/).includes(sel.slice(1));
  throw new Error('toggle-all.test: unsupported selector ' + sel);
}

function makeEl(tag) {
  return {
    tag,
    type: '',
    value: '',
    checked: false,
    indeterminate: false,
    className: '',
    textContent: '',
    title: '',
    children: [],
    _listeners: {},
    classList: makeClassList(),
    append(...nodes) {
      this.children.push(...nodes);
    },
    appendChild(node) {
      this.children.push(node);
      return node;
    },
    addEventListener(type, fn) {
      (this._listeners[type] ||= []).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of this._listeners[type] || []) fn(event);
    },
    setAttribute(k, v) {
      this._attrs ||= {};
      this._attrs[k] = v;
    },
    getAttribute(k) {
      return this._attrs?.[k] ?? null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (el) => {
        for (const child of el.children || []) {
          if (matchesSel(child, sel)) out.push(child);
          walk(child);
        }
      };
      walk(this);
      return out;
    },
  };
}

globalThis.document = {
  createElement: makeEl,
};

// ── Timer stub: capture debounce timers so tests control the clock ───────────

let timers = [];
let timerId = 0;
let clearedTimerIds = [];
globalThis.setTimeout = (fn, ms) => {
  timers.push({ id: ++timerId, fn, ms });
  return timerId;
};
globalThis.clearTimeout = (id) => {
  clearedTimerIds.push(id);
  timers = timers.filter((t) => t.id !== id);
};
function flushTimers() {
  const pending = timers.slice();
  timers = [];
  for (const t of pending) t.fn();
}

// ── Import the real module under test ────────────────────────────────────────

const { createModesSection } = await import('../src/ui/options/transport-modes.js');
const { MODE_GRID } = await import('../src/config.js');

const t = (k) => k;
const ALL_MODES = MODE_GRID.flat();

function setup(defaultModes) {
  let applyCount = 0;
  const toasts = [];
  const modes = createModesSection(
    { TRANSPORT_MODES: defaultModes },
    {
      onApply: () => applyCount++,
      showToast: (msg) => toasts.push(msg),
      t,
    }
  );
  return { modes, applyCount: () => applyCount, toasts };
}

// Helper: collect every checkbox inside modesWrap (table > tbody > tr > td > label > input)
function allCheckboxes(modesWrap) {
  const out = [];
  const walk = (el) => {
    for (const child of el.children || []) {
      if (child.tag === 'input' && child.type === 'checkbox') out.push(child);
      walk(child);
    }
  };
  walk(modesWrap);
  return out;
}

// ── Test 1: initial checked state comes from defaults ────────────────────────
{
  const { modes } = setup(['bus', 'tram']);
  const cbs = allCheckboxes(modes.modesWrap);
  assert.equal(cbs.length, ALL_MODES.length, 'one checkbox per transport mode');
  assert.deepEqual(
    modes.getChecked().sort(),
    ['bus', 'tram'],
    'getChecked reflects the initial defaults'
  );
  const busCb = cbs.find((c) => c.value === 'bus');
  const metroCb = cbs.find((c) => c.value === 'metro');
  assert.equal(busCb.checked, true);
  assert.equal(metroCb.checked, false);
}

// ── Test 2: toggle-all tri-state ─────────────────────────────────────────────
{
  const { modes } = setup(['bus', 'tram']);
  modes.updateToggleAllState();
  assert.equal(modes.toggleAllCb.checked, false, 'partial selection: toggle-all unchecked');
  assert.equal(modes.toggleAllCb.indeterminate, true, 'partial selection: indeterminate');

  modes.setChecked(ALL_MODES.slice());
  modes.updateToggleAllState();
  assert.equal(modes.toggleAllCb.checked, true, 'all selected: toggle-all checked');
  assert.equal(modes.toggleAllCb.indeterminate, false);

  modes.setChecked([]);
  modes.updateToggleAllState();
  assert.equal(modes.toggleAllCb.checked, false, 'none selected: unchecked');
  assert.equal(modes.toggleAllCb.indeterminate, false, 'none selected: not indeterminate');
}

// ── Test 3: toggle-all change checks/unchecks everything and applies ─────────
{
  const { modes, applyCount, toasts } = setup(['bus']);
  modes.toggleAllCb.checked = true;
  modes.toggleAllCb.dispatch('change');
  const cbs = allCheckboxes(modes.modesWrap);
  assert.ok(
    cbs.every((c) => c.checked),
    'toggle-all on: every checkbox checked'
  );
  assert.equal(applyCount(), 1, 'toggle-all applies immediately');
  assert.deepEqual(toasts, ['filtersUpdated'], 'toggle-all shows the filters toast');
  assert.equal(modes.toggleAllCb.indeterminate, false);

  modes.toggleAllCb.checked = false;
  modes.toggleAllCb.dispatch('change');
  assert.ok(
    cbs.every((c) => !c.checked),
    'toggle-all off: every checkbox unchecked'
  );
  assert.equal(applyCount(), 2);
}

// ── Test 4: individual checkbox change is debounced (500 ms) ─────────────────
{
  const { modes, applyCount, toasts } = setup(['bus']);
  const metroCb = allCheckboxes(modes.modesWrap).find((c) => c.value === 'metro');
  metroCb.checked = true;
  modes.modesWrap.dispatch('change', { target: metroCb });
  assert.equal(applyCount(), 0, 'individual change must NOT apply synchronously');

  // A second change within the window must collapse into one apply
  const railCb = allCheckboxes(modes.modesWrap).find((c) => c.value === 'rail');
  railCb.checked = true;
  modes.modesWrap.dispatch('change', { target: railCb });
  assert.equal(timers.length, 1, 'debounce timer collapses rapid changes');

  flushTimers();
  assert.equal(applyCount(), 1, 'one debounced apply after the window elapses');
  assert.deepEqual(toasts, ['filtersUpdated']);
  assert.deepEqual(modes.getChecked().sort(), ['bus', 'metro', 'rail']);
}

// ── Test 5: checkAll() ───────────────────────────────────────────────────────
{
  const { modes } = setup([]);
  modes.checkAll();
  const cbs = allCheckboxes(modes.modesWrap);
  assert.ok(
    cbs.every((c) => c.checked),
    'checkAll checks every box'
  );
  assert.equal(modes.toggleAllCb.checked, true);
  assert.equal(modes.toggleAllCb.indeterminate, false);
}

// ── Test 6: destroy() cancels a pending debounce ─────────────────────────────
{
  const { modes, applyCount } = setup(['bus']);
  const metroCb = allCheckboxes(modes.modesWrap).find((c) => c.value === 'metro');
  metroCb.checked = true;
  modes.modesWrap.dispatch('change', { target: metroCb });
  assert.equal(timers.length, 1);

  modes.destroy();
  assert.equal(clearedTimerIds.length >= 1, true, 'destroy clears the debounce timer');
  flushTimers();
  assert.equal(applyCount(), 0, 'no apply after destroy');
}

// ── Restore globals ───────────────────────────────────────────────────────────
globalThis.document = orig.document;
globalThis.setTimeout = orig.setTimeout;
globalThis.clearTimeout = orig.clearTimeout;

console.log('toggle-all.test.mjs OK');
