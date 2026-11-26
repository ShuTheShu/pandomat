// World editor (requirements §C, PD-001, PD-010) in every browser/viewport project.
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { cellCenter, clickCell, objectList, openWorldEditor, worldSection } from './support'

test('opens the sandbox from the start page; the world view explains the torus', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Sandbox öffnen' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sandbox' })).toBeVisible()
  await expect(page).toHaveTitle('Sandbox – Panda Garden')
  await openWorldEditor(page)
  await expect(page.getByRole('heading', { level: 2, name: 'Welt gestalten' })).toBeVisible()
  await expect(page.getByText('Diese Welt hat keine Mauern')).toBeVisible()
})

test('keyboard only: move the cursor, place, get a rejection, undo and redo', async ({ page }) => {
  const canvas = await openWorldEditor(page)
  const list = objectList(page)
  await canvas.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText('Feld (1 | 1): leer')).toBeAttached()
  await page.keyboard.press('Enter')
  await expect(list).toContainText('1 Felsen')
  await expect(list).toContainText('(1 | 1)')
  await expect(page.getByText('Feld (1 | 1): Felsen')).toBeAttached()

  await page.getByRole('radio', { name: 'Rosa Blüte' }).check({ force: true })
  await canvas.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert')).toContainText('Blüte auf einem Felsen')
  await expect(list).toContainText('0 Blüten')

  await page.keyboard.press('Control+z')
  await expect(list).toContainText('0 Felsen')
  await worldSection(page).getByRole('button', { name: 'Wiederholen' }).click()
  await expect(list).toContainText('1 Felsen')
})

test('pointer: place a bonsai, paint rocks in one drag and undo the drag at once', async ({ page }) => {
  const canvas = await openWorldEditor(page)
  const list = objectList(page)
  await page.getByRole('radio', { name: 'Bonsai' }).check({ force: true })
  await clickCell(page, canvas, 6, 1)
  await expect(list).toContainText('1 Bonsai')
  await expect(list).toContainText('(6 | 1)')

  await page.getByRole('radio', { name: 'Felsen' }).check({ force: true })
  const start = await cellCenter(canvas, 0, 6)
  const end = await cellCenter(canvas, 3, 6)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 12 })
  await page.mouse.up()
  await expect(list).toContainText('4 Felsen')
  await worldSection(page).getByRole('button', { name: 'Rückgängig' }).click()
  await expect(list).toContainText('0 Felsen')
  await expect(list).toContainText('1 Bonsai')
})

test('panda: rotate and move; blossoms may lie under the panda', async ({ page }) => {
  const canvas = await openWorldEditor(page)
  const list = objectList(page)
  await expect(list).toContainText('Panda auf Feld (3 | 3), Blick nach Süden')
  await worldSection(page).getByRole('button', { name: 'Rechts drehen', exact: true }).click()
  await expect(list).toContainText('Blick nach Westen')
  await page.getByRole('radio', { name: 'Rosa Blüte' }).check({ force: true })
  await clickCell(page, canvas, 5, 5)
  await page.getByRole('radio', { name: 'Panda setzen' }).check({ force: true })
  await clickCell(page, canvas, 5, 5)
  await expect(list).toContainText('Panda auf Feld (5 | 5), Blick nach Westen')
  await expect(list).toContainText('1 Blüte')
})

test('resize with preview of removed objects; invalid sizes cannot be applied', async ({ page }) => {
  const canvas = await openWorldEditor(page)
  await clickCell(page, canvas, 7, 7)
  await page.getByRole('button', { name: 'Größe ändern …' }).click()
  const dialog = page.getByRole('dialog', { name: 'Weltgröße ändern' })
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Breite').fill('2')
  await expect(dialog.getByRole('button', { name: 'Übernehmen' })).toBeDisabled()
  await dialog.getByLabel('Breite').fill('4')
  await dialog.getByLabel('Höhe').fill('4')
  await expect(dialog).toContainText('1 Objekt wird entfernt.')
  await dialog.getByRole('button', { name: 'Übernehmen' }).click()
  await expect(dialog).toBeHidden()
  await expect(objectList(page)).toContainText('Größe: 4 × 4')
  await expect(objectList(page)).toContainText('0 Felsen')
})

test('zoom buttons change the cell size and the overview restores it', async ({ page }) => {
  const canvas = await openWorldEditor(page)
  const initial = Number(await canvas.getAttribute('data-cell-size'))
  await page.getByRole('button', { name: 'Vergrößern', exact: true }).click()
  await expect.poll(async () => Number(await canvas.getAttribute('data-cell-size'))).toBeGreaterThan(initial)
  await page.getByRole('button', { name: 'Gesamtansicht', exact: true }).click()
  await expect.poll(async () => Number(await canvas.getAttribute('data-cell-size'))).toBeCloseTo(initial, 3)
})

test('PD-010 editor has no serious or critical axe violations and no horizontal overflow', async ({
  page,
}) => {
  await openWorldEditor(page)
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const blocking = results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.help}`)
  expect(blocking).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('unknown routes fall back to the start page with a hint', async ({ page }) => {
  await page.goto('/#/gibt-es-nicht')
  await expect(page.getByRole('main').getByRole('status')).toContainText('Diese Seite gibt es nicht')
  await expect(page.getByRole('link', { name: 'Start' })).toHaveAttribute('aria-current', 'page')
})

test('the mouse wheel scrolls the page over the world; Ctrl + wheel zooms (ADR-038)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'no mouse wheel on phones')
  const canvas = await openWorldEditor(page)
  const initial = Number(await canvas.getAttribute('data-cell-size'))
  await canvas.scrollIntoViewIfNeeded()
  const box = await canvas.boundingBox()
  if (box === null) throw new Error('world canvas not visible')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  // The hint shows only briefly: watch for it from the first wheel event on.
  const hintShown = page.locator('.world-view .wheel-hint.is-visible').waitFor({ state: 'attached' })
  const before = await page.evaluate(() => window.scrollY)
  await page.mouse.wheel(0, 300)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before)
  expect(Number(await canvas.getAttribute('data-cell-size'))).toBeCloseTo(initial, 3)
  await hintShown
  const again = await canvas.boundingBox()
  if (again === null) throw new Error('world canvas not visible')
  await page.mouse.move(again.x + again.width / 2, again.y + again.height / 2)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -200)
  await page.keyboard.up('Control')
  await expect.poll(async () => Number(await canvas.getAttribute('data-cell-size'))).toBeGreaterThan(initial)
})
