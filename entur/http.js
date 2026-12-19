/**
 * http.js — Low-level HTTP transport for the Entur API
 *
 * Handles fetch POST, response validation, JSON extraction, and the shared
 * client-side request timeout. No business logic — purely network layer.
 */

import { API_TIMEOUT_MS } from '../config.js';

/**
 * Error thrown when the server responds with a non-OK HTTP status.
 * Distinct from network-level failures so callers can decide whether retrying
 * with a different request shape can possibly help (it cannot).
 */
export class HttpError extends Error {
  /**
   * @param {string} message - Human-readable error including status and body
   * @param {number|undefined} status - HTTP status code when known
   */
  constructor(message, status) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

/**
 * Wrap a fetch call with a client-side timeout (RULES §12: no network request
 * may hang indefinitely). If the caller passes an external signal (e.g. the
 * autocomplete abort), it is forwarded so user cancellation still works.
 *
 * @param {Function} fetchFn - Fetch implementation (injectable for tests)
 * @param {string} url
 * @param {Object} [opts] - Fetch options; `signal` is combined with the timeout
 * @param {number} [timeoutMs=API_TIMEOUT_MS] - Abort the request after this long
 * @returns {Promise<Response>}
 */
export async function fetchWithTimeout(fetchFn, url, opts = {}, timeoutMs = API_TIMEOUT_MS) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => {
    ctrl.abort(new DOMException('Request timed out', 'TimeoutError'));
  }, timeoutMs);

  const external = opts.signal;
  const onExternalAbort = () => ctrl.abort(external.reason);

  try {
    if (external) {
      if (external.aborted) {
        ctrl.abort(external.reason);
      } else {
        external.addEventListener('abort', onExternalAbort, { once: true });
      }
    }
    return await fetchFn(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
    if (external && !external.aborted) {
      external.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Normalise the Content-Type header from various fetch response shapes.
 * Works with Headers objects (browser), plain objects, and test stubs.
 * @param {Response} resp
 * @returns {string}
 */
export function getContentType(resp) {
  if (!resp || !resp.headers) return '';
  if (typeof resp.headers.get === 'function') return resp.headers.get('content-type') || '';
  return resp.headers['content-type'] || resp.headers['Content-Type'] || '';
}

/**
 * POST a GraphQL query to the Entur endpoint and parse the JSON response.
 * Throws on network errors and non-JSON responses.
 *
 * @param {string}   apiUrl
 * @param {string}   clientName
 * @param {Function} fetchFn
 * @param {string}   query
 * @param {Object|null} variables
 * @returns {Promise<{ json: Object, resp: Response }>}
 */
export async function postAndParse(apiUrl, clientName, fetchFn, query, variables) {
  const payload = variables ? { query, variables } : { query };
  const resp = await fetchWithTimeout(fetchFn, apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'ET-Client-Name': clientName,
    },
    body: JSON.stringify(payload),
  });

  if (!resp) throw new Error('Empty response from fetch');

  if (typeof resp.ok !== 'undefined' && resp.ok === false) {
    const txt =
      typeof resp.text === 'function' ? await resp.text().catch(() => '<no body>') : '<no body>';
    throw new HttpError(
      `Network error: ${resp.status ?? 'unknown'} ${resp.statusText ?? ''} — ${String(txt).slice(0, 200)}`,
      resp.status
    );
  }

  const contentType = getContentType(resp);
  if (contentType && !/application\/json/i.test(contentType)) {
    const txt =
      typeof resp.text === 'function' ? await resp.text().catch(() => '<no body>') : '<no body>';
    throw new SyntaxError(`Non-JSON response: ${String(txt).slice(0, 200)}`);
  }

  let json;
  try {
    json = await resp.json();
  } catch (err) {
    throw new SyntaxError(`Failed to parse JSON response: ${err?.message ?? String(err)}`, {
      cause: err,
    });
  }

  return { json, resp };
}
