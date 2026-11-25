// Learn mode, progress, onboarding and the level editor (M5: PD-002, PD-004, PD-009, ADR-016,
// acceptance EDIT-01..05, PROG-01..04, REF-05) in every browser/viewport project.
// Progress and custom levels live in memory until M6, so every flow navigates by links, not reloads.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openWorldEditor } from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024
const L01 = 'Vor dem Felsen anhalten'

/** Level view tabs exist only on narrow screens; wide screens show task, world and debugger together. */
async function levelView(
  page: Page,
  view: 'Aufgabe' | 'Welt' | 'Tabelle' | 'Graph' | 'Debugger',
): Promise<void> {
  if (!narrow(page) && view !== 'Tabelle' && view !== 'Graph') return
  await page.getByRole('link', { name: view, exact: true }).click()
}

async function openLevel(page: Page, title: string): Promise<void> {
  await page.goto('/#/learn')
  await page.getByRole('link', { name: title, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
}

/** Walker: stop when a rock is in front, otherwise move. Solves L01 in both test worlds. */
async function buildWalker(page: Page): Promise<void> {
  await levelView(page, 'Tabelle')
  await page.getByRole('checkbox', { name: 'Felsen vorne' }).check()
  const addRule = page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' })
  await addRule.click()
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption('STOP')
  await addRule.click()
  await page.getByLabel('Aktion zu Regel 2 in „Zustand 1“ hinzufügen').selectOption('move')
}

/** PD-010: no serious/critical WCAG 2.2 AA violations and no horizontal overflow. */
async function expectAccessible(page: Page, label: string): Promise<void> {
  await page.waitForLoadState('networkidle')
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const blocking = results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${label}: ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)
  expect(blocking).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, label).toBeLessThanOrEqual(0)
}

const task = (page: Page) => page.getByRole('region', { name: 'Aufgabe' })

test('the learning path lists all built-in levels without progress and passes axe', async ({ page }) => {
  await page.goto('/#/learn')
  await expect(page.getByRole('heading', { level: 1, name: 'Lernen' })).toBeVisible()
  // The section is located by its heading, not getByRole('region'): in Playwright's Firefox build a
  // region role query followed by axe on this page crashed the content process reproducibly, while
  // the same queries on other pages and every other role query did not (progress.md, M5).
  const path = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Lernpfad' }) })
  await expect(path.getByRole('listitem')).toHaveCount(9)
  await expect(path).toContainText('0 von 9 Leveln abgeschlossen')
  await expect(path.getByText('Noch nicht begonnen')).toHaveCount(9)
  await expect(page.getByText('automatisch in diesem Browser gespeichert')).toBeVisible()
  await expectAccessible(page, 'learn list')
})

test('solving L01 in all test worlds completes the level and shows it in the path', async ({ page }) => {
  await openLevel(page, L01)
  await expect(page.locator('.level-header')).toContainText('Noch nicht begonnen')
  await buildWalker(page)
  await levelView(page, 'Aufgabe')
  await task(page).getByRole('button', { name: 'Alle Welten testen' }).click()
  await expect(task(page).getByText('Bestanden ✓')).toHaveCount(2)
  await expect(task(page).getByRole('status')).toContainText('Das Level ist abgeschlossen.')
  await expect(page.locator('.level-header')).toContainText('Abgeschlossen ✓')

  // Changing the program makes the results stale instead of silently keeping them.
  await levelView(page, 'Tabelle')
  await page.getByRole('button', { name: 'Regel 1 löschen' }).click()
  await levelView(page, 'Aufgabe')
  await expect(task(page)).toContainText('teste erneut')
  await expect(task(page).getByText('Bestanden ✓')).toHaveCount(0)

  await page.getByRole('link', { name: 'Zur Levelübersicht' }).click()
  const card = page.getByRole('listitem').filter({ hasText: L01 })
  await expect(card).toContainText('Abgeschlossen ✓')
  await expect(page.getByRole('region', { name: 'Lernpfad' })).toContainText('1 von 9 Leveln abgeschlossen')
})

