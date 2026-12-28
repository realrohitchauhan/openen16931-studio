import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const NETWORK_GLOBALS_MESSAGE =
  'Zero-backend invariant: network APIs are forbidden in src/. All processing must remain browser-local.'

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: NETWORK_GLOBALS_MESSAGE },
        { name: 'XMLHttpRequest', message: NETWORK_GLOBALS_MESSAGE },
        { name: 'WebSocket', message: NETWORK_GLOBALS_MESSAGE },
        { name: 'EventSource', message: NETWORK_GLOBALS_MESSAGE },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'fetch', message: NETWORK_GLOBALS_MESSAGE },
        { object: 'globalThis', property: 'fetch', message: NETWORK_GLOBALS_MESSAGE },
        { object: 'self', property: 'fetch', message: NETWORK_GLOBALS_MESSAGE },
        { object: 'window', property: 'XMLHttpRequest', message: NETWORK_GLOBALS_MESSAGE },
        { object: 'globalThis', property: 'XMLHttpRequest', message: NETWORK_GLOBALS_MESSAGE },
        { object: 'window', property: 'WebSocket', message: NETWORK_GLOBALS_MESSAGE },
        { object: 'globalThis', property: 'WebSocket', message: NETWORK_GLOBALS_MESSAGE },
        { object: 'window', property: 'EventSource', message: NETWORK_GLOBALS_MESSAGE },
        { object: 'globalThis', property: 'EventSource', message: NETWORK_GLOBALS_MESSAGE },
        { object: 'navigator', property: 'sendBeacon', message: NETWORK_GLOBALS_MESSAGE },
      ],
    },
  },
])
