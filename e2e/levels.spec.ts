// Learn mode, progress, onboarding and the level editor (M5: PD-002, PD-004, PD-009, ADR-016,
// acceptance EDIT-01..04, PROG-01..04, REF-05; owner feedback on M5) in every browser/viewport project.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openWorldEditor } from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024
const L01 = 'Vor dem Felsen anhalten'

/** Level view tabs exist only on narrow screens; wide screens show task, world and debugger together. */
async function levelView(page: Page, view: 'Aufgabe' | 'Tabelle' | 'Graph' | 'Debugger'): Promise<void> {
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
  // Measure final colours, not a fade-in in progress.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
  const builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
  // In Playwright's Firefox build these two rules crash the content process once any <select> of
  // the app was focused or changed (reproduced with axe.run directly, without PixiJS and without
  // stylesheets; a static page with a select does not crash). They run in Chromium and WebKit.
  if (page.context().browser()?.browserType().name() === 'firefox')
    builder.disableRules(['nested-interactive', 'aria-allowed-attr'])
  const results = await builder.analyze()
  const blocking = results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${label}: ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)
  expect(blocking).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, label).toBeLessThanOrEqual(0)
}

const stage = (page: Page) => page.locator('.level-stage')
const summary = (page: Page) => page.getByRole('region', { name: 'Alle Testwelten' })
const worldTab = (page: Page, name: string) =>
  stage(page).getByRole('tab', { name: new RegExp(`^${name} – `) })

/** "„world“ testen" at the given speed; waits for the result banner. */
async function testWorld(page: Page, world: string, speed = 'max'): Promise<void> {
  await levelView(page, 'Aufgabe')
  await stage(page).getByLabel('Tempo').selectOption(speed)
  await stage(page)
    .getByRole('button', { name: `„${world}“ testen` })
    .click()
  await expect(stage(page).locator('.result-banner')).toBeVisible({ timeout: 20_000 })
}

test('the learning path lists all built-in levels without progress and passes axe', async ({ page }) => {
  await page.goto('/#/learn')
  await expect(page.getByRole('heading', { level: 1, name: 'Lernen' })).toBeVisible()
  // The section is located by its heading, not getByRole('region'): in Playwright's Firefox build a
  // region role query followed by axe on this page crashed the content process (progress.md, M5).
  const path = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Lernpfad' }) })
  await expect(path.getByRole('listitem')).toHaveCount(9)
  await expect(path).toContainText('0 von 9 Leveln abgeschlossen')
  await expect(path.getByText('Noch nicht begonnen')).toHaveCount(9)
  await expect(page.getByText('automatisch in diesem Browser gespeichert')).toBeVisible()
  await expectAccessible(page, 'learn list')
})

test('the world is visible at once; test worlds are compact tabs with arrow-key navigation', async ({
  page,
}) => {
  await openLevel(page, L01)
  // The data notice is shown once; a learner dismisses it like this.
  await page.getByRole('button', { name: 'Hinweis ausblenden' }).click()
  const world = stage(page).getByRole('application')
  await expect(world).toBeInViewport()
  await expect(worldTab(page, 'Hauptwelt')).toHaveAttribute('aria-selected', 'true')
  await expect(worldTab(page, 'Hauptwelt')).toHaveAccessibleName('Hauptwelt – noch nicht getestet')
  await worldTab(page, 'Hauptwelt').focus()
  await page.keyboard.press('ArrowRight')
  await expect(worldTab(page, 'Testwelt 2')).toHaveAttribute('aria-selected', 'true')
  await expect(worldTab(page, 'Testwelt 2')).toBeFocused()
  // Exact goals are only shown when a world was not passed (owner feedback).
  await expect(stage(page)).not.toContainText('Panda steht auf Feld')
})

test('"Alle Welten testen" unlocks after the selected world passed; passing all completes the level', async ({
  page,
}) => {
  await openLevel(page, L01)
  await expect(page.locator('.level-header')).toContainText('Noch nicht begonnen')
  const testAll = summary(page).getByRole('button', { name: 'Alle Welten testen (2 Welten)' })
  await levelView(page, 'Aufgabe')
  await expect(testAll).toBeDisabled()
  await expect(summary(page)).toContainText('Teste zuerst die gewählte Welt erfolgreich')

  await buildWalker(page)
  await testWorld(page, 'Hauptwelt')
  const banner = stage(page).locator('.result-banner')
  await expect(banner).toContainText('Bestanden!')
  await expect(banner).toContainText('„Hauptwelt“ nach 2 Schritten geschafft')
  await expect(worldTab(page, 'Hauptwelt')).toHaveAccessibleName('Hauptwelt – bestanden')
  await expect(page.locator('.level-header')).toContainText('In Arbeit')
  await expect(testAll).toBeEnabled()

  await testAll.click()
  await expect(summary(page)).toContainText('2 von 2 Pflichtwelten bestanden.')
  await expect(summary(page).getByRole('status')).toContainText('Level geschafft!')
  await expect(page.locator('.level-header')).toContainText('Abgeschlossen ✓')
  await expect(summary(page).getByRole('link', { name: 'Weiter mit „Eine Blüte aufnehmen“' })).toBeVisible()

  // Changing the program makes the results outdated instead of silently keeping them.
  await levelView(page, 'Tabelle')
  await page.getByRole('button', { name: 'Regel 1 löschen' }).click()
  await levelView(page, 'Aufgabe')
  await expect(worldTab(page, 'Hauptwelt')).toHaveAccessibleName('Hauptwelt – noch nicht getestet')
  await expect(testAll).toBeDisabled()

  await page.getByRole('link', { name: 'Zur Levelübersicht' }).first().click()
  const card = page.getByRole('listitem').filter({ hasText: L01 })
  await expect(card).toContainText('Abgeschlossen ✓')
})