test('a failing test world names the missed goal and opens in the debugger with a fixed limit', async ({
  page,
}) => {
  await openLevel(page, L01)
  await levelView(page, 'Tabelle')
  // A program that stops immediately misses the target cell in both worlds.
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption('STOP')
  await levelView(page, 'Aufgabe')
  await task(page).getByRole('button', { name: 'Alle Welten testen' }).click()
  await expect(task(page).getByText('Nicht bestanden – Ziel verfehlt')).toHaveCount(2)
  await expect(task(page)).toContainText('Nicht erfüllt: Panda steht auf Feld (2 | 1)')
  await expect(task(page).getByRole('status')).toContainText('Noch nicht alle Pflichtwelten bestanden.')
  await expect(page.locator('.level-header')).toContainText('In Arbeit')

  const second = task(page).getByRole('radio').nth(1)
  const secondName = (await second.locator('xpath=..').locator('strong').textContent()) ?? ''
  await task(page)
    .getByRole('button', { name: `„${secondName}“ debuggen` })
    .click()
  // Narrow screens switch to the debugger view; wide ones keep the task panel visible.
  if (!narrow(page)) await expect(task(page).getByRole('radio').nth(1)).toBeChecked()
  else
    await expect(page.getByRole('link', { name: 'Debugger', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
  await expect(page.getByRole('heading', { name: `Testwelt „${secondName}“` })).toBeVisible()
  await expect(page.getByLabel('Schrittlimit')).toHaveCount(0)
  await page.getByRole('button', { name: 'Einzelschritt' }).click()
  await expect(page.locator('.debugger-info')).toContainText('1 von höchstens 80')
  await expect(page.locator('.debugger-info .status')).toHaveText('Normal beendet – Stopp erreicht')
})

test('hints are revealed one at a time', async ({ page }) => {
  await openLevel(page, 'Durch die Lücke')
  await levelView(page, 'Aufgabe')
  const hints = task(page).locator('.hints')
  const reveal = hints.getByRole('button', { name: 'Hinweis 1 von 2 anzeigen' })
  await expect(reveal).toBeVisible()
  await expect(hints.getByRole('listitem')).toHaveCount(0)
  await reveal.click()
  await expect(hints.getByRole('listitem')).toHaveCount(1)
  await hints.getByRole('button', { name: 'Hinweis 2 von 2 anzeigen' }).click()
  await expect(hints.getByRole('listitem')).toHaveCount(2)
  await expect(hints.getByRole('button')).toHaveCount(0)
})

test('the guided introduction tracks direct control, the first rule and a run', async ({ page }) => {
  await page.goto('/#/learn')
  await page.getByRole('button', { name: 'Einführung starten' }).click()
  await expect(page.getByRole('heading', { level: 1, name: L01 })).toBeVisible()
  const guide = page.getByRole('region', { name: 'Einführung in drei Schritten' })
  await expect(guide.getByText('○ offen:')).toHaveCount(3)

  await levelView(page, 'Debugger')
  await page
    .getByRole('group', { name: 'Panda direkt steuern' })
    .getByRole('button', { name: 'Vorwärts – direkt ausführen' })
    .click()
  await expect(page.getByText('Übungskopie der Welt')).toBeVisible()
  await expect(page.getByText('Ausgeführte Aktionen in der Übungskopie: 1')).toBeVisible()
  await expect(guide.getByText('✓ erledigt:')).toHaveCount(1)

  await buildWalker(page)
  await expect(guide.getByText('✓ erledigt:')).toHaveCount(2)
  await levelView(page, 'Debugger')
  await page.getByRole('button', { name: 'Einzelschritt' }).click()
  await expect(guide.getByText('✓ erledigt:')).toHaveCount(3)
  // While a run exists the practice copy is gone and direct control is locked.
  await expect(
    page.getByRole('group', { name: 'Panda direkt steuern' }).getByRole('button').first(),
  ).toBeDisabled()
  await guide.getByRole('button', { name: 'Einführung abschließen' }).click()
  await expect(guide).toHaveCount(0)
})

test('copying a built-in level leaves the original unchanged (EDIT-01, EDIT-02)', async ({ page }) => {
  await openLevel(page, L01)
  await expect(page.getByText('Eingebautes Level (schreibgeschützt)')).toBeVisible()
  await page.getByRole('button', { name: 'Als eigenes Level kopieren' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: `Level bearbeiten: Kopie von ${L01}` }),
  ).toBeVisible()
  const title = page.getByLabel('Titel', { exact: true })
  await title.fill('Mein Felsenlevel')
  await title.press('Enter')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Level bearbeiten: Mein Felsenlevel' }),
  ).toBeVisible()

  await page.getByRole('link', { name: 'Lernen', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Lernpfad' }).getByRole('link', { name: L01 })).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Eigene Level' }).getByRole('link', { name: 'Mein Felsenlevel' }),
  ).toBeVisible()
})

