import {
  PLATFORM_SYMBOLS,
  PLATFORM_SYMBOL_RULES,
  DEPARTURE_LINE_TEMPLATE,
  DEPARTURE_TIME_TEMPLATE,
  REALTIME_INDICATORS,
  DELAY_THRESHOLD_MS,
} from '../config.js';
import { formatClock } from '../time.js';
import { t } from '../i18n.js';
import { emojiForMode } from './mode-utils.js';
import { resolvePlatformText } from './platform-label.js';

/**
 * Determine whether a departure is delayed.
 *
 * A departure is considered delayed when ALL of the following are true:
 *   1. Live realtime data is present (item.realtime === true)
 *   2. Both aimed and expected departure ISO strings are available
 *   3. expectedDepartureISO − aimedDepartureISO >= DELAY_THRESHOLD_MS
 *      (default 2 minutes; filters out normal realtime tracking noise of
 *      ±30–60 s that Entur emits for on-time vehicles)
 *
 * @param {Object} item - Normalised departure object from parseEnturResponse
 * @returns {boolean}
 */
export function isDepartureDelayed(item) {
  if (!item || item.realtime !== true) return false;
  const aimed = item.aimedDepartureISO;
  const expected = item.expectedDepartureISO;
  if (!aimed || !expected) return false;
  return Date.parse(expected) - Date.parse(aimed) >= DELAY_THRESHOLD_MS;
}

/**
 * Build one departure row (destination cell, situations, time cell).
 *
 * @param {Object} item - Normalised departure object from parseEnturResponse
 * @param {string|null} [stationName=null] - The board's station name; used to
 *   strip a redundant stop place prefix from the platform label.
 * @returns {Object} Node references { container, dest, time, countdown, situ, epochMs }
 */
