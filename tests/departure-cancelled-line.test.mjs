/**
 * @file Regression tests for the cancelled-departure strike placement.
 *
 * The strike must cover only the content before the platform cell: it ends
 * at the mode emoji, leaving the whitespace gap and the platform glyphs
 * unstruck (they stay dimmed via the cancelled wrapper's opacity). The
 * boundaries come from {strike-open}/{strike-close} markers inside
 * DEPARTURE_LINE_TEMPLATE. These tests drive createDepartureNode() through
 * a DOM stub rich enough to run the real placeholder-substitution and
 * strike-range paths (ui.tick.test.mjs's minimal stub short-circuits them
 * into the catch fallback, so it cannot cover this behaviour).
 */

import assert from 'assert/strict';

console.log('Running departure-cancelled-line.test.mjs');

// ── Rich DOM stub ─────────────────────────────────────────────────────────────

function makeText(value) {
  return { nodeType: 3, nodeValue: value, parentNode: null };
}

function makeEl(tag) {
  return {
    tag,
    nodeType: 1,
    childNodes: [],
    parentNode: null,
    className: '',
    dataset: {},
    style: {},
    _attrs: {},
    get firstChild() {
      return this.childNodes[0] || null;
    },
    // Real DOM appendChild MOVES the node: detach from a previous parent
    // first, or move-loops in departure.js never terminate.
    appendChild(c) {
      if (c.parentNode) c.parentNode.removeChild(c);
      c.parentNode = this;
      this.childNodes.push(c);
      return c;
    },
    insertBefore(c, ref) {
      if (c.parentNode) c.parentNode.removeChild(c);
      c.parentNode = this;
      const i = ref ? this.childNodes.indexOf(ref) : -1;
      if (i === -1) this.childNodes.push(c);
      else this.childNodes.splice(i, 0, c);
      return c;
    },
    removeChild(c) {
      const i = this.childNodes.indexOf(c);
      if (i !== -1) this.childNodes.splice(i, 1);
      c.parentNode = null;
      return c;
    },
    append(...cs) {
      for (const c of cs) this.appendChild(c);
    },
    setAttribute(k, v) {
      this._attrs[k] = v;
    },
    getAttribute(k) {
      return this._attrs[k] ?? null;
    },
    set textContent(v) {
      this.childNodes = [];
      this.appendChild(makeText(String(v)));
    },
    get textContent() {
      return this.childNodes.map((c) => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join('');
    },
    addEventListener() {},
  };
}

function makeTreeWalker(root) {
  const texts = [];
  (function walk(n) {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) texts.push(c);
      else walk(c);
    }
  })(root);
  let i = 0;
  return { nextNode: () => (i < texts.length ? texts[i++] : null) };
}

const orig = { document: global.document, NodeFilter: global.NodeFilter };
global.document = {
  createElement: makeEl,
  createTextNode: makeText,
  createTreeWalker: makeTreeWalker,
};
global.NodeFilter = { SHOW_TEXT: 4 };

const { createDepartureNode } = await import('../src/ui/departure.js');
const { t } = await import('../src/i18n.js');

const LINE_CLASS = 'departure-cancelled-line';
const RAIL_EMOJI = '🚅';

const baseItem = {
  destination: 'Eidsvoll',
  publicCode: 'R12',
  expectedDepartureISO: '2026-12-13T04:00:00Z',
  aimedDepartureISO: '2026-12-13T04:00:00Z',
  realtime: true,
  situations: [],
  mode: 'rail',
};

const find = (el, cls) => el.childNodes.find((c) => c.className === cls);

// ── Test 1: cancelled row with a platform cell ────────────────────────────────

{
  const node = createDepartureNode({
    ...baseItem,
    cancellation: true,
    quay: { id: 'NSR:Quay:551', publicCode: '10', stopPlaceName: 'Oslo S' },
  });
  const wrapper = node.dest.childNodes[0];
  assert.equal(wrapper.className, 'departure-cancelled', 'row wrapped in cancelled span');

  const line = find(wrapper, LINE_CLASS);
  assert.ok(line, 'cancelled row contains a strike-line span');

  const stack = find(wrapper, 'platform-stacked');
  assert.ok(stack, 'platform cell exists');
  assert.ok(!line.childNodes.includes(stack), 'platform stack must NOT sit inside the line span');

  // The whitespace between emoji and platform is excluded from the line span.
  const space = wrapper.childNodes.find((c) => c.nodeType === 3 && c.nodeValue === ' ');
  assert.ok(space, 'gap whitespace node exists outside the line span');
  assert.ok(!line.childNodes.includes(space), 'gap whitespace must NOT sit inside the line span');

  // The line ends exactly at the mode emoji: no trailing whitespace.
  const lineText = line.textContent;
  assert.ok(
    lineText.includes('Eidsvoll') && lineText.includes('R12'),
    'line covers dest + line no'
  );
  assert.ok(
    lineText.endsWith(RAIL_EMOJI),
    `line must end at the mode emoji, got ${JSON.stringify(lineText)}`
  );
  assert.ok(!/\s$/.test(lineText), 'line must not extend into trailing whitespace');

  // Accessible label keeps the cancelled prefix.
  const aria = node.dest.getAttribute('aria-label');
  assert.ok(aria.startsWith(t('cancelledLabel')), 'aria label announces cancellation');
  assert.ok(!node.dest.textContent.includes('{strike'), 'strike markers never render');
}

// ── Test 2: cancelled row without a platform cell ─────────────────────────────

{
  const node = createDepartureNode({ ...baseItem, cancellation: true, quay: null });
  const wrapper = node.dest.childNodes[0];
  assert.equal(wrapper.className, 'departure-cancelled', 'row wrapped in cancelled span');
  const line = find(wrapper, LINE_CLASS);
  assert.ok(line, 'strike-line span still exists without a platform cell');
  assert.ok(
    line.textContent.trim().endsWith(RAIL_EMOJI),
    'line covers the whole destination content'
  );
  assert.ok(!find(wrapper, 'platform-stacked'), 'no platform cell rendered');
}

// ── Test 3: non-cancelled row keeps the platform as a direct child ────────────

{
  const node = createDepartureNode({
    ...baseItem,
    cancellation: false,
    quay: { id: 'NSR:Quay:551', publicCode: '10', stopPlaceName: 'Oslo S' },
  });
  const walk = (el, out) => {
    for (const c of el.childNodes) {
      out.push(c);
      if (c.nodeType === 1) walk(c, out);
    }
    return out;
  };
  const all = walk(node.dest, []);
  assert.ok(!all.some((c) => c.className === 'departure-cancelled'), 'no cancelled wrapper');
  assert.ok(!all.some((c) => c.className === LINE_CLASS), 'no strike-line span');
  assert.ok(find(node.dest, 'platform-stacked'), 'platform cell is a direct child of dest');
  assert.ok(!node.dest.textContent.includes('{strike'), 'strike markers never render');
}

// ── Restore globals ───────────────────────────────────────────────────────────

global.document = orig.document;
global.NodeFilter = orig.NodeFilter;

console.log('departure-cancelled-line.test.mjs OK');
