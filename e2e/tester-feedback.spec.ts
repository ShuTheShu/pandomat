// Tester feedback (ADR-045) in every browser/viewport project: sensors one after the other, less
// text in the table, "Zustand hinzufügen" below the states, "+ Neuer Zustand" as target, a smaller
// help later on, the dialog "Super, geschafft!", the demo, and one finger scrolling on touch.
import { expect, test, type Page } from '@playwright/test'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024
const L04 = 'L04-bluete-ablegen'

test('the first program levels offer no sensor; sensors come one after the other', async ({ page }) => {
  await page.goto(`/#/learn/${L04}/table`)
  await expect(page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Aktive Sensoren von „Zustand 1“' })).toHaveCount(0)
  await page.goto('/#/learn/L48-anleitung-bis-zum-felsen/table')
  const picker = page.getByRole('group', { name: 'Aktive Sensoren von „Zustand 1“' })
  await expect(picker.getByRole('checkbox')).toHaveCount(1)
  await expect(picker.getByRole('checkbox', { name: 'Felsen vorne' })).toBeVisible()
  await page.goto('/#/learn/L02-eine-bluete/table')
  await expect(picker.getByRole('checkbox')).toHaveCount(2)
  // „Der versteckte Bambus“ withholds „Auf Bambus“ (tester feedback #20, ADR-105).
  await page.goto('/#/learn/L20-versteckte-bluete/table')
  await expect(picker.getByRole('checkbox')).toHaveCount(2)
  await expect(picker.getByRole('checkbox', { name: 'Bonsai vorne' })).toBeVisible()
  await expect(picker.getByRole('checkbox', { name: 'Auf Bambus' })).toHaveCount(0)
  // The sandbox keeps every sensor.
  await page.goto('/#/sandbox/table')
  await expect(picker.getByRole('checkbox', { name: 'Felsen rechts' })).toBeVisible()
})

test('the table: "Zustand hinzufügen" below the states, "+ Neuer Zustand" as target, few words', async ({
  page,
}) => {
  await page.goto(`/#/learn/${L04}/table`)
  await expect(page.getByText('Noch keine Regel.')).toBeVisible()
  await expect(page.getByText(/Lies jede Zeile als Satz/)).toHaveCount(0)
  const addState = page.getByRole('button', { name: 'Zustand hinzufügen' })
  const lastState = page.locator('.state-section').last()
  expect((await addState.boundingBox())?.y ?? 0).toBeGreaterThan(
    (await lastState.boundingBox())?.y ?? Infinity,
  )
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption({ label: '+ Neuer Zustand' })
  await expect(page.getByRole('textbox', { name: 'Name von „Zustand 2“' })).toBeVisible()
  await expect(page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“')).toHaveValue('s2')
})

test('"Hilfe" is large in the first program levels and small later', async ({ page }) => {
  const explained = /Weißt du nicht weiter\? Hier bekommst du die Aufgabe in anderen Worten/
  await page.goto('/#/learn/L05-bonsai-schieben/task')
  await expect(page.getByText(explained)).toBeVisible()
  await page.goto('/#/learn/L15-drei-schritte/task')
  await expect(page.getByRole('button', { name: 'Hilfe', exact: true })).toBeVisible()
  await expect(page.locator('.guide-request.is-compact')).toHaveCount(1)
  await expect(page.getByText(explained)).toHaveCount(0)
})

test('"Super, geschafft!" leads to the next level', async ({ page }) => {
  await page.goto(`/#/learn/${L04}/table`)
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  await page.getByLabel('Aktion von Regel 1 in „Zustand 1“').selectOption('placeBlossom')
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption('STOP')
  if (narrow(page)) await page.goto(`/#/learn/${L04}/task`)
  await page.locator('.level-stage').getByLabel('Tempo').selectOption('max')
  await page.getByRole('button', { name: '„Hauptgarten“ testen' }).click()
  await expect(page.locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })
  // „Bambus pflanzen“ has one world (tester feedback #14): passing it completes the level.
  const dialog = page.getByRole('dialog', { name: 'Super, geschafft!' })
  const next = dialog.getByRole('link', { name: 'Weiter mit „Bonsai schieben“' })
  await expect(next).toBeFocused()
  await next.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Bonsai schieben' })).toBeVisible()
  // An already completed level does not celebrate again.
  await page.goto(`/#/learn/${L04}/task`)
  await expect(page.getByRole('heading', { level: 1, name: 'Bambus pflanzen' })).toBeVisible()
  await expect(dialog).toHaveCount(0)
})

test('the demo builds and tests the program by itself; the own program stays empty', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`/#/learn/${L04}/task`)
  const guide = page.getByRole('region', { name: /^(Hilfe|Vorführung: So geht es)$/ })
  await guide.getByRole('button', { name: 'Vorführung ansehen' }).click()
  await expect(page.getByRole('heading', { name: 'Vorführung: So geht es' })).toBeVisible()
  await expect(
    page.getByText('Fertig! So baut man das Programm. Jetzt bist du dran: Bau dasselbe Programm selbst.'),
  ).toBeVisible({ timeout: 60_000 })
  await expect(page.getByLabel('Aktion von Regel 1 in „Zustand 1“')).toHaveCount(narrow(page) ? 0 : 1)
  // The way on is below the world, where the learner watched the test, and has the focus (ADR-102).
  const yourTurn = page.getByRole('button', { name: 'Jetzt selbst probieren' })
  await expect(yourTurn).toBeFocused()
  await expect(yourTurn).toBeInViewport()
  const world = await page.locator('.level-stage').boundingBox()
  expect((await yourTurn.boundingBox())?.y ?? 0).toBeGreaterThan(world?.y ?? Infinity)
  await expect(
    page.getByText('Die Vorführung ist fertig. Unter dem Garten geht es für dich weiter.'),
  ).toBeVisible()
  await yourTurn.click()
  // Phones continue in the table, where the program is built.
  if (narrow(page)) await expect(page).toHaveURL(/\/table$/)
  await page.goto(`/#/learn/${L04}/table`)
  await expect(page.getByLabel('Aktion von Regel 1 in „Zustand 1“')).toHaveCount(0)
  await page.goto('/#/learn')
  await expect(page.getByText(/von 63 Leveln abgeschlossen/)).toHaveText(/^0 von 63/)
})

test('touch: one finger on the world scrolls the page and leaves the world in place', async ({ page }) => {
  test.skip(
    test.info().project.name !== 'chromium-phone',
    'touch gestures through the Chromium DevTools protocol',
  )
  const cdp = await page.context().newCDPSession(page)
  await page.goto('/#/learn/L01-vor-dem-felsen/task')
  const canvas = page.locator('.level-stage .world-canvas')
  await expect(canvas).toHaveAttribute('data-ready', 'true')
  await page.evaluate(() => {
    window.scrollTo(0, 300)
  })
  const box = await canvas.boundingBox()
  if (box === null) throw new Error('no world')
  const origin = await canvas.getAttribute('data-origin-y')
  const x = box.x + box.width / 2
  const y = box.y + box.height * 0.7
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 1; i <= 10; i++)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 15 * i }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(350)
  expect(await canvas.getAttribute('data-origin-y')).toBe(origin)
})
