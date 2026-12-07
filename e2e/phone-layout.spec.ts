// No page is wider than the screen (PD-010). WebKit sizes some layouts by their content where
// Chromium does not: on the iPhone the start page and the settings were once wider than the screen
// and iOS zoomed them out (2026-12-06). The project „webkit-phone“ runs this spec, the other projects
// too.
import { expect, test } from '@playwright/test'

const PAGES = [
  '/',
  '/#/learn',
  '/#/book',
  '/#/create',
  '/#/projects',
  '/#/settings',
  '/#/sandbox/world',
  '/#/sandbox/table',
  '/#/sandbox/graph',
  '/#/sandbox/debugger',
  '/#/learn/L10-erste-schritte/intro',
  '/#/learn/L10-erste-schritte/task',
  '/#/learn/L70-bambus-luecke-bambus/task',
  '/#/learn/L87-bambus-dann-luecke/task',
  '/#/learn/L92-nur-bambus-als-muster/task',
  '/#/learn/L102-die-zustandstabelle/task',
  '/#/learn/L74-aus-mengen-werden-zustaende/task',
]

test('no page is wider than the screen', async ({ page }) => {
  for (const path of PAGES) {
    await page.goto(path)
    await expect(page.locator('main')).toBeVisible()
    // Wait until lazily loaded workspaces stand, then measure.
    await page.waitForLoadState('networkidle')
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow, `${path}: horizontal overflow`).toBeLessThanOrEqual(0)
  }
})
