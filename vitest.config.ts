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
              'src/content/**/*.test.ts',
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
            include: [
              'src/ui/**/*.test.tsx',
              'src/state/**/*.test.ts',
              'src/platform/**/*.test.ts',
              'tests/integration/**/*.test.ts',
            ],
            setupFiles: ['tests/setup-dom.ts'],
          },
        },
      ],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/app/main.tsx', 'src/app/start.tsx'],
        reporter: [['text', { skipFull: false }], 'html', 'json-summary'],
        // Ratchets a few points below the values measured on 2026-11-29 (docs/testing.md): they stop
        // a silent drop and are raised when the measured values rise, never lowered to let a change
        // pass. The top-level numbers count every file (also those of the globs). render and app hold
        // the PixiJS renderer and the render lab, which need WebGL: the E2E suite covers them.
        thresholds: {
          statements: 92,
          branches: 89,
          functions: 95,
          lines: 92,
          'src/core/**': { statements: 97, branches: 95, functions: 98, lines: 97 },
          'src/simulation/**': { statements: 95, branches: 91, functions: 94, lines: 96 },
          'src/persistence/**': { statements: 96, branches: 90, functions: 95, lines: 97 },
          'src/state/**': { statements: 97, branches: 93, functions: 97, lines: 97 },
          'src/platform/**': { statements: 97, branches: 92, functions: 97, lines: 97 },
          'src/ui/**': { statements: 94, branches: 88, functions: 94, lines: 95 },
        },
      },
    },
  }),
)
