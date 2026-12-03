// „Garten“ in the settings (PD-068): the garden style is chosen with a preview and kept for the device.
import { expect, test } from '@playwright/test'
import { axeViolations } from './support'

test('the garden style is chosen in the settings, previewed and kept after a reload', async ({ page }) => {
  await page.goto('/#/settings')
  const section = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Garten' }) })
  await section.scrollIntoViewIfNeeded()
  const preview = section.getByRole('application', { name: 'Beispielgarten 1 in der gewählten Darstellung' })
  await expect(preview).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })

  const bonsais = section.getByRole('group', { name: 'Bonsais' })
  await expect(bonsais.getByRole('button', { name: 'Immer gleich' })).toHaveAttribute('aria-pressed', 'true')
  await bonsais.getByRole('button', { name: 'Alle Formen' }).click()
  await section
    .getByRole('group', { name: 'Deko auf dem Boden' })
    .getByRole('button', { name: 'Sehr viel' })
    .click()
  await section.getByRole('button', { name: 'Anderes Beispiel' }).click()
  await expect(section.getByRole('application', { name: /^Beispielgarten 2/ })).toBeVisible()
  expect(await axeViolations(page)).toEqual([])
  await section.screenshot({ path: test.info().outputPath('garden-settings.png') })

  await page.reload()
  const again = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Garten' }) })
  await expect(
    again.getByRole('group', { name: 'Bonsais' }).getByRole('button', { name: 'Alle Formen' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    again.getByRole('group', { name: 'Deko auf dem Boden' }).getByRole('button', { name: 'Sehr viel' }),
  ).toHaveAttribute('aria-pressed', 'true')
})
