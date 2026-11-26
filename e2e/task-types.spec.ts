// Further task types (PD-034): predict, fix, complete, build on it and compare, in every browser and
// viewport project, with axe on every new view.
import { expect, test, type Page } from '@playwright/test'
import { axeViolations, stayAfterCompletion } from './support'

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
  expect(await axeViolations(page, label)).toEqual([])
}

test('„Was passiert?“: answers by keyboard, checked with „Prüfen“, complete the level', async ({ page }) => {
  await openLevel(page, 'L55-hoert-er-auf')
  const card = page.getByRole('region', { name: /^Frage 1 von 3/ })
  await expect(card).toBeVisible()
  const check = page.getByRole('button', { name: 'Prüfen' })
  await expect(check).toBeDisabled()
  // A wrong cell first: feedback with the right answer, another try allowed.
  await page.getByRole('combobox', { name: 'Spalte' }).selectOption('0')
  await page.getByRole('combobox', { name: 'Zeile' }).selectOption('1')
  await check.click()
  await expect(page.getByText('Nicht ganz. Richtig ist: Feld (2 | 1).')).toBeVisible()
  await page.getByRole('combobox', { name: 'Spalte' }).selectOption('2')
  await check.click()
  await expect(page.getByText('Richtig!')).toBeVisible()
  await expectAccessible(page, 'predict question')

  await page.getByRole('button', { name: 'Nächste Frage' }).click()
  await page.getByRole('combobox', { name: 'Spalte' }).selectOption('3')
  await page.getByRole('combobox', { name: 'Zeile' }).selectOption('1')
  await check.click()
  await expect(page.getByText('Richtig!')).toBeVisible()

  await page.getByRole('button', { name: 'Nächste Frage' }).click()
  await page.getByRole('radio', { name: 'Er hört nie auf.' }).check()
  await check.click()
  await stayAfterCompletion(page)
  await expect(page.getByText('3 von 3 Fragen richtig')).toBeVisible()
})

test('„Was passiert?“: „Ich weiß es nicht – zeig es mir“ plays the run without an answer', async ({
  page,
}) => {
  await openLevel(page, 'L54-was-passiert')
  await page.getByRole('button', { name: 'Ich weiß es nicht – zeig es mir' }).click()
  await expect(page.getByText('Schau dem Panda zu. Dann gib deine Antwort.')).toBeVisible()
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
  await expect(page.getByText(/Dein Programm aus „Gerade viele Blüten“ fehlt noch/)).toBeVisible()
  await expect(page.getByText('Ändern darfst du: Ja-Zustände.')).toBeVisible()
  await page.getByRole('button', { name: 'Mit dem Beispielprogramm neu beginnen' }).click()
  await page.getByRole('button', { name: 'Ja, neu beginnen' }).click()
  await expect(page.getByText(/Dein Programm aus „Gerade viele Blüten“ fehlt noch/)).toBeVisible()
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
  for (let i = 0; i < 3; i++) await symbols.getByRole('button', { name: /Blüte/ }).click()
  await expect(pane.getByText(/^Mia sagt:/)).toBeVisible()
  await expect(pane.getByText(/^Ben sagt:/)).toBeVisible()
  await expectAccessible(page, 'distinguish pane')
  await pane.getByRole('button', { name: 'Bei diesem Wort sagen sie Verschiedenes' }).click()
  await stayAfterCompletion(page)
  await expect(pane.getByText('Richtig! Bei diesem Wort sagen die beiden Verschiedenes.')).toBeVisible()
})
