// Pandomat in English (PD-066, ADR-128): the start language follows the browser, the settings switch
// it for the device. The rest of the suite runs in German (playwright.config.ts: locale de-DE).
import { expect, test, type Page } from '@playwright/test'
import { axeViolations, mainNavLink } from './support'

function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

test.describe('in an English browser', () => {
  test.use({ locale: 'en-GB' })

  test('the app starts in English, levels and lessons included', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(await mainNavLink(page, 'Learn', 'Main navigation')).toBeVisible()

    await page.goto('/#/learn/L10-erste-schritte/task')
    await expect(page.getByRole('heading', { level: 1, name: 'First steps' })).toBeVisible()
    await expect(page.getByText('Hello, I’m the panda!', { exact: false }).first()).toBeVisible()
    expect(await axeViolations(page)).toEqual([])
    expect(errors).toEqual([])
  })
})

test('the settings switch the language for the device and back', async ({ page }) => {
  await page.goto('/#/settings')
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
  const english = page.getByRole('button', { name: 'English', exact: true })
  await english.scrollIntoViewIfNeeded()
  await english.click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1, name: 'Settings and help' })).toBeVisible()
  await expect(page.getByText('Active now: English')).toBeVisible()

  // The choice survives a reload; „Like the browser“ goes back to German in this German browser.
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.getByRole('button', { name: 'Like the browser' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
  await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen und Hilfe' })).toBeVisible()
})
