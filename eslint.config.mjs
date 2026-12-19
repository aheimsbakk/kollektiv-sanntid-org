/**
 * eslint.config.mjs — ESLint flat config
 *
 * Linting is a local workflow step only: CI does not run it, and the deploy
 * publishes src/ alone, so no lint tooling ever reaches the deployed version.
 * Prettier owns formatting; this config covers correctness rules only.
 */
import js from '@eslint/js';
import globals from 'globals';

export default [
  // Scratch folder (gitignored): never lint temporary agent files.
  { ignores: ['tmp/**'] },

  js.configs.recommended,

  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
    },
  },
  {
    // theme-bootstrap.js loads as a classic <script>, not a module.
    files: ['src/theme-bootstrap.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: globals.browser,
    },
  },
  {
    // The service worker runs in worker scope: self, caches, clients.
    files: ['src/sw.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.serviceworker,
    },
  },
  {
    // Test suites run in Node but stub browser globals (document,
    // localStorage, fetch) on globalThis, so both sets are declared.
    files: ['tests/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
    },
  },
  {
    files: ['eslint.config.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.node,
    },
  },
];
