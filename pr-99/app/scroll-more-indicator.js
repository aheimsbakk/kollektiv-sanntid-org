/**
 * scroll-more-indicator.js — Visual indicator for pull-to-load-more
 *
 * Owns the indicator DOM (▼ arrow + label), the max-reached hint timer, and
 * the loading/triggered visual states. Split out of scroll-more.js so the
 * gesture logic and the indicator rendering each live in one focused file
 * (RULES §9, §16).
 */

import { SCROLL_MORE } from '../config.js';
import { t } from '../i18n.js';

/**
 * Create the indicator and mount it inside the board, directly after the
 * departure list.
 *
 * @param {Object} opts
 * @param {HTMLElement} opts.boardEl - The .board element that hosts the indicator
 * @param {HTMLElement} opts.listEl  - The .departures element the indicator follows
 * @returns {{
 *   el: HTMLElement,
 *   update: (atMax: boolean) => void,
 *   setLoading: (loading: boolean) => void,
 *   setTriggered: (triggered: boolean) => void,
 *   showMaxHint: () => void,
 *   destroy: () => void,
 * }}
 */
export function createScrollIndicator({ boardEl, listEl }) {
  const indicator = document.createElement('div');
  indicator.className = 'scroll-more-indicator';
  indicator.setAttribute('aria-hidden', 'true');

  const arrow = document.createElement('span');
  const label = document.createElement('span');
  indicator.append(arrow, label);

  if (listEl.nextSibling) {
    boardEl.insertBefore(indicator, listEl.nextSibling);
  } else {
    boardEl.appendChild(indicator);
  }

  /** Timer for the max-reached hint auto-dismiss */
  let maxHintTimer = null;

  /**
   * Sync arrow symbol, classes, and label to the current count state.
   * Cancels any pending max-reached hint — the label is being rewritten, so
   * a late hint callback must not overwrite the fresh state.
   * @param {boolean} atMax - true when the maximum scroll step is reached
   */
  function update(atMax) {
    if (maxHintTimer) {
      clearTimeout(maxHintTimer);
      maxHintTimer = null;
    }
    if (atMax) {
      arrow.textContent = SCROLL_MORE.SYMBOL_MAX;
      arrow.classList.remove('scroll-more-arrow');
      arrow.classList.add('scroll-more-dot');
      label.textContent = '';
      indicator.classList.add('scroll-more-maxed');
      indicator.classList.remove('scroll-more-loading');
    } else {
      arrow.textContent = SCROLL_MORE.SYMBOL_ARROW;
      arrow.classList.remove('scroll-more-dot');
      arrow.classList.add('scroll-more-arrow');
      label.textContent = t('scrollForMore');
      indicator.classList.remove('scroll-more-maxed');
    }
  }

  /** Toggle the in-flight loading state */
  function setLoading(loading) {
    indicator.classList.toggle('scroll-more-loading', loading);
  }

  /** Toggle the gesture-threshold-reached state */
  function setTriggered(triggered) {
    indicator.classList.toggle('scroll-more-indicator--triggered', triggered);
  }

  /** Show temporary "for more change in ⚙️" message */
  function showMaxHint() {
    label.textContent = t('scrollMaxReached');
    if (maxHintTimer) clearTimeout(maxHintTimer);
    maxHintTimer = setTimeout(() => {
      label.textContent = '';
      maxHintTimer = null;
    }, SCROLL_MORE.MAX_HINT_DURATION);
  }

  /** Remove the element and cancel pending timers */
  function destroy() {
    if (maxHintTimer) {
      clearTimeout(maxHintTimer);
      maxHintTimer = null;
    }
    indicator.remove();
  }

  return { el: indicator, update, setLoading, setTriggered, showMaxHint, destroy };
}
