// Tester feedback on the learn flow (PD-035, ADR-102) in every browser/viewport project: pictures of
// buttons are pictures, introductions and tasks are named apart, a new page starts at the top, the
// task stands above the world, guide levels can be tried alone with the guide hidden, the step text
// stands beside the element on tablets, and the completion dialog shows the main path first and a
// branching bonus level as an optional offer.
import { expect, test, type Page } from '@playwright/test'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024
const scrollY = (page: Page) => page.evaluate(() => window.scrollY)

test('the buttons in an introduction are pictures, captioned as such (ADR-102)', async ({ page }) => {
  await page.goto('/#/learn/L10-erste-schritte/intro')
  const pictures = page.getByRole('figure', { name: 'So sehen die Knöpfe aus. Hier sind es nur Bilder.' })
  await expect(pictures).toHaveCount(2)
  const finish = pictures.filter({ hasText: '„Fertig – Panda hält an“' })
  await expect(finish).toBeVisible()
  // Nothing in the pictures can be pressed, the green "Fertig" included.
  await expect(finish.getByRole('button')).toHaveCount(0)
  await expect(pictures.first().getByRole('button')).toHaveCount(0)
})

test('introductions and tasks are named apart: on the page and in the key of the map', async ({ page }) => {
  await page.goto('/#/learn')
  const key = page.getByRole('list', { name: 'Zeichenerklärung' })
  await expect(key.getByRole('listitem')).toHaveText([
    'Einführung: lesen und ausprobieren, nichts wird geprüft',
    '1Level: eine Aufgabe lösen und prüfen lassen',
    'Knobel-Level: freiwillig und schwerer',
  ])
  await page.goto('/#/learn/L10-erste-schritte/intro')
  await expect(page.getByText('Lesen und ausprobieren – hier wird nichts geprüft.')).toBeVisible()
  await page.goto('/#/learn/L10-erste-schritte/task')
  await expect(page.getByText('Aufgabe · Level 1', { exact: true })).toBeVisible()
  await page.goto('/#/learn/L18-luecken-fuellen/task')
  await expect(page.getByText('Knobel-Aufgabe · freiwillig und schwerer', { exact: true })).toBeVisible()
})

