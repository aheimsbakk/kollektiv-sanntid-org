/**
 * footer-link.test.mjs — tests for the REAL src/ui/footer.js
 *
 * The previous version of this file read footer.js and config.js as text and
 * asserted on string fragments; it could never catch broken behavior. This
 * version calls createFooter()/updateFooterTranslations() through a minimal
 * DOM stub and asserts the rendered structure, link targets, and translated
 * text.
 *
 * Hermetic: no browser, no network. Globals are restored at the end.
 */
import assert from 'node:assert/strict';

console.log('Running footer-link.test.mjs');

// ── Save originals ────────────────────────────────────────────────────────────
// localStorage is deliberately NOT saved/restored: Node 26 exposes an
// experimental file-backed global, and reading it triggers a warning. The
// in-memory stub below stays installed — later suites overwrite it anyway.
const orig = {
  document: globalThis.document,
};

// ── Minimal DOM stub ──────────────────────────────────────────────────────────

function descendants(root) {
  const out = [];
  const walk = (el) => {
    for (const child of el.children || []) {
      out.push(child);
      walk(child);
    }
  };
  walk(root);
  return out;
}

function matchesSimple(el, sel) {
  if (sel.startsWith('.')) return (el.className || '').split(/\s+/).includes(sel.slice(1));
  return el.tag === sel;
}

function makeEl(tag) {
  const el = {
    tag,
    className: '',
    textContent: '',
    href: '',
    target: '',
    rel: '',
    tabIndex: 0,
    children: [],
    append(...nodes) {
      this.children.push(...nodes);
    },
    appendChild(node) {
      this.children.push(node);
      return node;
    },
    querySelector(sel) {
      // Supports '.class tag' (e.g. '.footer-data-line span') and simple forms
      const compound = sel.trim().match(/^\.([A-Za-z0-9_-]+)\s+([A-Za-z0-9_-]+)$/);
      if (compound) {
        const [, cls, innerTag] = compound;
        const host = descendants(this).find((d) => (d.className || '').split(/\s+/).includes(cls));
        if (!host) return null;
        return descendants(host).find((d) => d.tag === innerTag) || null;
      }
      return descendants(this).find((d) => matchesSimple(d, sel)) || null;
    },
  };
  return el;
}

globalThis.document = {
  createElement: makeEl,
};
globalThis.localStorage = {
  store: {},
  getItem(k) {
    return this.store[k] ?? null;
  },
  setItem(k, v) {
    this.store[k] = String(v);
  },
};

// ── Import the real modules under test ───────────────────────────────────────

const { createFooter, updateFooterTranslations } = await import('../src/ui/footer.js');
const { VERSION, DEFAULTS, UI_EMOJIS } = await import('../src/config.js');
const { t, setLanguage, getLanguage } = await import('../src/i18n.js');

const originalLanguage = getLanguage();

// ── Test 1: structure + data attribution link ────────────────────────────────
{
  const footer = createFooter();
  assert.equal(footer.className, 'app-footer');
  assert.equal(footer.children.length, 2, 'two footer lines');

  const [dataLine, versionLine] = footer.children;
  assert.equal(dataLine.className, 'footer-data-line');
  assert.equal(versionLine.className, 'footer-version-line');

  const dataSpan = dataLine.children[0];
  const enturLink = dataLine.children[1];
  assert.equal(dataSpan.textContent, `${t('dataFrom')} Entur `);
  assert.equal(enturLink.tag, 'a');
  assert.equal(enturLink.href, 'https://data.entur.no/');
  assert.equal(enturLink.target, '_blank');
  assert.equal(enturLink.rel, 'noopener noreferrer');
  assert.equal(enturLink.textContent, UI_EMOJIS.footerLink);
}

// ── Test 2: version line + GitHub link uses the configured URL ───────────────
{
  const footer = createFooter();
  const versionLine = footer.children[1];
  const versionSpan = versionLine.children[0];
  const ghLink = versionLine.children[1];

  assert.equal(versionSpan.textContent, `${t('version')} ${VERSION} `);
  assert.equal(
    ghLink.href,
    DEFAULTS.GITHUB_URL,
    'GitHub link must use DEFAULTS.GITHUB_URL (no divergent fallback)'
  );
  assert.ok(
    !ghLink.href.includes('aheimsbakk/departure'),
    'the removed fallback repo URL must not appear'
  );
  assert.equal(ghLink.rel, 'noopener noreferrer');
  assert.equal(ghLink.target, '_blank');
  assert.equal(ghLink.textContent, UI_EMOJIS.footerReadme);
}

// ── Test 3: translations update in place on language change ──────────────────
{
  const footer = createFooter();
  setLanguage('no');
  updateFooterTranslations(footer);

  const dataSpan = footer.querySelector('.footer-data-line span');
  const versionSpan = footer.querySelector('.footer-version-line span');
  assert.ok(dataSpan, 'data span findable via querySelector');
  assert.ok(versionSpan, 'version span findable via querySelector');
  assert.equal(dataSpan.textContent, 'Data fra Entur ');
  assert.equal(versionSpan.textContent, `Versjon ${VERSION} `);

  // querySelector inside updateFooterTranslations found the same nodes
  setLanguage(originalLanguage);
  updateFooterTranslations(footer);
  assert.equal(
    footer.querySelector('.footer-data-line span').textContent,
    `${t('dataFrom')} Entur `
  );
}

// ── Test 4: null footer is a no-op ───────────────────────────────────────────
{
  assert.doesNotThrow(() => updateFooterTranslations(null));
}

// ── Restore globals ───────────────────────────────────────────────────────────
setLanguage(originalLanguage);
globalThis.document = orig.document;

console.log('footer-link.test.mjs OK');
