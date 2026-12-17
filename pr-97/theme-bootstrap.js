/**
 * theme-bootstrap.js — pre-paint theme bootstrap
 *
 * Runs as a classic (non-module) script in <head>, before any stylesheet
 * renders. It applies the stored or system theme to <html> so the first paint
 * already uses the right colors.
 *
 * Why an external file instead of an inline <script>:
 *   The page's Content-Security-Policy allows scripts only from 'self'. An
 *   inline script would need a SHA-256 hash allowlist entry that must be
 *   regenerated on every edit — a silent production failure mode (the browser
 *   blocks the script and the theme flashes wrong). As a same-origin external
 *   file it needs no hash at all. tests/csp-policy.test.mjs rejects inline
 *   <script> elements to keep this invariant.
 *
 * Why a classic script and not type="module":
 *   Module scripts are deferred until after HTML parsing. This bootstrap must
 *   block the parser so the theme class and background color are set before
 *   the first paint; deferring it would cause a visible theme flash.
 */
(function () {
  // localStorage can throw in private browsing or locked-down webviews. Fall
  // back to the OS preference instead of dying mid-bootstrap — the same guard
  // pattern as getTheme() in src/ui/theme-toggle.js.
  var stored = null;
  try {
    stored = localStorage.getItem('kollektiv-theme');
  } catch (err) {
    console.warn('[theme-bootstrap] storage unavailable, following OS preference', err);
  }

  var isLight;
  if (stored === 'light') {
    isLight = true;
  } else if (stored === 'dark') {
    isLight = false;
  } else {
    // auto / unset / invalid — follow OS
    isLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  }
  var color = isLight ? '#f5f7fa' : '#0b0f1a';
  var metas;

  // Apply theme class before CSS renders so --bg-solid resolves correctly.
  if (isLight) document.documentElement.classList.add('theme-light');

  // Force background-color directly on <html> so Chrome mobile's compositor
  // uses it for the gap behind the retracting address bar. CSS custom
  // properties via class toggling are not always re-evaluated for that area.
  document.documentElement.style.backgroundColor = color;

  // Collapse the two media-query theme-color metas into one unconditional
  // tag when the user has an explicit (non-auto) preference.
  if (stored === 'light' || stored === 'dark') {
    metas = document.querySelectorAll('meta[name="theme-color"]');
    if (metas[1]) metas[1].remove();
    if (metas[0]) {
      metas[0].removeAttribute('media');
      metas[0].content = color;
    }
  }
})();