test('a new page starts at the top; the views of a level keep the scroll position on wide screens', async ({
  page,
}) => {
  await page.goto('/#/learn')
  await page.getByRole('button', { name: 'Hinweis ausblenden' }).click()
  // A station far down the map.
  const station = page.getByRole('link', { name: /^Knobel Lücken füllen\s*,/ })
  await station.scrollIntoViewIfNeeded()
  expect(await scrollY(page)).toBeGreaterThan(300)
  await station.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lücken füllen' })).toBeVisible()
  await expect.poll(() => scrollY(page)).toBe(0)

  // From the end of an introduction into its level.
  await page.goto('/#/learn/L03-zwei-blueten/intro')
  const self = page.getByRole('link', { name: 'Ich probiere es gleich selbst' })
  await self.scrollIntoViewIfNeeded()
  expect(await scrollY(page)).toBeGreaterThan(300)
  await self.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mehrere Blüten' })).toBeVisible()
  await expect.poll(() => scrollY(page)).toBe(0)

  if (!narrow(page)) {
    // Table and graph are one page on wide screens: switching keeps the position.
    await page.goto('/#/learn/L03-zwei-blueten/table')
    await page.evaluate(() => {
      window.scrollTo(0, 200)
    })
    await expect.poll(() => scrollY(page)).toBe(200)
    await page.getByRole('link', { name: 'Graph', exact: true }).click()
    await expect(page.getByRole('link', { name: 'Graph', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(await scrollY(page)).toBe(200)
  }
})

test('the task stands above the world in every level and on every screen', async ({ page }) => {
  for (const id of ['L10-erste-schritte', 'L04-bluete-ablegen']) {
    await page.goto(`/#/learn/${id}/task`)
    const task = page.getByRole('region', { name: 'Aufgabe', exact: true })
    const world = page.locator('.level-stage')
    await expect(task).toBeVisible()
    await expect(world).toBeVisible()
    const taskBox = await task.boundingBox()
    const worldBox = await world.boundingBox()
    expect(taskBox?.y ?? Infinity, id).toBeLessThan(worldBox?.y ?? 0)
    // The panda's line belongs to the task.
    await expect(task.locator('.panda-says')).toBeVisible()
  }
})

test('a guide level can be tried alone; the guide can be hidden and shown again', async ({ page }) => {
  await page.goto('/#/learn/L47-anleitung-zwei-schritte/intro')
  const ways = page.locator('.lesson-actions')
  await expect(ways.getByRole('link', { name: "Los geht's mit der Anleitung" })).toBeVisible()
  await expect(ways.getByText(/Die Vorführung und die Anleitung sind freiwillig/)).toBeVisible()
  await ways.getByRole('link', { name: 'Ich probiere es gleich selbst' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Anleitung: Zwei Schritte' })).toBeVisible()
  const guide = page.getByRole('region', { name: 'Anleitung: Schritt für Schritt' })
  await expect(guide).toHaveCount(0)
  await expect(page.locator('.guide-ring')).toHaveCount(0)

  // „Anleitung zeigen“ brings it back, „Anleitung ausblenden“ hides it again.
  await page.getByRole('button', { name: 'Anleitung zeigen' }).click()
  await expect(guide.getByText('Schritt 1 von 6')).toBeVisible()
  await guide.getByRole('button', { name: 'Anleitung ausblenden' }).click()
  await expect(guide).toHaveCount(0)

  // Hidden, the next step is still in „Hilfe“.
  await page.getByRole('button', { name: 'Hilfe', exact: true }).click()
  await page.getByRole('button', { name: 'Ich komme gar nicht weiter' }).click()
  await expect(page.getByRole('region', { name: 'Hilfe', exact: true }).locator('.guide-text')).toBeVisible()

  // „Los geht's mit der Anleitung“ shows the guide again after it was hidden.
  await page.goto('/#/learn/L47-anleitung-zwei-schritte/intro')
  await page.getByRole('link', { name: "Los geht's mit der Anleitung" }).click()
  await expect(guide.getByText('Schritt 1 von 6')).toBeVisible()
})

test('from tablet width the step text stands beside the element, not across the screen', async ({ page }) => {
  const width = page.viewportSize()?.width ?? 0
  await page.goto('/#/learn/L47-anleitung-zwei-schritte/table')
  const guide = page.getByRole('region', { name: 'Anleitung: Schritt für Schritt' })
  await guide.getByRole('button', { name: 'Weiter' }).click()
  const pointer = page.locator('.guide-pointer')
  await expect(pointer).toContainText('Regel … hinzufügen')
  if (width >= 600) {
    await expect(pointer).toHaveClass(/is-anchored/)
    expect((await pointer.boundingBox())?.width ?? Infinity).toBeLessThanOrEqual(361)
  } else {
    await expect(pointer).not.toHaveClass(/is-anchored/)
  }
})

test('completing a level with a bonus branch: the main path first, the bonus level as an offer', async ({
  page,
}) => {
  test.setTimeout(60_000)
  const id = 'L03-zwei-blueten'
  await page.goto(`/#/learn/${id}/table`)
  const sensors = page.getByRole('group', { name: 'Aktive Sensoren von „Zustand 1“' })
  await sensors.getByRole('checkbox', { name: 'Felsen vorne' }).check()
  await sensors.getByRole('checkbox', { name: 'Auf Blüte' }).check()
  const add = page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' })
  const condition = (sensor: string, rule: number) =>
    page.getByLabel(`${sensor} für Regel ${String(rule)} in „Zustand 1“`)
  // On a blossom: pick it up. Rock ahead without a blossom: stop. Otherwise: forward.
  await add.click()
  await condition('Felsen vorne', 1).selectOption('any')
  await condition('Auf Blüte', 1).selectOption('true')
  await page.getByLabel('Aktion von Regel 1 in „Zustand 1“').selectOption('pickBlossom')
  await add.click()
  await condition('Felsen vorne', 2).selectOption('true')
  await condition('Auf Blüte', 2).selectOption('false')
  await page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“').selectOption('STOP')
  await add.click()
  await condition('Felsen vorne', 3).selectOption('false')
  await condition('Auf Blüte', 3).selectOption('false')
  await page.getByLabel('Aktion von Regel 3 in „Zustand 1“').selectOption('move')

  if (narrow(page)) await page.goto(`/#/learn/${id}/task`)
  await page.locator('.level-stage').getByLabel('Tempo').selectOption('max')
  await page.getByRole('button', { name: '„Hauptwelt“ testen' }).click()
  await expect(page.locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })
  await page.getByRole('button', { name: /Alle Welten testen/ }).click()

  const dialog = page.getByRole('dialog', { name: 'Super, geschafft!' })
  const next = dialog.getByRole('link', { name: /^Weiter mit „/ })
  await expect(next).toBeFocused()
  await expect(dialog.getByText('Hauptweg', { exact: true })).toBeVisible()
  const branch = dialog.getByRole('region', { name: 'Abzweigung zum Knobeln' })
  await expect(branch).toContainText('freiwillig und schwerer')
  const bonus = branch.getByRole('link', { name: 'Knobel-Level: „Lücken füllen“' })
  await expect(bonus).toBeVisible()
  // The main path comes first.
  expect((await next.boundingBox())?.y ?? Infinity).toBeLessThan((await bonus.boundingBox())?.y ?? 0)
  await bonus.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lücken füllen' })).toBeVisible()
})
