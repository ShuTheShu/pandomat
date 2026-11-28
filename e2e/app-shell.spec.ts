import { expect, test } from '@playwright/test'
import { axeViolations } from './support'

test('M1 shell renders the German start page without console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/')

  await expect(page).toHaveTitle('Pandomat')
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
  await expect(page.getByRole('heading', { level: 1, name: 'Pandomat' })).toBeVisible()
  await expect(page.getByRole('main')).toBeVisible()
  // On phones the links wait behind „Menü“ (PD-059).
  const toggle = page.getByRole('button', { name: 'Menü' })
  if (await toggle.isVisible()) await toggle.click()
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('link')).toHaveCount(7)
  expect(errors).toEqual([])
})

test('PD-010 start page has no serious or critical axe violations', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('main')).toBeVisible()
  expect(await axeViolations(page)).toEqual([])
})

test('layout does not overflow horizontally', async ({ page }) => {
  await page.goto('/')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
