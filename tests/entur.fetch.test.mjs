/**
 * entur.fetch.test.mjs — tests for the REAL src/entur fetch layer
 *
 * Covers:
 *   1. The variant walk: rejected GraphQL shapes are skipped, the accepted
 *      variant is parsed, and the last good variant is remembered (tried
 *      first next time — one request instead of N).
 *   2. Fail-fast: network-level failures (TypeError), HTTP errors (HttpError),
 *      non-JSON responses, and malformed JSON abort the walk after ONE request
 *      instead of multiplying requests against the same failure.
 *   3. http.js units: fetchWithTimeout aborts hung requests (TimeoutError) and
 *      forwards external signals; postAndParse raises HttpError with the status.
 *   4. The happy path still parses one departure.
 *
 * ORDERING NOTE: departures.js keeps the last good variant in module-level
 * state, and the runner shares one module graph across suites. The walk test
 * below runs FIRST (memory is guaranteed null at this point: no earlier suite
 * calls fetchDepartures) and deliberately ends on an EXTENDED variant, so the
 * later entur.modes / entur.query.line / blindern suites keep seeing the
 * query shape they assert on. All assertions here hold regardless of the
 * starting memory state.
 */
import assert from 'assert/strict';
import { fetchDepartures } from '../src/entur/index.js';
import { fetchWithTimeout, HttpError, postAndParse } from '../src/entur/http.js';

console.log('Running entur.fetch.test.mjs');

const fakeResp = {
  data: {
    stopPlace: {
      estimatedCalls: [
        {
          expectedDepartureTime: '2026-02-14T15:10:00Z',
          destinationDisplay: { frontText: 'Central' },
          situations: [],
        },
      ],
    },
  },
};

const okJson = (json) => ({
  ok: true,
  headers: { get: () => 'application/json' },
  json: async () => json,
});
const gqlRejected = () => okJson({ errors: [{ message: 'AST rejected' }] });

// ── Test 1: forced variant walk + memory replay ──────────────────────────────
// Accept ONLY the extended enum-array-upper variant (the single query that
// contains both the upper-case inline literal and the transportSubmode
// selection set). Every other shape is rejected with a GraphQL errors array.
{
  const modes = ['bus', 'tram'];
  const marker = 'whiteListedModes: [BUS,TRAM]';
  const calls = [];
  const walkFetch = async (url, opts) => {
    const query = JSON.parse(opts.body).query;
    calls.push(query);
    const accepted = query.includes(marker) && query.includes('transportSubmode');
    return accepted ? okJson(fakeResp) : gqlRejected();
  };

  const parsed = await fetchDepartures({
    stopId: 'X',
    modes,
    apiUrl: 'http://fake',
    fetchFn: walkFetch,
  });

  assert.ok(calls.length >= 2, `the walk must step past rejected variants (got ${calls.length})`);
  const lastQuery = calls[calls.length - 1];
  assert.ok(lastQuery.includes(marker), 'the walk ends on the accepted variant');
  assert.ok(
    lastQuery.includes('transportSubmode'),
    'the accepted variant is the extended selection set'
  );
  assert.equal(parsed.length, 1, 'the accepted response is parsed');

  // Replay: the remembered variant is tried first — exactly one request, with
  // a byte-identical query.
  const replayCalls = [];
  await fetchDepartures({
    stopId: 'X',
    modes,
    apiUrl: 'http://fake',
    fetchFn: async (url, opts) => {
      replayCalls.push(JSON.parse(opts.body).query);
      return okJson(fakeResp);
    },
  });
  assert.equal(
    replayCalls.length,
    1,
    `the remembered variant must be tried first (got ${replayCalls.length} requests)`
  );
  assert.equal(
    replayCalls[0],
    lastQuery,
    'the replayed query is byte-identical to the accepted one'
  );
}

