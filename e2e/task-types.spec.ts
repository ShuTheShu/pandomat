// Further task types (PD-034): predict, fix, complete, build on it and compare, in every browser and
// viewport project, with axe on every new view.
import { expect, test, type Page } from '@playwright/test'
import { axeViolations, cellCenter, clickCell, clearDockEdge, stayAfterCompletion } from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024

async function openLevel(page: Page, id: string, view: 'task' | 'table' = 'task'): Promise<void> {
  await page.goto(`/#/learn/${id}/${view}`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

async function expectAccessible(page: Page, label: string): Promise<void> {
  await page.waitForLoadState('networkidle')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${label}: horizontal overflow`).toBeLessThanOrEqual(1)
  // At the top of the page: axe's target-size rule counts a control that scrolled under the sticky
  // view tabs as overlapping them. Since the task stands above the world (ADR-102), its buttons are
  // the ones that end up there after working further down.
  await page.evaluate(() => {
    window.scrollTo(0, 0)
  })
  // A long word list can reach under the debugger dock even there; users scroll it free.
  await clearDockEdge(page)
  expect(await axeViolations(page, label)).toEqual([])
}

test('„Was passiert?“: all answers first, one „Prüfen“, then the run (PD-036)', async ({ page }) => {
  await openLevel(page, 'L55-hoert-er-auf')
  const card = page.getByRole('region', { name: 'Deine Vorhersage' })
  await expect(card).toBeVisible()
  const check = card.getByRole('button', { name: 'Prüfen' })
  await expect(check).toBeDisabled()
  await expect(card.getByText('Noch 3 Fragen ohne Antwort.')).toBeVisible()
  // No coordinates: neither selects nor numbers on the card.
  await expect(card.getByRole('combobox')).toHaveCount(0)
  // Before „Prüfen“ there is no run and no debugger.
  if (!narrow(page)) await expect(page.locator('.debugger.is-dock')).toHaveCount(0)
  await expectAccessible(page, 'predict card')

  const canvas = page.getByRole('application', { name: /^Garten für Frage 1/ })
  await canvas.and(page.locator('[data-ready="true"]')).waitFor({ timeout: 30_000 })
  await expect(page.getByText('Tippe auf ein Feld. Das ist deine Antwort auf Frage 1.')).toBeVisible()

  // Question 1 by keyboard: the button moves the focus to the world, arrows and Enter choose.
  const q1 = card.getByRole('group', { name: 'Auf welchem Feld steht der Panda am Ende in „Hauptgarten“?' })
  await q1.getByRole('button', { name: 'Feld im Garten wählen' }).click()
  await expect(canvas).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(q1.getByText('Gewählt. Das Feld ist im Garten markiert.')).toBeVisible()

  // Question 2 is about another world: working on it shows that world, a tap there answers it.
  const q2 = card.getByRole('group', { name: 'Auf welchem Feld steht der Panda am Ende in „Testgarten 2“?' })
  await q2.getByRole('button', { name: 'Feld im Garten wählen' }).click()
  await expect(page.getByRole('tab', { name: /Testgarten 2/ })).toHaveAttribute('aria-selected', 'true')
  const canvas2 = page.getByRole('application', { name: /^Garten für Frage 2/ })
  const target = await cellCenter(canvas2, 3, 1)
  if (narrow(page)) await page.touchscreen.tap(target.x, target.y)
  else await page.mouse.click(target.x, target.y)
  await expect(q2.getByText('Gewählt. Das Feld ist im Garten markiert.')).toBeVisible()
  await expect(q1.getByText('Gewählt. Das Feld ist im Garten markiert.')).toBeVisible()

  await card.getByRole('radio', { name: 'Er hört nie auf.' }).check()
  await expect(check).toBeEnabled()
  await check.click()
  // One answer is wrong: the card says which, but not the right cell; the run is shown now.
  await expect(card.getByRole('status')).toContainText('2 von 3 Antworten richtig.')
  await expect(q1.locator('xpath=..').getByText('Noch nicht richtig.')).toBeVisible()
  await expect(card.getByText(/Richtig ist/)).toHaveCount(0)
  if (!narrow(page)) await expect(page.locator('.debugger.is-dock')).toHaveCount(1)
  // The run of the shown world plays; stopped, it can be watched again.
  const bar = page.getByRole('group', { name: 'Testgarten prüfen' })
  await bar.getByRole('button', { name: 'Stopp' }).click()
  await bar.getByRole('button', { name: 'Zurücksetzen' }).click()
  await expect(bar.getByRole('button', { name: 'Lauf ansehen' })).toBeVisible()
  await expectAccessible(page, 'predict card checked')

  // Retry the wrong one with a click on the world, check again: everything right.
  await q1.getByRole('button', { name: 'Feld im Garten wählen' }).click()
  await clickCell(page, page.getByRole('application', { name: /^Garten für Frage 1/ }), 2, 1)
  await check.click()
  await stayAfterCompletion(page)
  await expect(card.getByRole('status')).toContainText('Alles richtig!')
  await expect(page.getByText('3 von 3 Fragen richtig')).toBeVisible()
})

test('„Was passiert?“: the facing is a screen direction with an arrow (PD-036)', async ({ page }) => {
  await openLevel(page, 'L54-was-passiert')
  const facing = page.getByRole('group', { name: /^Wohin schaut der Panda am Ende/ })
  for (const name of ['nach oben', 'nach rechts', 'nach unten', 'nach links'])
    await expect(facing.getByRole('radio', { name })).toBeVisible()
  await expect(page.getByText(/Norden|Osten|Süden|Westen/)).toHaveCount(0)
})

test('„Was passiert?“: „Ich weiß es nicht – zeig es mir“ plays the run without an answer', async ({
  page,
}) => {
  await openLevel(page, 'L54-was-passiert')
  await page.getByRole('button', { name: 'Ich weiß es nicht – zeig es mir' }).click()
  await expect(page.getByText('Schau dem Panda zu. Dann gib deine Antworten.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ich weiß es nicht – zeig es mir' })).toHaveCount(0)
})

test('„Finde den Fehler“ and „Ergänze das Programm“ start with a given program', async ({ page }) => {
  await openLevel(page, 'L56-loch-in-der-reihe')
  await expect(page.getByText('Dieses Programm hat einen Fehler. Finde ihn und repariere ihn!')).toBeVisible()

  await openLevel(page, 'L57-ergaenze-bonsai')
  await expect(page.getByText('Ein Teil des Programms fehlt noch. Ergänze ihn!')).toBeVisible()
  if (narrow(page)) await openLevel(page, 'L57-ergaenze-bonsai', 'table')
  // The locked state shows a lock and the word „gesperrt“, never a disabled control.
  await expect(page.getByText('gesperrt', { exact: true }).first()).toBeVisible()
  await expectAccessible(page, 'locked program')
})

test('„Baue weiter“ without a program of the previous level starts with the example program', async ({
  page,
}) => {
  await openLevel(page, 'L62-ungerade-viele')
  await expect(page.getByText(/Dein Programm aus „Gerade viele Bambusse“ fehlt noch/)).toBeVisible()
  await expect(page.getByText('Ändern darfst du: Ja-Zustände.')).toBeVisible()
  await page.getByRole('button', { name: 'Mit dem Beispielprogramm neu beginnen' }).click()
  await page.getByRole('button', { name: 'Ja, neu beginnen' }).click()
  await expect(page.getByText(/Dein Programm aus „Gerade viele Bambusse“ fehlt noch/)).toBeVisible()
  await expectAccessible(page, 'continue banner')
})

test('„Gleich oder verschieden?“: a wrong claim gets a length hint, a word that tells them apart wins', async ({
  page,
}) => {
  await openLevel(page, 'L63-gleich-oder-verschieden')
  const pane = page.getByRole('region', { name: 'Zwei Automaten vergleichen' })
  await pane.getByRole('button', { name: 'Sie sagen immer dasselbe' }).click()
  await expect(pane.getByText(/Es gibt ein Wort mit 3 Zeichen/)).toBeVisible()
  const symbols = pane.getByRole('group', { name: 'Zeichen anhängen' })
  for (let i = 0; i < 3; i++) await symbols.getByRole('button', { name: /Bambus/ }).click()
  await expect(pane.getByText(/^Mia sagt:/)).toBeVisible()
  await expect(pane.getByText(/^Ben sagt:/)).toBeVisible()
  await expectAccessible(page, 'distinguish pane')
  await pane.getByRole('button', { name: 'Bei diesem Wort sagen sie Verschiedenes' }).click()
  await stayAfterCompletion(page)
  await expect(pane.getByText('Richtig! Bei diesem Wort sagen die beiden Verschiedenes.')).toBeVisible()
})
