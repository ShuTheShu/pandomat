// Gate 5 of docs/specification/acceptance-criteria.md: without a mouse, a learner loads a level,
// edits the program, runs and debugs it and sees the result – on desktop, tablet and phone. Only the
// keyboard is used: Tab moves the focus (tabTo), Enter/Space activate, letters choose options.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { actionTile } from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024

/** Presses Tab until the element has the focus (as a keyboard user would). */
async function tabTo(page: Page, target: Locator, max = 400): Promise<void> {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return
    await page.keyboard.press('Tab')
  }
  throw new Error(`not reachable with Tab: ${target.toString()}`)
}

async function press(page: Page, target: Locator, key = 'Enter'): Promise<void> {
  await tabTo(page, target)
  await page.keyboard.press(key)
}

test('keyboard only: load a level, write the program, run, debug and see the result', async ({
  page,
  browserName,
}) => {
  // Closed <select> elements react to letters in Chromium and Firefox; WebKit on Windows opens a
  // popup instead. The keyboard flow is therefore checked in the Chromium projects (all viewports).
  test.skip(browserName !== 'chromium', 'select keyboard behaviour differs in WebKit/Firefox builds')
  test.setTimeout(120_000)
  await page.goto('/#/learn')
  await press(page, page.getByRole('button', { name: 'Hinweis ausblenden' }))

  // From the path map: the station of the level. Its test worlds and sensor were introduced in the
  // tutorial before it (tester feedback #14), so it has no introduction of its own and opens at once.
  await press(page, page.getByRole('link', { name: /^Level \d+: Vor dem Felsen anhalten/ }))
  await expect(page.getByRole('heading', { level: 1, name: 'Vor dem Felsen anhalten' })).toBeVisible()

  // Program: sensor "Felsen vorne" brings rule 1 (rock ahead, already -> Stopp) and rule 2 (free,
  // PD-046); rule 2 gets "Vorwärts" from „+ Aktion“ and stays in Zustand 1.
  if (narrow(page)) await press(page, page.getByRole('link', { name: 'Tabelle', exact: true }))
  await press(page, page.getByRole('checkbox', { name: 'Felsen vorne' }), 'Space')
  await expect(page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“')).toHaveValue('STOP')
  await press(page, page.getByRole('button', { name: 'Aktion für Regel 2 in „Zustand 1“', exact: true }))
  const palette = page.getByRole('group', { name: 'Aktion anhängen an Regel 2 in „Zustand 1“' })
  await press(page, palette.getByRole('button', { name: 'Vorwärts', exact: true }))
  await press(page, palette.getByRole('button', { name: 'Fertig', exact: true }))
  await expect(actionTile(page, 2, 'Zustand 1', 1, 'move')).toBeVisible()
  await tabTo(page, page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“'))
  await page.keyboard.press('z')
  await expect(page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“')).toHaveValue('s1')

  // Run the selected world and see the result.
  if (narrow(page)) await press(page, page.getByRole('link', { name: 'Aufgabe', exact: true }))
  await press(page, page.getByRole('button', { name: '„Hauptgarten“ testen' }))
  await expect(page.locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })

  // Debug: back to the start and two single steps, one step back.
  await press(page, page.locator('.level-stage').getByRole('button', { name: 'Zurücksetzen' }))
  if (narrow(page)) await press(page, page.getByRole('link', { name: 'Debugger', exact: true }))
  const step = page.getByRole('button', { name: 'Einzelschritt' })
  await press(page, step)
  await page.keyboard.press('Enter')
  await expect(page.locator('.debugger-info')).toContainText('2 von höchstens 80')
  await press(page, page.getByRole('button', { name: 'Schritt zurück' }))
  await expect(page.locator('.debugger-info')).toContainText('1 von höchstens 80')

  // All worlds: the level is completed.
  if (narrow(page)) await press(page, page.getByRole('link', { name: 'Aufgabe', exact: true }))
  await press(page, page.getByRole('button', { name: 'Alle Gärten testen (2 Gärten)' }))
  await expect(page.locator('.level-header')).toContainText('Abgeschlossen ✓')
})
