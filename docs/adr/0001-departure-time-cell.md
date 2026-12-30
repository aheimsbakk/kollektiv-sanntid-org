# 0001 — Departure time cell: live countdown span, static clock

- **Status:** accepted
- **Date:** 2026-11-25

## Context

The departure list shows two clocks in one cell: a live countdown that updates every second and a departure clock time written once at render. The render engine keeps references to text nodes so countdown updates stay cheap; rewriting the whole cell each tick would discard those references and redo work every second.

## Decision

Compose the time cell from `DEPARTURE_TIME_TEMPLATE` (default `{countdown} → {time}`). Only the `.departure-countdown` span is rewritten each second by `tickCountdowns` and `updateDepartureCountdown`; the clock part is written once at render time and stays static between fetches. Static template text may sit before or after the span.

## Alternatives

- Rewrite the whole cell (or the whole list) on every tick — rejected: the render engine's text-node references exist to make per-second updates cheap; a full rewrite each second discards them.
- Hard-code a fixed cell order — rejected: the template lets the countdown and the clock sit on either side.

## Consequences

- Any change to the cell DOM must keep the `.departure-countdown` selector in sync in both tick paths (`tickCountdowns` in `src/app/fetch-loop.js`, `updateDepartureCountdown` in `src/ui/departure.js`) and in `tests/ui.tick.test.mjs`.
- Template text renders as a span element, not a text node, because the test DOM shim has no `createTextNode`.
