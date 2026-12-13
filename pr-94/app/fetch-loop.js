/**
 * fetch-loop.js — Live data fetch loop and per-second countdown ticker
 *
 * Responsibilities:
 *   - Resolve stop ID (from DEFAULTS or via geocoder lookup)
 *   - Fetch departures and re-render the list
 *   - Drive a single unified 1-second interval that:
 *       • ticks all departure countdown chips
 *       • decrements the "update in" status chip counter
 *       • triggers doRefresh() exactly when the counter reaches 0
 *
 * Design: one interval, one counter.
 *   ticksUntilRefresh counts DOWN from FETCH_INTERVAL to 1.
 *   On every tick it is decremented first, then checked.
 *   When it reaches 0 a fetch is triggered and the counter resets.
 *   This guarantees the departure countdowns and the "update in" chip
 *   are always in sync — they share the same clock tick.
 */

import { DEFAULTS } from '../config.js';
import { fetchDepartures, lookupStopId } from '../entur/index.js';
import { formatCountdown } from '../time.js';
import { t, getLanguage } from '../i18n.js';
import { renderDepartures } from './render.js';

/** Ticks remaining until the next automatic refresh (counts down to 0) */
let ticksUntilRefresh = DEFAULTS.FETCH_INTERVAL;

/** setInterval handle for the unified 1-second loop */
let loopTimerId = null;

/** Stored visibilitychange handler so it can be removed before re-adding */
let _visibilityHandler = null;

/** Guard: prevents a second concurrent fetch if the previous one is still running */
let fetchInFlight = false;

/**
 * True when the most recent fetch attempt failed. Drives the status chip:
 * it shows the error message until the next successful refresh (BLUEPRINT
 * error boundary: stale data is kept, but the user must be able to tell).
 */
let lastRefreshFailed = false;

/** Wall-clock timestamp (ms) of the last completed fetch attempt */
let lastFetchAt = Date.now();

/** The most recently fetched departure data (kept for re-render on settings change) */
export let data = [];

/**
 * Optional override for numDepartures used by scroll-more.
 * When set (non-null), doRefresh uses this instead of DEFAULTS.NUM_DEPARTURES.
 * The scroll-more module manages this value; it resets to null on station change.
 * @type {number|null}
 */
let numDeparturesOverride = null;

/**
 * Set the temporary departure count override.
 * @param {number|null} count - Override value or null to clear
 */
export function setNumDeparturesOverride(count) {
  numDeparturesOverride = typeof count === 'number' && count > 0 ? count : null;
}

/**
 * Get the current effective departure count.
 * @returns {number}
 */
export function getEffectiveNumDepartures() {
  return numDeparturesOverride ?? DEFAULTS.NUM_DEPARTURES;
}

/**
 * Fetch live departures and re-render the list.
 * On failure the error is logged, previous data is left in place, and the
 * status chip shows an error until the next successful refresh.
 * Resets ticksUntilRefresh to the current FETCH_INTERVAL when complete.
 *
 * @param {HTMLElement} listEl - The departure list container
 * @returns {Promise<boolean>} true when fresh data was rendered; false when a
 *   refresh is already in flight or the fetch failed. Callers that advance
 *   state based on fetched data (e.g. progressive loading) must check this.
 */
export async function doRefresh(listEl) {
  if (fetchInFlight) return false;
  fetchInFlight = true;
  // Snapshot all DEFAULTS values before the first await to prevent a TOCTOU
  // race: another module (e.g. the user changes station) can mutate DEFAULTS
  // while an async geocoder lookup is in flight, causing the response to be
  // rendered against the wrong station context.
  const stopId0 = DEFAULTS.STOP_ID;
  const stationName = DEFAULTS.STATION_NAME;
  const modes = DEFAULTS.TRANSPORT_MODES.slice();
  const apiUrl = DEFAULTS.API_URL;
  const clientName = DEFAULTS.CLIENT_NAME;
  try {
    let stopId = stopId0;
    if (!stopId) {
      stopId = await lookupStopId({
        stationName,
        clientName,
      });
    }

    const fresh = stopId
      ? await fetchDepartures({
          stopId,
          numDepartures: getEffectiveNumDepartures(),
          modes,
          lang: getLanguage(),
          apiUrl,
          clientName,
        })
      : [];

    // Pass the station snapshot taken before the fetch: the platform label
    // strips this name from quay stop place names, and the snapshot matches
    // the station context the data was fetched for (see TOCTOU note above).
    renderDepartures(listEl, fresh, stationName);
    data = fresh;
    lastRefreshFailed = false;
    return true;
  } catch (err) {
    console.warn('Refresh failed', err);
    // Keep the previously rendered list (stale data beats an empty board),
    // but flag the failure so the status chip stops pretending everything
    // is fresh until the next successful fetch.
    lastRefreshFailed = true;
    return false;
  } finally {
    // Always reset the countdown after a fetch attempt so the next cycle
    // starts cleanly from the full interval, regardless of success/failure.
    ticksUntilRefresh = DEFAULTS.FETCH_INTERVAL;
    lastFetchAt = Date.now();
    fetchInFlight = false;
  }
}

