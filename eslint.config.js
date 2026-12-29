import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.browser,
        ...globals.worker,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message: 'Zero-backend invariant forbids network fetch() in src/.',
        },
        {
          name: 'XMLHttpRequest',
          message: 'Zero-backend invariant forbids XMLHttpRequest in src/.',
        },
        {
          name: 'WebSocket',
          message: 'Zero-backend invariant forbids WebSocket in src/.',
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'navigator',
          property: 'sendBeacon',
          message: 'Zero-backend invariant forbids navigator.sendBeacon in src/.',
        },
        {
          object: 'window',
          property: 'fetch',
          message: 'Zero-backend invariant forbids window.fetch in src/.',
        },
        {
          object: 'globalThis',
          property: 'fetch',
          message: 'Zero-backend invariant forbids globalThis.fetch in src/.',
        },
        {
          property: 'innerHTML',
          message: 'Safety invariant forbids innerHTML in src/.',
        },
        {
          property: 'outerHTML',
          message: 'Safety invariant forbids outerHTML in src/.',
        },
        {
          object: 'document',
          property: 'write',
          message: 'Safety invariant forbids document.write in src/.',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
          message: 'Safety invariant forbids dangerouslySetInnerHTML in src/.',
        },
      ],
    },
  },
);
