// autocomplete-candidates.js — floating candidate list DOM for station autocomplete
//
// Owns the candidate list element, its buttons, and the keyboard highlight
// state. Split out of station-autocomplete.js (RULES §16). Search debouncing,
// input wiring, and selection side effects stay in that module.

/** Stable DOM id of the floating candidate list (input's aria-controls target). */
export const CANDIDATE_LIST_ID = 'station-autocomplete-list';

/** Build the DOM id of the candidate button at the given index. */
export function candidateId(idx) {
  return 'station-candidate-' + idx;
}

/**
 * Create the candidate list controller.
 *
 * @param {Object} opts
 * @param {HTMLElement} opts.acWrap   - Container the list is mounted into
 * @param {Function}    opts.onSelect - Called with the candidate index on mousedown
 * @param {Function}    [opts.onHighlightChange] - Called with the highlighted
 *   index (-1 when none) so the input can keep aria-activedescendant in sync
 * @returns {{
 *   render: (candidates: Array<Object>) => boolean,
 *   clear: () => void,
 *   invalidate: () => void,
 *   isOpen: () => boolean,
 *   count: () => number,
 *   getHighlighted: () => number,
 *   moveHighlight: (delta: number) => void,
 *   getCandidates: () => Array<Object>,
 *   destroy: () => void,
 * }}
 */
export function createCandidateList({ acWrap, onSelect, onHighlightChange }) {
  let listEl = null;
  let candidates = [];
  let highlighted = -1;

  /** Tell the input which option is highlighted (-1 = none). */
  function notifyHighlight(index) {
    if (typeof onHighlightChange === 'function') onHighlightChange(index);
  }

  function buildButton(c, idx) {
    const btn = document.createElement('button');
    btn.type = 'button';
    // Stable id so aria-activedescendant can reference the highlighted option
    btn.id = candidateId(idx);
    // Render bare name at full opacity; locality suffix (e.g. ", Oslo") dimmed
    const name = c.name || c.title || '';
    const suffix =
      c.name && c.title && c.title.startsWith(c.name) ? c.title.slice(c.name.length) : '';
    const nameSpan = document.createElement('span');
    nameSpan.textContent = name;
    btn.appendChild(nameSpan);
    if (suffix) {
      const localitySpan = document.createElement('span');
      localitySpan.className = 'autocomplete-locality';
      localitySpan.textContent = suffix;
      btn.appendChild(localitySpan);
    }
    btn.setAttribute('role', 'option');
    btn.setAttribute('data-id', String(c.id || ''));
    btn.dataset.index = String(idx);
    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      onSelect(idx);
    });
    btn.addEventListener('mouseover', () => setHighlight(idx));
    return btn;
  }

  function setHighlight(index) {
    if (!listEl) return;
    highlighted = index;
    Array.from(listEl.children).forEach((ch) => ch.classList.remove('highlighted'));
    const btn = listEl.children[index];
    if (btn) {
      btn.classList.add('highlighted');
      btn.scrollIntoView({ block: 'nearest' });
    }
    notifyHighlight(index);
  }

  /**
   * Replace the list content with new candidates and mount it.
   * Empty input tears the list down (same as the previous clearAutocomplete
   * behaviour for zero results).
   * @param {Array<Object>} cands
   * @returns {boolean} true when a non-empty list is open
   */
  function render(cands) {
    candidates = Array.isArray(cands) ? cands.slice() : [];
    if (candidates.length === 0) {
      clear();
      return false;
    }

    if (!listEl) {
      listEl = document.createElement('div');
      listEl.className = 'station-autocomplete-list';
      listEl.id = CANDIDATE_LIST_ID;
      listEl.setAttribute('role', 'listbox');
      acWrap.appendChild(listEl);
    }
    listEl.innerHTML = '';
    candidates.forEach((c, idx) => listEl.appendChild(buildButton(c, idx)));
    highlighted = -1;
    listEl.classList.add('open');
    notifyHighlight(-1);
    return true;
  }

  /** Unmount the list and drop all state */
  function clear() {
    try {
      if (listEl && listEl.parentElement) listEl.parentElement.removeChild(listEl);
    } catch (e) {
      // The list is being discarded anyway; a detach failure leaves an
      // orphaned node but must not break the clear.
      console.warn('[autocomplete] failed to detach candidate list', e);
    }
    listEl = null;
    candidates = [];
    highlighted = -1;
    notifyHighlight(-1);
  }

  /**
   * Drop stale candidates without unmounting the visible list. Used when the
   * user keeps typing: blur auto-select must not fire on stale entries, but
   * the old list stays on screen until fresh results replace it (unchanged
   * behaviour from the pre-split implementation).
   */
  function invalidate() {
    candidates = [];
  }

  function isOpen() {
    return !!(listEl && listEl.classList.contains('open'));
  }

  function count() {
    return candidates.length;
  }

  function getHighlighted() {
    return highlighted;
  }

  /** Move the keyboard highlight by delta, clamped to the list bounds */
  function moveHighlight(delta) {
    if (!listEl || candidates.length === 0) return;
    const next = Math.max(0, Math.min(candidates.length - 1, highlighted + delta));
    setHighlight(next);
  }

  /** Snapshot of the current candidates (selection reads name/id/coords) */
  function getCandidates() {
    return candidates.slice();
  }

  /** Hard teardown: same as clear() */
  function destroy() {
    clear();
  }

  return {
    render,
    clear,
    invalidate,
    isOpen,
    count,
    getHighlighted,
    moveHighlight,
    getCandidates,
    destroy,
  };
}
