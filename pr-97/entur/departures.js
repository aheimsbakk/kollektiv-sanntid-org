/**
 * departures.js — Departure fetch orchestration
 *
 * Drives the variant retry loop: tries multiple GraphQL query shapes in order
 * until one returns valid data, then applies client-side mode filtering when
 * the server fell back to the no-filter variant.
 */

import { buildQuery, buildVariants } from './query.js';
import { postAndParse, HttpError } from './http.js';
import { parseEnturResponse } from './parser.js';
import { DEFAULTS } from '../config.js';

/**
 * Name of the last variant that returned a valid payload. Tried first on the
 * next fetch so a working variant costs one request instead of N. Owned solely
 * by this module (RULES §15).
 * @type {string|null}
 */
let lastGoodVariantName = null;

/**
 * Fetch upcoming departures for a given stop from the Entur journey-planner API.
 *
 * Multiple GraphQL query variants are tried in sequence until one returns valid
 * data. This is required because the server is strict about the AST shape of
 * the whiteListedModes argument and different API versions accept different forms.
 *
 * When the server falls back to the no-filter variant, client-side mode
 * filtering is applied over the parsed results to honour the caller's selection.
 *
 * @param {Object}   opts
 * @param {string}   opts.stopId          - NSR stop-place ID (required)
 * @param {number}   [opts.numDepartures=2]
 * @param {string[]} [opts.modes=['bus']]
 * @param {string}   [opts.lang='en']     - UI language code for situation text selection
 * @param {string}   [opts.apiUrl]        - GraphQL endpoint URL
 * @param {string}   [opts.clientName]    - ET-Client-Name header value
 * @param {Function} [opts.fetchFn=fetch] - Fetch implementation (injectable for tests)
 * @returns {Promise<Array<Object>>}      - Array of normalised departure objects
 * @throws {Error}  On unrecoverable network/parse failures
 */
export async function fetchDepartures({
  stopId,
  numDepartures = 2,
  modes = ['bus'],
  lang = 'en',
  apiUrl = 'https://api.entur.io/journey-planner/v3/graphql',
  clientName = DEFAULTS.CLIENT_NAME,
  fetchFn = fetch,
}) {
  if (!stopId) throw new Error('stopId required');
  if (!apiUrl) throw new Error('apiUrl required');

  const variants = buildVariants(modes);

  // Try the last variant that worked first — the server's accepted query shape
  // does not change between refreshes, so this cuts the common case down to a
  // single request instead of walking the variant list every cycle.
  if (lastGoodVariantName) {
    const idx = variants.findIndex((v) => v.name === lastGoodVariantName);
    if (idx > 0) variants.unshift(...variants.splice(idx, 1));
  }

  let json = null;
  let resp = null;
  let usedVariant = null;
  /** True when the accepted variant carried no whiteListedModes argument */
  let usedNoFilter = false;

  // Try each variant; stop as soon as one returns a valid (error-free) payload.
  for (const variant of variants) {
    const { query, variables } = buildQuery(stopId, numDepartures, variant.opts);
    try {
      ({ json, resp } = await postAndParse(apiUrl, clientName, fetchFn, query, variables));

      // If GraphQL returned an errors array, this variant's AST was rejected —
      // continue to the next form.
      if (json && Array.isArray(json.errors) && json.errors.length) {
        json = null;
        resp = null;
        continue;
      }

      usedVariant = variant.name;
      // Check the variant's options, not its name: the extended form of the
      // unfiltered variant ('ext-no-filter') must trigger client-side
      // filtering too.
      usedNoFilter = !variant.opts.includeModes;
      lastGoodVariantName = variant.name;
      break;
    } catch (err) {
      // Propagate errors that no other query shape can fix — retrying variants
      // only multiplies requests against the same failure:
      //   SyntaxError  — non-JSON / parse failure (network or proxy problem)
      //   HttpError    — server rejected the request (status, rate limit)
      //   TypeError    — network-level failure (fetch could not connect)
      //   Abort/TimeoutError — request timed out or was cancelled
      if (
        err instanceof SyntaxError ||
        err instanceof HttpError ||
        err instanceof TypeError ||
        err?.name === 'AbortError' ||
        err?.name === 'TimeoutError'
      ) {
        throw err;
      }
      // For any other error, try the next variant.
      continue;
    }
  }

  if (!resp) throw new Error('All query variants exhausted — no response received');

  // Verify the final response is healthy (guard against variants that set resp
  // but produced a non-OK status we hadn't checked yet).
  if (typeof resp.ok !== 'undefined' && resp.ok === false) {
    const txt =
      typeof resp.text === 'function' ? await resp.text().catch(() => '<no body>') : '<no body>';
    throw new Error(
      `Network error: ${resp.status ?? 'unknown'} ${resp.statusText ?? ''} — ${String(txt).slice(0, 200)}`
    );
  }

  let parsed = parseEnturResponse(json, lang);

  // When we fell back to a server query without a mode filter, apply
  // client-side filtering to honour the caller's selection (the server
  // returned unfiltered data). Filter on the parsed mode — the same field
  // Entur's whiteListedModes matches on — so filtered and unfiltered
  // responses behave identically, including rail-replacement services.
  // The unfiltered variant requests the mode fields for exactly this.
  if (Array.isArray(modes) && modes.length > 0 && usedNoFilter) {
    const lowerModes = modes.map((m) => String(m).toLowerCase());
    parsed = parsed.filter((p) => p.mode && lowerModes.includes(String(p.mode).toLowerCase()));
  }

  if (Array.isArray(parsed) && parsed.length === 0) {
    console.warn('Entur returned 0 departures for stop:', stopId, 'variant used:', usedVariant);
  }

  return parsed;
}