// ── Test 2: fail-fast — one request per unrecoverable failure ────────────────
{
  // Network-level failure: fetch itself could not connect
  let calls = 0;
  await assert.rejects(
    fetchDepartures({
      stopId: 'X',
      apiUrl: 'http://fake',
      fetchFn: async () => {
        calls++;
        throw new TypeError('network down');
      },
    }),
    (err) => err instanceof TypeError,
    'network failure propagates'
  );
  assert.equal(calls, 1, 'network-level failure must not walk all query variants');
}
{
  // Server rejected the request: HttpError with status
  let calls = 0;
  await assert.rejects(
    fetchDepartures({
      stopId: 'X',
      apiUrl: 'http://fake',
      fetchFn: async () => {
        calls++;
        return {
          ok: false,
          status: 503,
          statusText: 'Service Unavailable',
          headers: { get: () => 'application/json' },
          text: async () => 'down',
        };
      },
    }),
    (err) => err.name === 'HttpError' && err.status === 503,
    'non-OK response raises HttpError with the status'
  );
  assert.equal(calls, 1, 'HTTP failure must not walk all query variants');
}
{
  // Proxy returned HTML instead of JSON
  let calls = 0;
  await assert.rejects(
    fetchDepartures({
      stopId: 'X',
      apiUrl: 'http://fake',
      fetchFn: async () => {
        calls++;
        return {
          headers: { get: () => 'text/html' },
          text: async () => '<html>proxy error</html>',
        };
      },
    }),
    (err) => err instanceof SyntaxError,
    'non-JSON response raises SyntaxError'
  );
  assert.equal(calls, 1, 'non-JSON failure must not walk all query variants');
}
{
  // JSON envelope that fails to parse
  let calls = 0;
  await assert.rejects(
    fetchDepartures({
      stopId: 'X',
      apiUrl: 'http://fake',
      fetchFn: async () => {
        calls++;
        return {
          ok: true,
          headers: { get: () => 'application/json' },
          json: async () => {
            throw new Error('malformed');
          },
        };
      },
    }),
    (err) => err instanceof SyntaxError,
    'malformed JSON raises SyntaxError'
  );
  assert.equal(calls, 1, 'malformed JSON must not walk all query variants');
}

// ── Test 3: http.js units ─────────────────────────────────────────────────────
{
  // A hung request aborts with TimeoutError after the client-side deadline
  await assert.rejects(
    fetchWithTimeout(
      (url, opts) =>
        new Promise((_, reject) => {
          opts.signal.addEventListener('abort', () => reject(opts.signal.reason));
        }),
      'http://fake',
      {},
      20
    ),
    (err) => err.name === 'TimeoutError',
    'a hung fetch must abort with TimeoutError'
  );
}
{
  // An already-aborted external signal propagates before fetch is called
  const ctrl = new AbortController();
  ctrl.abort(new DOMException('already', 'AbortError'));
  let seenSignal = null;
  const res = await fetchWithTimeout(
    (url, opts) => {
      seenSignal = opts.signal;
      return { ok: true };
    },
    'http://fake',
    { signal: ctrl.signal },
    5000
  );
  assert.ok(seenSignal && seenSignal.aborted, 'pre-aborted external signal propagates');
  assert.equal(res.ok, true, 'the wrapped fetch result passes through');
}
{
  // A later external abort forwards its reason (user cancellation still works)
  const ctrl = new AbortController();
  const p = fetchWithTimeout(
    (url, opts) =>
      new Promise((_, reject) => {
        opts.signal.addEventListener('abort', () => reject(opts.signal.reason));
      }),
    'http://fake',
    { signal: ctrl.signal },
    5000
  );
  ctrl.abort(new DOMException('user cancel', 'AbortError'));
  await assert.rejects(p, (err) => err.name === 'AbortError', 'external abort forwards the reason');
}
{
  // postAndParse raises HttpError for non-OK responses
  await assert.rejects(
    postAndParse(
      'http://fake',
      'test-client',
      async () => ({
        ok: false,
        status: 429,
        statusText: 'Too Many Requests',
        text: async () => 'slow down',
      }),
      'query { }',
      null
    ),
    (err) => err instanceof HttpError && err.status === 429,
    'postAndParse must raise HttpError carrying the status'
  );
}

// ── Test 4: happy path — the remembered variant answers in one request ───────
{
  let fetchCount = 0;
  const mockFetch = async (url, opts) => {
    fetchCount++;
    return { json: async () => fakeResp };
  };

  const results = await fetchDepartures({ stopId: 'X', apiUrl: 'http://fake', fetchFn: mockFetch });
  assert(fetchCount >= 1, 'fetch should be called');
  assert.equal(fetchCount, 1, 'the remembered variant (or the first) settles in one request');
  assert(Array.isArray(results) && results.length === 1, 'should parse one call');

  // Calling again quickly still works and costs exactly one request
  const results2 = await fetchDepartures({
    stopId: 'X',
    apiUrl: 'http://fake',
    fetchFn: mockFetch,
  });
  assert.equal(fetchCount, 2, 'the second fetch costs exactly one request (variant memory)');
  assert(Array.isArray(results2) && results2.length === 1, 'second fetch should also parse');
}

console.log('entur.fetch.test.mjs OK');