/**
 * (Re)start the unified 1-second loop.
 * Safe to call multiple times — clears any existing interval first.
 * Immediately fires the first tick so the UI is live without a 1-second delay.
 *
 * @param {HTMLElement}      listEl   - The departure list container
 * @param {HTMLElement|null} statusEl - The header status chip element
 */
export function startRefreshLoop(listEl, statusEl) {
  if (loopTimerId) clearInterval(loopTimerId);

  // Reset the counter to the full interval when the loop is (re)started.
  // This happens after a manual settings apply so the new interval takes effect.
  ticksUntilRefresh = DEFAULTS.FETCH_INTERVAL;

  // Wake-up guard: when the PWA resumes from background/sleep the OS freezes
  // setInterval, leaving stale data on screen. On visibility restore, check
  // how much wall-clock time has actually elapsed. If it exceeds the fetch
  // interval, trigger an immediate refresh so the board is never stale.
  //
  // IMPORTANT: remove any previous handler before adding the new one.
  // startRefreshLoop() is called on every station change and settings apply;
  // without this guard, stale handlers accumulate and fire on every wake-up.
  if (_visibilityHandler) {
    document.removeEventListener('visibilitychange', _visibilityHandler);
  }
  _visibilityHandler = () => {
    if (document.visibilityState !== 'visible') return;
    const elapsedSec = (Date.now() - lastFetchAt) / 1000;
    if (elapsedSec >= DEFAULTS.FETCH_INTERVAL) {
      ticksUntilRefresh = DEFAULTS.FETCH_INTERVAL; // reset chip display
      doRefresh(listEl).catch((err) => console.warn('Wake-up refresh failed', err));
    }
  };
  document.addEventListener('visibilitychange', _visibilityHandler);

  loopTimerId = setInterval(() => {
    // 1. Decrement first so we never show FETCH_INTERVAL on the chip
    //    (it would only appear for one frame after a fetch completes).
    ticksUntilRefresh--;

    // 2. Trigger fetch when the counter hits zero.
    if (ticksUntilRefresh <= 0) {
      // Reset eagerly before the async call so the chip immediately shows
      // the full interval rather than staying at 0 for the fetch duration.
      ticksUntilRefresh = DEFAULTS.FETCH_INTERVAL;
      doRefresh(listEl).catch((err) => console.warn('Refresh failed', err));
    }

    // 3. Tick all countdowns and update the status chip in the same frame.
    tickCountdowns(listEl, statusEl);
  }, 1000);
}

/**
 * Per-second ticker: updates all departure countdown chips and the status chip.
 * Called once per second by the unified loop in startRefreshLoop.
 * Can also be called directly for an immediate paint on first load.
 *
 * @param {HTMLElement}      listEl   - The departure list container
 * @param {HTMLElement|null} statusEl - The header status chip element
 */
export function tickCountdowns(listEl, statusEl) {
  const now = Date.now();

  // Update all visible departure countdowns. The time cell also holds static
  // clock text, so only its .departure-countdown span is rewritten; rows
  // without a span fall back to replacing the whole cell.
  listEl.querySelectorAll('.departure-time').forEach((el) => {
    const raw = el.dataset.epochMs;
    const epoch = raw == null || raw === '' ? NaN : Number(raw);
    const target = el.querySelector('.departure-countdown') || el;
    target.textContent = Number.isFinite(epoch) ? (formatCountdown(epoch, now, t) ?? '—') : '—';
  });

  // Update the header status chip with the tick-accurate seconds until refresh.
  // While the last fetch failed, show the error message instead — the countdown
  // would misrepresent stale data as fresh. The class drives the error colour.
  //
  // Accessibility: the chip becomes a polite live region only while the error
  // state is active, so the failure is announced once. Text is only written
  // when it actually changes, so the per-second countdown ticks never
  // re-announce and the DOM is not churned every second.
  if (statusEl) {
    if (lastRefreshFailed) {
      if (!statusEl.hasAttribute('aria-live')) {
        statusEl.setAttribute('aria-live', 'polite');
      }
      const errMsg = t('error');
      if (statusEl.textContent !== errMsg) statusEl.textContent = errMsg;
      statusEl.classList.add('status-chip--error');
    } else {
      statusEl.classList.remove('status-chip--error');
      // Drop the live region BEFORE writing the recovery text: the countdown
      // must not be announced every second.
      if (statusEl.hasAttribute('aria-live')) {
        statusEl.removeAttribute('aria-live');
      }
      // ticksUntilRefresh is always an integer already — no ceil/floor needed.
      const secLeft = Math.max(0, ticksUntilRefresh);
      const msg = `${t('updatingIn')} ${secLeft}${t('seconds')}`;
      if (statusEl.textContent !== msg) statusEl.textContent = msg;
    }
  }
}

/**
 * Stop the unified loop: clear the interval and remove the visibility handler.
 * Called from the app teardown (pagehide) so a cached or navigated-away page
 * does not keep ticking in the background.
 */
export function stopRefreshLoop() {
  if (loopTimerId) {
    clearInterval(loopTimerId);
    loopTimerId = null;
  }
  if (_visibilityHandler) {
    document.removeEventListener('visibilitychange', _visibilityHandler);
    _visibilityHandler = null;
  }
}
