import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: 'node',
            environment: 'node',
            include: [
              'src/core/**/*.test.ts',
              'src/simulation/**/*.test.ts',
              'src/persistence/**/*.test.ts',
              'src/i18n/**/*.test.ts',
              'src/render/**/*.test.ts',
              'src/app/**/*.test.ts',
              'tests/architecture/**/*.test.ts',
              'tests/i18n/**/*.test.ts',
              'tests/spec/**/*.test.ts',
              'tests/tools/**/*.test.ts',
              'tests/golden/**/*.test.ts',
            ],
          },
        },
        {
          extends: true,
          test: {
            name: 'dom',
            environment: 'jsdom',
            include: ['src/ui/**/*.test.tsx', 'src/state/**/*.test.ts', 'tests/integration/**/*.test.ts'],
            setupFiles: ['tests/setup-dom.ts'],
          },
        },
      ],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/app/main.tsx'],
        reporter: [['text', { skipFull: false }], 'html', 'json-summary'],
        // Hard gate for core and simulation (BOOTSTRAP, nonfunctional.md). persistence and state hold
        // the data-loss and import rules: ratchets a few points below the values measured on
        // 2026-11-28 (docs/testing.md). ui, render, platform and app run in the browser and are
        // covered by the E2E suite instead of a unit coverage number.
        thresholds: {
          'src/core/**': { statements: 90, branches: 90, functions: 90, lines: 90 },
          'src/simulation/**': { statements: 90, branches: 90, functions: 90, lines: 90 },
          'src/persistence/**': { statements: 95, branches: 88, functions: 92, lines: 95 },
          'src/state/**': { statements: 85, branches: 77, functions: 85, lines: 87 },
        },
      },
    },
  }),
)