test('create a level with a second test world, solve it and confirm solvability (EDIT-03, EDIT-04, REF-05)', async ({
  page,
}) => {
  await page.goto('/#/create')
  await expect(page.getByRole('heading', { level: 1, name: 'Level erstellen' })).toBeVisible()
  await page.getByRole('button', { name: 'Neues Level' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Level bearbeiten: Neues Level' })).toBeVisible()
  await expect(page.getByText('Lösbarkeit nicht bestätigt')).toBeVisible()
  const description = page.getByLabel('Aufgabenbeschreibung')
  await description.fill('Laufe bis vor den Felsen.')
  await description.blur()

  // Rock three cells south of the panda (3|3 facing south) in the main world, by keyboard.
  const canvas = await openWorldEditor(page, false)
  await canvas.focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Objekte in der Welt' })).toContainText('(3 | 6)')

  const criteria = page.getByRole('region', { name: 'Ziele für „Hauptwelt“' })
  await expect(criteria).toContainText('Programm endet normal')
  await criteria.getByRole('button', { name: 'Ziel hinzufügen' }).click()
  await criteria.getByLabel('x (Spalte)').fill('3')
  await criteria.getByLabel('y (Zeile)').fill('5')
  await expect(
    criteria.getByRole('button', { name: 'Ziel „Panda steht auf Feld (3 | 5)“ entfernen' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Testwelt hinzufügen' }).click()
  await expect(page.getByRole('radio', { name: '„Testwelt 2“ bearbeiten' })).toBeVisible()
  await page.getByRole('button', { name: '„Hauptwelt“ duplizieren' }).click()
  await expect(page.getByRole('radio', { name: '„Kopie von Hauptwelt“ bearbeiten' })).toBeVisible()
  await page.getByRole('button', { name: '„Testwelt 2“ löschen' }).click()
  await expect(page.getByRole('radio', { name: '„Testwelt 2“ bearbeiten' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Prüfung des Levels' })).toContainText(
    'Das Level ist gültig.',
  )

  await page.getByRole('link', { name: 'Ausprobieren' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Neues Level' })).toBeVisible()
  await buildWalker(page)
  await levelView(page, 'Aufgabe')
  await task(page).getByRole('button', { name: 'Alle Welten testen' }).click()
  await expect(task(page).getByText('Bestanden ✓')).toHaveCount(2)
  await task(page).getByRole('button', { name: 'Als Referenzlösung übernehmen' }).click()
  await expect(task(page)).toContainText('Lösbarkeit bestätigt')

  await page.getByRole('link', { name: 'Level bearbeiten' }).click()
  await expect(page.locator('.level-header')).toContainText('Lösbarkeit bestätigt')
  await expectAccessible(page, 'level editor')
})

test('a level page passes axe on every viewport', async ({ page }) => {
  await openLevel(page, L01)
  await expectAccessible(page, 'level page')
})

test('built-in levels cannot be opened in the level editor', async ({ page }) => {
  await page.goto('/#/create/L01-vor-dem-felsen')
  await expect(page.getByRole('main').getByRole('status')).toContainText('schreibgeschützt')
  await expect(page.getByLabel('Titel', { exact: true })).toHaveCount(0)
})
