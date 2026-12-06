// Path 4 „Panda-Detektiv“ (PD-081) in every browser/viewport project: writing a pattern by keyboard
// and palette until the level is solved, the tiles that light up while the panda reads a pattern,
// and the sandbox kind „Muster“ with its fitting words and „Automat bauen“.
import { expect, test, type Page } from '@playwright/test'
import { axeViolations, clearDockEdge, stayAfterCompletion } from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024

async function openLevel(
  page: Page,
  id: string,
  view: 'task' | 'table' | 'debugger' = 'task',
): Promise<void> {
  await page.goto(`/#/learn/${id}/${view}`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

async function expectAccessible(page: Page, label: string): Promise<void> {
  await page.waitForLoadState('networkidle')
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
  )
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${label}: horizontal overflow`).toBeLessThanOrEqual(1)
  await clearDockEdge(page)
  expect(await axeViolations(page, label)).toEqual([])
}

test('„Muster schreiben“: errors in words while typing, then the pattern solves the level', async ({
  page,
}) => {
  const id = 'L92-nur-bambus-als-muster'
  await openLevel(page, id, narrow(page) ? 'table' : 'task')
  const row = page.getByRole('textbox', { name: /Dein Muster/ })
  // The palette writes „Bambus, oder“: the missing part is named, and nothing blocks.
  const palette = page.getByRole('group', { name: 'Muster bauen' })
  await palette.getByRole('button', { name: 'Bambus', exact: true }).click()
  await palette.getByRole('button', { name: 'oder' }).click()
  await expect(page.getByText('Nach „oder“ fehlt etwas.')).toBeVisible()
  await expectAccessible(page, 'pattern editor with an error')
  // The keyboard edits the same row: Backspace removes „oder“, * makes „Bambus beliebig oft“.
  await row.focus()
  await page.keyboard.press('Backspace')
  await page.keyboard.press('*')
  await expect(row).toContainText('Muster: Bambus, beliebig oft')
  await expect(page.getByText('Nach „oder“ fehlt etwas.')).toHaveCount(0)
  if (narrow(page)) await openLevel(page, id, 'task')
  await page.getByRole('button', { name: 'Dieses Wort testen' }).click()
  await expect(page.getByText('Level geschafft!')).toBeVisible({ timeout: 15_000 })
  await stayAfterCompletion(page)
})

test('„Passt das Wort?“ lights the places the last symbol may have been', async ({ page }) => {
  const id = 'L87-bambus-dann-luecke'
  await openLevel(page, id)
  await page.getByRole('button', { name: 'Ich weiß es nicht – zeig es mir' }).click()
  await expect(page.getByText('Schau dem Panda zu. Dann gib deine Antworten.')).toBeVisible()
  // „Bambus, Lücke“: after the whole word the second place is lit, the end of the pattern.
  if (narrow(page)) await openLevel(page, id, 'debugger')
  await expect(page.getByText('Leuchtet: Stelle 2').first()).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('.pattern-tile.is-lit')).toHaveCount(1)
  await expectAccessible(page, 'lit pattern')
})

test('the sandbox writes a pattern, tries a fitting word and builds its automaton', async ({ page }) => {
  await page.goto('/#/sandbox/table')
  await page.getByRole('button', { name: 'Neues Muster mit Wort' }).click()
  const row = page.getByRole('textbox', { name: /Dein Muster/ })
  await row.focus()
  for (const key of ['(', 'B', 'L', ')', '*']) await page.keyboard.press(key)
  const fitting = page.getByRole('region', { name: 'Diese Wörter passen' })
  await expect(fitting.getByRole('button')).toHaveCount(4)
  await fitting.getByRole('button', { name: '„Bambus, Lücke, Bambus, Lücke“ im Beet ausprobieren' }).click()
  await expectAccessible(page, 'sandbox pattern')
  await page.getByRole('button', { name: 'Automat bauen' }).click()
  // The new project is an acceptor with jumps; the pattern project stays in the project list.
  await expect(page.getByRole('textbox', { name: /Dein Muster/ })).toHaveCount(0)
  if (narrow(page)) await page.goto('/#/sandbox/world')
  await expect(page.getByLabel('Art des Automaten')).toHaveValue('jumps')
  // Four symbols and the end mark.
  await expect(page.locator('.word-bar .word-symbol')).toHaveCount(5)
})
