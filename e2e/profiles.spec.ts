// Local profiles and "Lernpfad zurücksetzen" (PD-014, ADR-042) in every browser/viewport project.
import { expect, test, type Page } from '@playwright/test'
import { appendAction } from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024

/** Completes the first program level ("Bambus pflanzen": one rule, place a blossom, stop). */
async function solveFirstProgramLevel(page: Page): Promise<void> {
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  await appendAction(page, 1, 'Zustand 1', 'placeBlossom')
  if (narrow(page)) await page.goto('/#/learn/L04-bluete-ablegen/task')
  await page.locator('.test-button').click()
  await expect(page.locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })
  // One world (tester feedback #14): passing it completes the level.
  await expect(page.getByText('Level geschafft!')).toBeVisible()
}

const pathProgress = (page: Page) => page.getByText(/von 63 Leveln abgeschlossen/)

test('"Lernpfad zurücksetzen" starts the path again and keeps the sandbox', async ({ page }) => {
  await solveFirstProgramLevel(page)
  await page.goto('/#/learn')
  await expect(pathProgress(page)).toHaveText(/^1 von 63/)
  await page.goto('/#/settings')
  await page.getByRole('button', { name: 'Lernpfad zurücksetzen' }).click()
  await expect(page.getByText(/Wirklich zurücksetzen\?/)).toBeVisible()
  await page.getByRole('button', { name: 'Ja, Lernpfad zurücksetzen' }).click()
  await expect(page.getByText('Der Lernpfad ist zurückgesetzt.', { exact: false })).toBeVisible()
  await page.goto('/#/learn')
  await expect(pathProgress(page)).toHaveText(/^0 von 63/)
  // The level program is gone as well: a new one, whose rule has no action yet (PD-046).
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  await expect(page.getByLabel('Aktion von Regel 1 in „Zustand 1“')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Aktion für Regel 1 in „Zustand 1“', exact: true }),
  ).toBeVisible()
  // Survives a reload: the records were deleted from the database.
  await page.reload()
  await page.goto('/#/learn')
  await expect(pathProgress(page)).toHaveText(/^0 von 63/)
})

test('profiles keep separate learning paths and can be switched', async ({ page }) => {
  await solveFirstProgramLevel(page)
  await page.goto('/#/settings')
  await page.getByLabel('Name für ein neues Profil').fill('Lena')
  await page.getByRole('button', { name: 'Profil anlegen' }).click()
  await page.getByRole('button', { name: 'Zu „Lena“ wechseln' }).click()
  await expect(page.getByText('Profil: Lena')).toBeVisible()
  await page.goto('/#/learn')
  await expect(pathProgress(page)).toHaveText(/^0 von 63/)
  // Back to the first profile: its progress is still there.
  await page.goto('/#/settings')
  await page.getByRole('button', { name: 'Zu „Mein Profil“ wechseln' }).click()
  await expect(page.getByText('Profil: Mein Profil')).toBeVisible()
  await page.goto('/#/learn')
  await expect(pathProgress(page)).toHaveText(/^1 von 63/)
  // Lena can be renamed and deleted from another profile.
  await page.goto('/#/settings')
  await page.getByRole('button', { name: '„Lena“ löschen' }).click()
  await page.getByRole('button', { name: 'Ja, „Lena“ löschen' }).click()
  await expect(page.getByRole('button', { name: 'Zu „Lena“ wechseln' })).toHaveCount(0)
  await expect(page.getByText('Profil: Mein Profil')).toHaveCount(0)
})
