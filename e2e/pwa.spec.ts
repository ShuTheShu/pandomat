// PWA and Content Security Policy (ADR-026, security-and-recovery.md, acceptance criterion 7).
import { expect, test, type Page } from '@playwright/test'

/** Records CSP violations from the very first script on. */
async function watchCsp(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] }
    w.__csp = []
    document.addEventListener('securitypolicyviolation', (e) => {
      w.__csp.push(`${e.violatedDirective}: ${e.blockedURI}`)
    })
  })
  return () => page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)
}

test('the web build sets a CSP without unsafe-eval and no page violates it', async ({ page }) => {
  const violations = await watchCsp(page)
  await page.goto('/')
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(csp).toContain("script-src 'self'")
  expect(csp).not.toContain('unsafe-eval')
  expect(await violations()).toEqual([])

  // WebGL world (PixiJS), program graph (React Flow), learn mode, settings.
  await page.goto('/#/sandbox/world')
  await expect(page.locator('[data-ready="true"]').first()).toBeVisible({ timeout: 30_000 })
  await page.goto('/#/sandbox/graph')
  await expect(page.locator('.react-flow__node').first()).toBeVisible()
  await page.goto('/#/learn/L01-vor-dem-felsen')
  await expect(page.locator('.level-stage [data-ready="true"]')).toBeVisible({ timeout: 30_000 })
  await page.goto('/#/settings')
  await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen und Hilfe' })).toBeVisible()
  expect(await violations()).toEqual([])
})

test('after the first visit the app works without network (acceptance criterion 7)', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Panda Garden' })).toBeAttached()
  // The service worker installs, precaches the app and controls the page (clientsClaim).
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), { timeout: 20_000 })
    .toBe(true)
  await page.goto('/#/settings')
  await expect(page.getByText('jetzt auch ohne Internet')).toBeVisible()

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen und Hilfe' })).toBeVisible()
  // Lazily loaded workspaces come from the precache, too.
  await page.goto('/#/learn/L01-vor-dem-felsen')
  await expect(page.locator('.level-stage [data-ready="true"]')).toBeVisible({ timeout: 30_000 })
  await page.goto('/#/sandbox/graph')
  await expect(page.locator('.react-flow__node').first()).toBeVisible()
  await context.setOffline(false)
})
