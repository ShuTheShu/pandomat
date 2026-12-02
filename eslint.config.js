// ESLint flat config. Module boundaries follow ADR-019; the authoritative check is
// tests/architecture/module-boundaries.test.ts, these rules give early editor feedback.
import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const FRAMEWORKS = [
  'react',
  'react-dom',
  'react/*',
  'react-dom/*',
  'pixi.js',
  '@xyflow/*',
  'zustand',
  'zustand/*',
]
const PLATFORM = ['@capacitor/*', 'idb', 'ajv', 'ajv/*']
const NODE = ['node:*', 'fs', 'path', 'child_process', 'os']

const restrict = (patterns, message) => ({
  'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }],
})

export default defineConfig([
  globalIgnores([
    'dist',
    'release',
    'coverage',
    'playwright-report',
    'test-results',
    'android',
    '.venv',
    'node_modules',
    'src/persistence/generated',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.app.json', './tsconfig.test.json', './tsconfig.node.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSEnumDeclaration',
          message: 'Use string literal unions instead of enums (coding guidelines §2).',
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSEnumDeclaration',
          message: 'Use string literal unions instead of enums (coding guidelines §2).',
        },
        { selector: 'ExportDefaultDeclaration', message: 'Use named exports (coding guidelines §2).' },
      ],
    },
  },
  {
    files: ['src/**/*.tsx'],
    extends: [reactHooks.configs.flat['recommended-latest']],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['src/core/**/*.ts', 'src/simulation/**/*.ts'],
    rules: {
      ...restrict(
        [...FRAMEWORKS, ...PLATFORM, ...NODE],
        'core/simulation must stay pure and framework-free (ADR-002, ADR-019).',
      ),
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'No randomness in core/simulation (determinism).' },
        { object: 'Date', property: 'now', message: 'No clock access in core/simulation (determinism).' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'No DOM in core/simulation.' },
        { name: 'document', message: 'No DOM in core/simulation.' },
        { name: 'localStorage', message: 'No storage in core/simulation.' },
        { name: 'crypto', message: 'Hashing lives in persistence (ADR-020).' },
      ],
    },
  },
  {
    files: ['src/i18n/**/*.ts'],
    rules: restrict(
      [...FRAMEWORKS, ...PLATFORM, ...NODE],
      'i18n has no framework or platform dependencies (ADR-019, ADR-023).',
    ),
  },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: restrict(
      ['@capacitor/*', 'idb', 'ajv', 'ajv/*', 'pixi.js', ...NODE],
      'ui uses state/render, never platform, storage or Pixi directly (ADR-019).',
    ),
  },
  {
    files: ['src/render/**/*.ts'],
    rules: restrict(
      ['react', 'react-dom', '@xyflow/*', 'zustand', ...PLATFORM, ...NODE],
      'render only reads snapshots via PixiJS (ADR-008, ADR-019).',
    ),
  },
  {
    // Coding guidelines §2: non-null assertions are acceptable in tests only.
    files: ['**/*.test.{ts,tsx}', 'tests/**/*.ts', 'e2e/**/*.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    files: ['tests/**/*.{ts,tsx}', 'e2e/**/*.ts', '*.config.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{js,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node, ecmaVersion: 'latest', sourceType: 'module' },
  },
])
