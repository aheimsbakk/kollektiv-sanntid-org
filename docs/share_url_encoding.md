# Share URL Encoding

This document describes the URL encoding format used for sharing departure board
configurations.

## Overview

The share button encodes the current board configuration as a compact base64 string
and copies a shareable URL. The current format carries the station and the selected
transport modes; departure count, fetch interval, text size, and language are local
preferences and are not shared (legacy links may still carry them).

**URL Format (v1.40+):**

```
https://kollektiv.sanntid.org/?b=<base64-encoded-settings>
```

**Legacy URL Format (pre-v1.40):**

```
https://kollektiv.sanntid.org/?board=<base64-encoded-settings>
```

Both parameter names are supported for backward compatibility. The service worker
adds a `?t=` cache-bust parameter on update reloads; the app strips it on load and
does not include it in share links.

## Current Format: 5-Element Array

Settings are encoded as a **compact JSON array** to minimize URL length:

```javascript
[
  stationName, // String: "Oslo S"
  stopId, // String: "NSR:StopPlace:59872"
  transportModes, // Array: ["bus", "tram", "metro"]
  lat, // Number or null: WGS 84 latitude of the stop
  lon, // Number or null: WGS 84 longitude of the stop
];
```

**Example:**

```json
["Oslo S", "NSR:StopPlace:59872", ["bus", "tram", "metro"], 59.910357, 10.753051]
```

Encoding steps (see `encodeSettings` in `src/ui/share-button.js`):

1. JSON stringify the array.
2. Convert to UTF-8 bytes with `TextEncoder` (handles non-ASCII station names).
3. Build a binary string and base64-encode it with `btoa`.
4. Make it URL-safe: `+` → `-`, `/` → `_`, remove `=` padding.

## Legacy Formats (still decoded)

Older links use one of these shapes; `decodeSettings` detects them by array length
or object type:

- **7-element array (pre-v1.24):** `[name, stopId, modes, numDepartures, fetchInterval, textSize, language]`
- **3-element array (v1.24–v1.39):** `[name, stopId, modes]`
- **Object (pre-v1.23.2):** `{ n, s, m, d, i, t, l }` with single-letter keys

Legacy numeric and text fields are validated and clamped into the shared
`SETTINGS_LIMITS` bounds (see below) rather than dropped, so links built under
older limits still apply a valid setting.

## Decoding Process

1. Restore URL-safe base64 (`-` → `+`, `_` → `/`, re-add `=` padding).
2. Decode with `atob`, convert to UTF-8 with `TextDecoder`.
3. Parse JSON.
4. Detect format: array length (≥ 7 legacy, ≥ 5 current, ≥ 3 previous) vs object.
5. Validate every field (table below). Invalid name or stop ID rejects the whole
   link (`null`); invalid optional fields stay `null` (= absent).
6. `src/app/url-import.js` applies only the fields that were present, so absent
   fields never overwrite the visitor's own stored settings.

## Validation Rules

| Field           | Type   | Validation                                      | When absent / invalid |
| --------------- | ------ | ----------------------------------------------- | --------------------- |
| Station Name    | String | 1–200 chars, required                           | Link rejected         |
| Stop ID         | String | 1–100 chars, required                           | Link rejected         |
| Transport Modes | Array  | Filtered to valid modes¹; empty → all modes     | All modes             |
| Latitude        | Number | −90 to +90                                      | `null` (kept local)   |
| Longitude       | Number | −180 to +180                                    | `null` (kept local)   |
| Num Departures² | Number | Clamped to `SETTINGS_LIMITS` (1–100)            | `null` (kept local)   |
| Fetch Interval² | Number | Clamped to `SETTINGS_LIMITS` (20–600 seconds)   | `null` (kept local)   |
| Text Size²      | String | One of `tiny`/`small`/`medium`/`large`/`xlarge` | `null` (kept local)   |
| Language²       | String | 2–3 letter code, persisted via the i18n store   | `null` (kept local)   |

¹ Valid modes: `['bus', 'tram', 'metro', 'rail', 'water', 'coach']`
² Legacy formats only — the current 5-element format does not carry these.

The shared bounds live in `SETTINGS_LIMITS` (`src/config.js`) and are enforced by
the options panel, the storage loader, and this decoder alike.

## Behavior on Import

1. The visitor opens the shared URL (`?b=` or legacy `?board=`).
2. Settings are decoded and validated; present fields are applied to the board.
3. The settings are persisted to local storage.
4. The shared station is **not** added to favorites — the visitor saves it
   explicitly with the heart button.
5. The URL parameter is stripped (`history.replaceState`), so a hard reload does
   not re-import.

## Share Button Behavior

1. The user clicks the share button (top-left, next to the compass).
2. In a secure context with clipboard access, the URL is copied to the clipboard
   and the button briefly shows a success checkmark.
3. If the clipboard is unavailable or the write fails, a selectable URL box opens
   so the user can copy the link manually. The success checkmark is never shown
   when the copy did not happen.

## Browser Compatibility

- **Encoding:** `TextEncoder`/`TextDecoder` and `btoa`/`atob` are available in all
  modern browsers.
- **Clipboard API:** guarded by `navigator.clipboard` and `window.isSecureContext`
  checks, with the URL box as fallback.
- **No external dependencies:** pure vanilla JavaScript.
