// Share button component for sharing departure board configuration via URL.
// The URL codec lives in share-code.js; this module owns the button UI and
// re-exports the codec so existing callers keep working.
import { t } from '../i18n.js';
import { UI_EMOJIS } from '../config.js';
import { encodeSettings } from './share-code.js';

// Backward compatibility: the codec moved to share-code.js (pure, no DOM).
export { encodeSettings, decodeSettings } from './share-code.js';

/**
 * Create share button component
 * @param {Function} getSettings - Function that returns current settings object
 * @returns {Object} { button, showUrlBox }
 */
export function createShareButton(getSettings) {
  const button = document.createElement('button');
  button.className = 'header-btn share-button';
  button.setAttribute('aria-label', t('shareBoard'));
  button.title = t('shareBoard');
  button.textContent = UI_EMOJIS.share;

  // URL display box (fallback if clipboard fails)
  const urlBox = document.createElement('div');
  urlBox.className = 'share-url-box';
  urlBox.style.display = 'none';

  const urlBoxContent = document.createElement('div');
  urlBoxContent.className = 'share-url-content';

  const urlInput = document.createElement('input');
  urlInput.type = 'text';
  urlInput.readOnly = true;
  urlInput.className = 'share-url-input';

  const closeBtn = document.createElement('button');
  closeBtn.textContent = t('close');
  closeBtn.className = 'share-url-close';

  urlBoxContent.appendChild(urlInput);
  urlBoxContent.appendChild(closeBtn);
  urlBox.appendChild(urlBoxContent);

  closeBtn.addEventListener('click', () => {
    urlBox.style.display = 'none';
  });

  // Click outside to close
  urlBox.addEventListener('click', (e) => {
    if (e.target === urlBox) {
      urlBox.style.display = 'none';
    }
  });

  function showUrlBox(url) {
    urlInput.value = url;
    urlBox.style.display = 'flex';
    urlInput.select();
  }

  let _resetTimer = null;

  /**
   * Show a temporary warning on the button without blocking the JS thread.
   * The translated message goes to title/aria-label so the button stays
   * compact while the reason is still available to users and screen readers.
   */
  function showButtonError(msg) {
    clearTimeout(_resetTimer);
    button.textContent = '⚠️';
    button.title = msg;
    button.setAttribute('aria-label', msg);
    _resetTimer = setTimeout(() => {
      button.textContent = UI_EMOJIS.share;
      button.title = t('shareBoard');
      button.setAttribute('aria-label', t('shareBoard'));
    }, 2500);
  }

  button.addEventListener('click', async () => {
    const settings = getSettings();
    if (!settings || !settings.STATION_NAME || !settings.STOP_ID) {
      showButtonError(t('noStationToShare'));
      console.warn('[share-button] noStationToShare');
      return;
    }

    const encoded = encodeSettings(settings);
    if (!encoded) {
      showButtonError(t('shareFailed'));
      console.warn('[share-button] shareFailed — encodeSettings returned null');
      return;
    }

    const url = `${window.location.origin}${window.location.pathname}?b=${encoded}`;

    // Try to copy to clipboard. The fallback URL box is only skipped when the
    // write actually succeeded — showing the success checkmark after a failed
    // or unavailable clipboard would tell the user the link was copied when
    // it was not.
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch (e) {
      // Clipboard write is a best-effort operation; the URL box below is the
      // recovery path, so this is not fatal.
      console.warn('clipboard.writeText failed:', e);
    }

    if (!copied) {
      // Clipboard unavailable (insecure context, missing API) or write failed:
      // show the selectable URL so the user can copy it manually.
      showUrlBox(url);
      return;
    }

    // Show brief success indicator; reset any in-flight timer so repeated
    // clicks restart the 2-second window rather than stacking callbacks that
    // would restore to the wrong (already-success) emoji.
    clearTimeout(_resetTimer);
    button.textContent = UI_EMOJIS.shareSuccess;
    _resetTimer = setTimeout(() => {
      button.textContent = UI_EMOJIS.share;
    }, 2000);
  });

  return { button, urlBox, showUrlBox };
}
