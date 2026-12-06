import { defineConfig, devices } from '@playwright/test'

// PLAYWRIGHT_PORT lets parallel checkouts (git worktrees) test side by side without sharing a server.
const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 4173)
const isCI = Boolean(process.env.CI)

// Viewports and browsers per PD-010.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'de-DE',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'chromium-tablet-landscape',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1024, height: 768 }, hasTouch: true },
    },
    {
      name: 'chromium-tablet-portrait',
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 }, hasTouch: true },
    },
    {
      name: 'chromium-phone',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 360, height: 800 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'firefox-desktop',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } },
      // Several parallel Firefox instances crashed the content process at random during axe runs
      // (on new and existing pages alike); one worker reduces this. The remaining rare crashes
      // ("Page crashed" inside axe, about 1 in 6 runs of one test) get one retry; Playwright reports
      // such tests as flaky, so they stay visible (progress.md, M5/M6).
      workers: 1,
      retries: 1,
    },
    {
      name: 'webkit-desktop',
      use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } },
    },
    {
      // iPhone layout in WebKit (2026-12-06): Chromium at phone size did not show that the start
      // page was wider than an iPhone. Only the layout spec; the full suite stays at six projects.
      name: 'webkit-phone',
      use: { ...devices['iPhone 13'] },
      testMatch: /phone-layout\.spec\.ts/,
    },
  ],
  expect: {
    // Baselines are platform-specific (file names carry the OS); small tolerance for GPU rasterisation.
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled', caret: 'hide' },
  },
  webServer: {
    // The production build plus the test-only render lab page (visual regression fixtures).
    command: `pnpm schemas:build && pnpm exec vite build && pnpm exec vite preview --port ${String(PORT)}`,
    env: { PANDA_RENDER_LAB: '1' },
    url: `http://localhost:${PORT}`,
    // Never reuse a running server: a leftover preview once served a stale build and the tests
    // silently checked old code (M6). A busy port now fails loudly (strictPort in vite.config.ts).
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
