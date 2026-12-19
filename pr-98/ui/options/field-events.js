/**
 * field-events.js — Input behavior for the options panel fields
 *
 * Split from options/index.js: the orchestrator assembles the panel and
 * tracks changes, this module owns how the station, numeric, and text-size
 * fields react to keyboard, blur, focus, and change events. All element and
 * callback references arrive through the context object so the wiring stays
 * independent of the panel assembly.
 */

import { SETTINGS_LIMITS } from '../../config.js';
import { t } from '../../i18n.js';

/**
 * Clamp a numeric input's text to the shared limits.
 * Empty or non-numeric text falls back to the given default.
 */
function clampField(inp, min, max, fallback) {
  const val = inp.value.trim();
  if (val === '') {
    inp.value = fallback;
    return;
  }
  const n = Number(val);
  if (!Number.isFinite(n)) {
    inp.value = fallback;
    return;
  }
  inp.value = Math.min(max, Math.max(min, Math.floor(n)));
}

/**
 * Wire keyboard, blur, focus, and change handlers for the options fields.
 *
 * @param {object} fields
 * @param {HTMLElement} fields.inpStation - station search input (Enter advances focus)
 * @param {HTMLInputElement} fields.inpNum - departures-count input
 * @param {HTMLInputElement} fields.inpInt - fetch-interval input
 * @param {HTMLSelectElement} fields.selSize - text-size select
 * @param {HTMLElement} fields.btnClose - panel close button (Enter from the select focuses it)
 * @param {object} fields.stationAC - station autocomplete; isOpen() gates the Enter handler
 * @param {object} fields.defaults - current DEFAULTS object; supplies clamp fallbacks
 * @param {Function} fields.applyChanges - validate + apply handler from the orchestrator
 * @param {Function} fields.showToast - toast display from the panel lifecycle
 */
export function wireFieldEvents(fields) {
  const {
    inpStation,
    inpNum,
    inpInt,
    selSize,
    btnClose,
    stationAC,
    defaults,
    applyChanges,
    showToast,
  } = fields;

  // Keyboard: Enter advances focus through fields
  inpStation.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !stationAC.isOpen()) {
      e.preventDefault();
      inpNum.focus();
    }
  });

  inpNum.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      clampField(
        inpNum,
        SETTINGS_LIMITS.NUM_DEPARTURES_MIN,
        SETTINGS_LIMITS.NUM_DEPARTURES_MAX,
        defaults.NUM_DEPARTURES || 2
      );
      applyChanges();
      inpInt.focus();
    }
  });

  inpInt.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      clampField(
        inpInt,
        SETTINGS_LIMITS.FETCH_INTERVAL_MIN,
        SETTINGS_LIMITS.FETCH_INTERVAL_MAX,
        defaults.FETCH_INTERVAL || 60
      );
      applyChanges();
      selSize.focus();
    }
  });

  selSize.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      btnClose.focus();
    }
  });

  // Blur: validate then apply — covers mobile Chrome where the numeric keyboard
  // "Done" button fires blur but not keydown Enter.
  inpNum.addEventListener('blur', () => {
    clampField(
      inpNum,
      SETTINGS_LIMITS.NUM_DEPARTURES_MIN,
      SETTINGS_LIMITS.NUM_DEPARTURES_MAX,
      defaults.NUM_DEPARTURES || 2
    );
    applyChanges();
  });

  inpInt.addEventListener('blur', () => {
    clampField(
      inpInt,
      SETTINGS_LIMITS.FETCH_INTERVAL_MIN,
      SETTINGS_LIMITS.FETCH_INTERVAL_MAX,
      defaults.FETCH_INTERVAL || 60
    );
    applyChanges();
  });

  // Focus: select-all for quick editing
  inpNum.addEventListener('focus', () => inpNum.select());
  inpInt.addEventListener('focus', () => inpInt.select());

  // Text size: apply immediately
  selSize.addEventListener('change', () => {
    applyChanges();
    showToast(t('textSizeUpdated'));
  });
}