export function createDepartureNode(item, stationName = null) {
  const container = document.createElement('div');
  container.className = 'departure';
  const dest = document.createElement('div');
  dest.className = 'departure-destination';

  // time container (countdown separate)
  const time = document.createElement('div');
  time.className = 'departure-time';
  const timeWrap = document.createElement('div');
  timeWrap.className = 'departure-time-wrap';

  // compute epoch ms robustly; store as dataset string only when valid
  const epochMs = item && item.expectedDepartureISO ? Date.parse(item.expectedDepartureISO) : NaN;
  // countdownEl is the live part of the time cell; the per-second ticker
  // updates only this span so the static clock text survives ticks.
  let countdownEl = null;
  if (Number.isFinite(epochMs)) {
    time.dataset.epochMs = String(epochMs);

    // Split the time template around {countdown}: the text on either side is
    // static, with {time} replaced by the clock text. Only the countdown
    // placeholder becomes a live element.
    const [prefix, suffix = ''] = DEPARTURE_TIME_TEMPLATE.split('{countdown}');
    const clockText = formatClock(epochMs) ?? '';
    time.textContent = prefix.replace('{time}', clockText);
    countdownEl = document.createElement('span');
    countdownEl.className = 'departure-countdown';
    time.append(countdownEl);
    if (suffix) {
      // Trailing text goes in a span rather than a text node so the
      // append-only DOM path also works under the minimal test DOM shim.
      const tail = document.createElement('span');
      tail.textContent = suffix.replace('{time}', clockText);
      time.append(tail);
    }
  } else {
    time.dataset.epochMs = '';
    time.textContent = '—';
  }

  const situ = document.createElement('div');
  situ.className = 'departure-situations';
  situ.textContent = (item.situations || []).join('; ');

  // The parser (entur/parser.js → entur/modes.js) always sets item.mode on
  // departures from fetchDepartures. Prefer item.mode, fall back to
  // item.transportMode. The old recursive raw-scan fallback was dead code for
  // the normal data path and has been removed.
  const mode = (item && (item.mode || item.transportMode)) || null;

  // render emoji inline with destination text so it wraps naturally on small screens
  const emoji = emojiForMode(mode);
  const destinationText = item && item.destination ? String(item.destination) : '—';
  const lineNumberText = item && item.publicCode ? String(item.publicCode) : '';

  // Determine realtime indicator and whether this departure is delayed.
  // Delayed = realtime data present AND expectedDepartureISO − aimedDepartureISO
  // >= DELAY_THRESHOLD_MS. Delayed departures get a solid dot rendered in
  // --danger (red) color.
  const isDelayed = isDepartureDelayed(item);
  const indicatorSymbol = isDelayed
    ? REALTIME_INDICATORS.delayed
    : item && item.realtime === true
      ? REALTIME_INDICATORS.realtime
      : REALTIME_INDICATORS.scheduled;

  // Build indicator as a DOM element so we can apply --danger color independently.
  const indicatorEl = document.createElement('span');
  indicatorEl.textContent = indicatorSymbol;
  if (isDelayed) {
    indicatorEl.className = 'indicator--delayed';
    indicatorEl.setAttribute('aria-label', 'delayed');
  }

  // Build platform/quay display with stacked format: {symbol}<br>{label}
  // The label comes from platform-label.js: the quay's public code when
  // present, otherwise the stop place name with the board station name
  // stripped. Symbol is selected using PLATFORM_SYMBOL_RULES from config.js
  // Rules combine transport mode (authoritative from API) with the label
  // pattern to distinguish physical quay types (e.g., bus bay vs bus gate).
  // Name labels match no code pattern, so they land on the mode's fallback
  // symbol (bus → stop, rail/metro → platform).
  let platformElement = null;
  const platformText = resolvePlatformText(item ? item.quay : null, stationName);
  if (platformText) {
    // Evaluate rules in order to select the symbol
    let symbolKey = 'default';
    for (const rule of PLATFORM_SYMBOL_RULES) {
      // Check transport mode match (if rule specifies modes)
      const modeMatches = !rule.transportMode || rule.transportMode.includes(mode);

      // Check label pattern match (if rule specifies a pattern)
      const patternMatches = !rule.publicCodePattern || rule.publicCodePattern.test(platformText);

      // If both conditions pass, use this rule's symbol
      if (modeMatches && patternMatches) {
        symbolKey = rule.symbol;
        break;
      }
    }

    const platformSymbol = PLATFORM_SYMBOLS[symbolKey] || PLATFORM_SYMBOLS.default;

    // Create stacked display element — use DOM methods, never innerHTML,
    // because the label originates from the Entur API (XSS prevention).
    const stackedSpan = document.createElement('span');
    stackedSpan.className = 'platform-stacked';
    const symSpan = document.createElement('span');
    symSpan.textContent = platformSymbol;
    const codeSpan = document.createElement('span');
    codeSpan.textContent = platformText;
    stackedSpan.append(symSpan, codeSpan);

    // Store the element for later insertion
    platformElement = stackedSpan;
  }

  // Apply template to build the display line.
  // {platform} and {indicator} are replaced with DOM elements for independent styling.
  // Both use a unique placeholder string that is swapped after textContent assignment.
  const PLATFORM_PLACEHOLDER = '<<<PLATFORM>>>';
  const INDICATOR_PLACEHOLDER = '<<<INDICATOR>>>';
  // Strike boundaries live in DEPARTURE_LINE_TEMPLATE (config.js): the
  // cancelled row strikes exactly the template text between them.
  const STRIKE_OPEN = '{strike-open}';
  const STRIKE_CLOSE = '{strike-close}';
  let displayText = DEPARTURE_LINE_TEMPLATE.replace('{lineNumber}', lineNumberText)
    .replace('{destination}', destinationText)
    .replace('{emoji}', emoji)
    .replace('{indicator}', INDICATOR_PLACEHOLDER)
    .replace('{platform}', platformElement ? PLATFORM_PLACEHOLDER : '');

  // Build the DOM: set text content, then replace placeholders with DOM elements.
  // If departure is cancelled, wrap everything with cancellation styling.
  const isCancelled = item && item.cancellation === true;

  // The cancellation strike covers exactly the template slice between the
  // markers. Build the line span up front from that slice so the placeholder
  // substitution below operates inside it unchanged; non-cancelled rows
  // render without the markers.
  let lineElement = null;
  let preText = '';
  let postText = '';
  const openIdx = displayText.indexOf(STRIKE_OPEN);
  const closeIdx = displayText.indexOf(STRIKE_CLOSE);
  if (isCancelled && openIdx !== -1 && closeIdx > openIdx) {
    preText = displayText.slice(0, openIdx);
    const lineText = displayText.slice(openIdx + STRIKE_OPEN.length, closeIdx);
    postText = displayText.slice(closeIdx + STRIKE_CLOSE.length);
    lineElement = document.createElement('span');
    lineElement.className = 'departure-cancelled-line';
    lineElement.appendChild(document.createTextNode(lineText));
  } else {
    displayText = displayText.split(STRIKE_OPEN).join('').split(STRIKE_CLOSE).join('');
  }

  try {
    if (lineElement) {
      if (preText) dest.appendChild(document.createTextNode(preText));
      dest.appendChild(lineElement);
      if (postText) dest.appendChild(document.createTextNode(postText));
    } else {
      dest.textContent = displayText;
    }

    // Helper: split current text content on a placeholder and insert a DOM element.
    function insertElement(parent, placeholder, el) {
      // Walk text nodes to find and split the placeholder
      const walker = document.createTreeWalker(parent, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const idx = node.nodeValue.indexOf(placeholder);
        if (idx !== -1) {
          const before = node.nodeValue.slice(0, idx);
          const after = node.nodeValue.slice(idx + placeholder.length);
          const parentNode = node.parentNode;
          if (before) parentNode.insertBefore(document.createTextNode(before), node);
          parentNode.insertBefore(el, node);
          if (after) parentNode.insertBefore(document.createTextNode(after), node);
          parentNode.removeChild(node);
          return;
        }
      }
    }

    // Replace {indicator} placeholder with the indicator span element
    if (displayText.includes(INDICATOR_PLACEHOLDER)) {
      insertElement(dest, INDICATOR_PLACEHOLDER, indicatorEl);
    }

    // Replace {platform} placeholder with the platform stacked element
    if (platformElement && displayText.includes(PLATFORM_PLACEHOLDER)) {
      insertElement(dest, PLATFORM_PLACEHOLDER, platformElement);
    }

    // Wrap with cancellation styling if needed
    if (isCancelled) {
      const wrapper = document.createElement('span');
      wrapper.className = 'departure-cancelled';
      // Move all children into the wrapper
      while (dest.firstChild) {
        wrapper.appendChild(dest.firstChild);
      }
      dest.appendChild(wrapper);
    }
  } catch (e) {
    dest.textContent = destinationText;
  }

  // Provide an accessible textual label matching the visual order (destination + mode).
  // Every part is translated so screen readers announce in the UI language.
  // Mode tokens are canonical (bus/tram/metro/rail/water/coach) and have a
  // translation key in all supported languages.
  try {
    const platformLabel = platformText ? ` ${t('platformLabel')} ${platformText}` : '';
    const linePrefix = lineNumberText ? `${t('lineLabel')} ${lineNumberText} ` : '';
    const modeText = mode ? ` ${t(mode)}` : '';
    const cancelledPrefix = isCancelled ? `${t('cancelledLabel')} ` : '';
    dest.setAttribute(
      'aria-label',
      cancelledPrefix + linePrefix + destinationText + modeText + platformLabel
    );
  } catch (err) {
    console.warn('[departure] aria-label assignment failed', err);
  }

  timeWrap.append(time);
  // place situation between destination and countdown so alerts are read in context
  container.append(dest, situ, timeWrap);
  // store references for quick updates
  return {
    container,
    dest,
    time,
    countdown: countdownEl,
    situ,
    epochMs: Number.isFinite(epochMs) ? epochMs : null,
  };
}

export function updateDepartureCountdown(node, nowMs = Date.now(), formatFn, translator = null) {
  if (!node || !node.time || !formatFn) return;
  const v = node.time.dataset.epochMs;
  const epoch = v == null || v === '' ? node.epochMs || null : Number(v);
  if (!Number.isFinite(epoch)) {
    node.time.textContent = '—';
    return;
  }
  const text = formatFn(epoch, nowMs, translator) || '—';
  // Write only the countdown span; the clock text lives on the parent cell.
  // Fall back to the cell when a caller provides a node without a span.
  (node.countdown || node.time).textContent = text;
}
