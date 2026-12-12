/**
 * options-autocomplete.test.mjs — tests for the REAL
 * src/ui/options/station-autocomplete.js (+ autocomplete-candidates.js)
 *
 * The previous version of this file asserted against local variable
 * assignments inside the test (tautological — it could never fail against the
 * real module). This version drives the real component through a minimal DOM
 * stub, a fake window.fetch, and captured timers.
 *
 * Covered: debounced search trigger, ET-Client-Name attribution, candidate
 * rendering, mousedown selection, blur auto-select, Escape/keyboard nav,
 * updateField reset, short-query guard, stale-result invalidation, and
 * destroy() timer cleanup.
 *
 * Hermetic: no network, no browser. Globals are restored at the end.
 */
import assert from 'node:assert/strict';

console.log('Running options-autocomplete.test.mjs');

// ── Save originals ────────────────────────────────────────────────────────────
const orig = {
  document: globalThis.document,
  window: globalThis.window,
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

function makeEl(tag) {
  const el = {
    tag,
    type: '',
    value: '',
    className: '',
    textContent: '',
    title: '',
    dataset: {},
    children: [],
    parentElement: null,
    _listeners: {},
    _attrs: {},
    classList: makeClassList(),
    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    },
    appendChild(node) {
      node.parentElement = this;
      this.children.push(node);
      return node;
    },
    removeChild(node) {
      this.children = this.children.filter((c) => c !== node);
      node.parentElement = null;
      return node;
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
    scrollIntoView() {},
    select() {
      this._selectCalls = (this._selectCalls || 0) + 1;
    },
    querySelectorAll() {
      return [];
    },
    querySelector() {
      return null;
    },
  };
  Object.defineProperty(el, 'innerHTML', {
    get() {
      return '';
    },
    set(v) {
      if (v === '') el.children.length = 0;
    },
  });
  return el;
}

globalThis.document = {
  createElement: makeEl,
};

// ── Timer stub: capture debounce/blur timers so tests control the clock ──────

let timers = [];
let timerId = 0;
globalThis.setTimeout = (fn, ms) => {
  timers.push({ id: ++timerId, fn, ms });
  return timerId;
};
globalThis.clearTimeout = (id) => {
  timers = timers.filter((t) => t.id !== id);
};
function flushTimers(maxMs = Infinity) {
  const due = timers.filter((t) => t.ms <= maxMs);
  timers = timers.filter((t) => t.ms > maxMs);
  for (const t of due) t.fn();
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

// ── Fake window.fetch recording every geocoder call ──────────────────────────

const fetchCalls = [];
const VENUE = {
  properties: {
    id: 'NSR:StopPlace:1',
    name: 'Bergkrystallen',
    label: 'Bergkrystallen, Oslo',
    layer: 'venue',
  },
  geometry: { coordinates: [10.75, 59.91] },
};
globalThis.window = {
  fetch: async (url, opts) => {
    fetchCalls.push({ url, opts });
    return {
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({ features: [VENUE] }),
    };
  },
};

// ── Import the real module under test ────────────────────────────────────────

const { createStationAutocomplete } = await import('../src/ui/options/station-autocomplete.js');
const { DEFAULTS } = await import('../src/config.js');

const t = (k) => k;

function makeAc(defaults = { STATION_NAME: '', STOP_ID: '' }) {
  const selections = [];
  const ac = createStationAutocomplete(defaults, {
    onSelect: () => selections.push(true),
    t,
  });
  return { ac, selections, inp: ac.inpStation };
}

function type(inp, text) {
  inp.value = text;
  inp.dispatch('input');
}

// ── Test 1: typing 3+ chars triggers a debounced search that renders ─────────
{
  const { ac, inp } = makeAc();
  type(inp, 'Berg');
  assert.equal(fetchCalls.length, 0, 'search is debounced, not synchronous');

  flushTimers(); // 250 ms debounce
  await settle();
  await settle();

  assert.equal(fetchCalls.length, 1, 'exactly one geocoder request after the debounce');
  assert.ok(fetchCalls[0].url.includes('text=Berg'), 'search text is passed to the API');
  assert.equal(
    fetchCalls[0].opts.headers['ET-Client-Name'],
    DEFAULTS.CLIENT_NAME,
    'search must be attributed to the app client name (regression 4.11)'
  );
  assert.ok(fetchCalls[0].opts.signal, 'an AbortSignal is passed for cancellation');
  assert.ok(ac.isOpen(), 'candidate list is open after results arrive');

  const list = ac.acWrap.children.find((c) => c.className === 'station-autocomplete-list');
  assert.ok(list, 'list element mounted inside the autocomplete wrapper');
  assert.equal(list.children.length, 1, 'one button per venue result');
  const btn = list.children[0];
  assert.equal(btn.children[0].textContent, 'Bergkrystallen', 'bare name rendered');
  assert.equal(btn.children[1].textContent, ', Oslo', 'locality suffix dimmed in its own span');
  assert.equal(btn.getAttribute('data-id'), 'NSR:StopPlace:1');
}

// ── Test 2: mousedown on a candidate selects it ──────────────────────────────
{
  const { ac, selections, inp } = makeAc();
  type(inp, 'Berg');
  flushTimers();
  await settle();
  await settle();

  const list = ac.acWrap.children.find((c) => c.className === 'station-autocomplete-list');
  list.children[0].dispatch('mousedown', { preventDefault() {} });

  assert.equal(inp.value, 'Bergkrystallen', 'input takes the candidate name');
  assert.equal(inp.dataset.stopId, 'NSR:StopPlace:1', 'stopId stored on the input');
  assert.equal(inp.dataset.lat, '59.91', 'latitude stored on the input');
  assert.equal(inp.dataset.lon, '10.75', 'longitude stored on the input');
  assert.equal(selections.length, 1, 'onSelect fired');
  assert.ok(!ac.isOpen(), 'list closed after selection');
  assert.ok(ac.wasStationSelected(), 'explicit selection flagged');
}

// ── Test 3: blur auto-selects the first candidate ────────────────────────────
{
  const { ac, selections, inp } = makeAc();
  type(inp, 'Berg');
  flushTimers();
  await settle();
  await settle();

  inp.dispatch('blur');
  flushTimers(); // 150 ms blur window
  await settle();

  assert.equal(inp.value, 'Bergkrystallen', 'blur auto-selects the first candidate');
  assert.equal(inp.dataset.stopId, 'NSR:StopPlace:1');
  assert.equal(selections.length, 1, 'onSelect fired once');
  assert.ok(!ac.isOpen(), 'list closed');
}

// ── Test 4: Escape closes the list without selecting ─────────────────────────
{
  const { ac, selections, inp } = makeAc();
  type(inp, 'Berg');
  flushTimers();
  await settle();
  await settle();
  assert.ok(ac.isOpen());

  inp.dispatch('keydown', { key: 'Escape', preventDefault() {} });
  assert.ok(!ac.isOpen(), 'Escape closes the candidate list');
  assert.equal(selections.length, 0, 'nothing selected');
  assert.ok(!inp.dataset.stopId, 'no stopId stored');
}

// ── Test 5: ArrowDown highlights, Enter selects ──────────────────────────────
{
  const { ac, selections, inp } = makeAc();
  type(inp, 'Berg');
  flushTimers();
  await settle();
  await settle();

  const list = ac.acWrap.children.find((c) => c.className === 'station-autocomplete-list');
  inp.dispatch('keydown', { key: 'ArrowDown', preventDefault() {} });
  assert.ok(list.children[0].classList.contains('highlighted'), 'first candidate highlighted');

  inp.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(inp.value, 'Bergkrystallen');
  assert.equal(selections.length, 1, 'Enter selects the highlighted candidate');
}

// ── Test 6: updateField resets state for panel re-open ───────────────────────
{
  const { ac, inp } = makeAc();
  type(inp, 'Berg');
  flushTimers();
  await settle();
  await settle();
  assert.ok(ac.wasStationSelected() === false);

  ac.updateField('Fornebu', 'NSR:StopPlace:999');
  assert.equal(inp.value, 'Fornebu');
  assert.equal(inp.dataset.stopId, 'NSR:StopPlace:999');
  assert.ok(!ac.isOpen(), 'list cleared on updateField');

  // lastQuery was reset: the same text typed again must search again
  const before = fetchCalls.length;
  type(inp, 'Forne');
  flushTimers();
  await settle();
  await settle();
  assert.equal(fetchCalls.length, before + 1, 'search fires again after updateField reset');
}

// ── Test 7: short queries never hit the network ──────────────────────────────
{
  const { ac, inp } = makeAc();
  const before = fetchCalls.length;
  type(inp, 'Be');
  flushTimers();
  await settle();
  assert.equal(fetchCalls.length, before, 'queries under 3 chars are not searched');
  assert.ok(!ac.isOpen());
}

// ── Test 8: stale candidates are invalidated when the user keeps typing ──────
{
  const { ac, selections, inp } = makeAc();
  type(inp, 'Berg');
  flushTimers();
  await settle();
  await settle();
  assert.ok(ac.isOpen(), 'first search rendered candidates');

  // User keeps typing before the list is used — stale entries must not be
  // auto-selected on blur. Flush only the 150 ms blur window; the 250 ms
  // search stays pending so it cannot re-open the list mid-assertion.
  type(inp, 'Bergk');
  inp.dispatch('blur');
  flushTimers(200);
  await settle();
  assert.equal(selections.length, 0, 'stale candidate was not auto-selected');
  assert.ok(!ac.isOpen(), 'list closed after blur without selection');
  assert.ok(!inp.dataset.stopId, 'no stale stopId stored');

  // Drain the pending search so later tests start from a clean timer state.
  flushTimers();
  await settle();
  await settle();
}

// ── Test 9: destroy() cancels pending timers ─────────────────────────────────
{
  const before = fetchCalls.length;
  const { ac, inp } = makeAc();
  type(inp, 'Berg');
  assert.equal(timers.length, 1, 'debounce timer pending');
  ac.destroy();
  flushTimers();
  await settle();
  assert.equal(fetchCalls.length, before, 'destroyed component never searches');
}

// ── Restore globals ───────────────────────────────────────────────────────────
globalThis.document = orig.document;
globalThis.window = orig.window;
globalThis.setTimeout = orig.setTimeout;
globalThis.clearTimeout = orig.clearTimeout;

console.log('options-autocomplete.test.mjs OK');