test('a test is an animated run with adjustable speed; pause, resume and stop work', async ({ page }) => {
  await openLevel(page, L01)
  await buildWalker(page)
  await levelView(page, 'Aufgabe')
  await stage(page).getByLabel('Tempo').selectOption('slow')
  await stage(page).getByRole('button', { name: '„Hauptwelt“ testen' }).click()
  // While the run plays: pause/stop instead of the test button, a step counter, no result yet.
  await expect(stage(page).getByRole('button', { name: 'Pause' })).toBeVisible()
  await expect(stage(page).locator('.result-banner')).toHaveCount(0)
  await stage(page).getByRole('button', { name: 'Pause' }).click()
  await expect(stage(page).getByRole('button', { name: 'Fortsetzen' })).toBeVisible()
  // The speed can be changed during the run.
  await stage(page).getByLabel('Tempo').selectOption('max')
  await stage(page).getByRole('button', { name: 'Fortsetzen' }).click()
  await expect(stage(page).locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })

  // A manual stop gives no result.
  await stage(page).getByRole('button', { name: 'Zurücksetzen' }).click()
  await stage(page).getByLabel('Tempo').selectOption('slow')
  await worldTab(page, 'Testwelt 2').click()
  await stage(page).getByRole('button', { name: '„Testwelt 2“ testen' }).click()
  await stage(page).getByRole('button', { name: 'Stopp' }).click()
  await expect(stage(page).locator('.result-banner')).toHaveCount(0)
  await expect(worldTab(page, 'Testwelt 2')).toHaveAccessibleName('Testwelt 2 – noch nicht getestet')
})

test('a failing world names the missed goal and opens in the debugger with a fixed limit', async ({
  page,
}) => {
  await openLevel(page, L01)
  await levelView(page, 'Tabelle')
  // A program that stops immediately misses the target cell.
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption('STOP')
  await testWorld(page, 'Hauptwelt')
  const banner = stage(page).locator('.result-banner')
  await expect(banner).toContainText('Noch nicht geschafft')
  await expect(banner).toContainText('Nicht erfüllt: Panda steht auf Feld (2 | 1)')
  await expect(worldTab(page, 'Hauptwelt')).toHaveAccessibleName('Hauptwelt – nicht bestanden')
  await expect(summary(page).getByRole('button', { name: /Alle Welten testen/ })).toBeDisabled()

  await banner.getByRole('button', { name: '„Hauptwelt“ debuggen' }).click()
  if (narrow(page))
    await expect(page.getByRole('link', { name: 'Debugger', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
  await expect(page.getByLabel('Schrittlimit')).toHaveCount(0)
  await page.getByRole('button', { name: 'Einzelschritt' }).click()
  await expect(page.locator('.debugger-info')).toContainText('1 von höchstens 80')
  await expect(page.locator('.debugger-info .status')).toHaveText('Normal beendet – Stopp erreicht')
})

test('hints are a clearly visible button and are revealed one at a time', async ({ page }) => {
  await openLevel(page, 'Durch die Lücke')
  await levelView(page, 'Aufgabe')
  const hints = page.locator('.hints')
  const reveal = hints.getByRole('button', { name: 'Tipp anzeigen (2 Tipps verfügbar)' })
  await expect(reveal).toBeVisible()
  await expect(hints.getByRole('listitem')).toHaveCount(0)
  await reveal.click()
  await expect(hints.getByRole('listitem')).toHaveCount(1)
  await expect(hints.getByRole('listitem').first()).toContainText('Tipp 1:')
  await hints.getByRole('button', { name: 'Nächsten Tipp anzeigen (2 von 2)' }).click()
  await expect(hints.getByRole('listitem')).toHaveCount(2)
  await expect(hints.getByRole('button')).toHaveCount(0)
  await expect(hints).toContainText('Alle Tipps sind aufgedeckt.')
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
  await testWorld(page, 'Hauptwelt')
  await summary(page).getByRole('button', { name: 'Alle Welten testen (2 Welten)' }).click()
  await expect(summary(page)).toContainText('Level geschafft!')
  await summary(page).getByRole('button', { name: 'Als Referenzlösung übernehmen' }).click()
  await expect(summary(page)).toContainText('Lösbarkeit bestätigt')

  await page.getByRole('link', { name: 'Level bearbeiten' }).click()
  await expect(page.locator('.level-header')).toContainText('Lösbarkeit bestätigt')
  await expectAccessible(page, 'level editor')
})

test('a level page passes axe on every viewport', async ({ page }) => {
  await openLevel(page, L01)
  await expectAccessible(page, 'level page')
})

test('a level page with a result passes axe', async ({ page, browserName }) => {
  // Owner decision (26.11.2026, docs/testing/accessibility-audit.md): after the selects of the rule
  // table were used, axe.run crashes Playwright's Firefox content process even with the two rules
  // above disabled. A tool limit, not an app defect: the same flow passes functionally in Firefox
  // and this check passes in Chromium and WebKit.
  test.skip(browserName === 'firefox', 'axe crashes Firefox after <select> interaction (tool limit)')
  await openLevel(page, L01)
  await buildWalker(page)
  await testWorld(page, 'Hauptwelt')
  await expectAccessible(page, 'level page with result')
})

test('built-in levels cannot be opened in the level editor', async ({ page }) => {
  await page.goto('/#/create/L01-vor-dem-felsen')
  await expect(page.getByRole('main').getByRole('status')).toContainText('schreibgeschützt')
  await expect(page.getByLabel('Titel', { exact: true })).toHaveCount(0)
})
