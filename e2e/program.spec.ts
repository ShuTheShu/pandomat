// Program editing (table + graph on one model, ADR-009/010) and the debugger (requirements §E/§F,
// PD-005, PD-006) in every browser/viewport project.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openWorldEditor } from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024

async function openView(page: Page, view: 'table' | 'graph' | 'debugger' | 'world'): Promise<void> {
  await page.goto(`/#/sandbox/${view}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Sandbox' })).toBeVisible()
}

async function goTo(page: Page, view: 'Tabelle' | 'Graph' | 'Debugger' | 'Welt'): Promise<void> {
  // Wide screens show world and debugger permanently; only table/graph are tabs.
  if (!narrow(page) && (view === 'Debugger' || view === 'Welt')) return
  await page.getByRole('link', { name: view, exact: true }).click()
}

/** Walker: move until a rock is in front, then stop. */
async function buildWalker(page: Page): Promise<void> {
  await openView(page, 'table')
  await page.getByRole('checkbox', { name: 'Felsen vorne' }).check()
  const addRule = page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' })
  await addRule.click()
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption('STOP')
  await addRule.click()
  await page.getByLabel('Aktion zu Regel 2 in „Zustand 1“ hinzufügen').selectOption('move')
  await expect(page.getByLabel('Felsen vorne für Regel 1 in „Zustand 1“')).toHaveValue('true')
  await expect(page.getByLabel('Felsen vorne für Regel 2 in „Zustand 1“')).toHaveValue('false')
}

/** Rock three cells south of the panda (panda starts at 3|3 facing south), placed by keyboard. */
async function placeRockSouth(page: Page): Promise<void> {
  await goTo(page, 'Welt')
  const canvas = await openWorldEditor(page, false)
  await canvas.focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Objekte in der Welt' })).toContainText('(3 | 6)')
}

const status = (page: Page) => page.locator('.debugger-info .status')

test('build a program in the table, run it to a normal halt and step back', async ({ page }) => {
  await buildWalker(page)
  await placeRockSouth(page)
  await goTo(page, 'Debugger')
  await page.getByRole('button', { name: 'Einzelschritt' }).click()
  await expect(status(page)).toHaveText('Angehalten')
  await expect(page.locator('.debugger-info')).toContainText('1 von höchstens 10.000')
  await expect(page.locator('.debugger-info')).toContainText('Felsen vorne: nein')
  await page.getByRole('button', { name: 'Fortsetzen' }).click()
  await expect(status(page)).toHaveText('Normal beendet – Stopp erreicht', { timeout: 15_000 })
  await expect(page.locator('.debugger-info')).toContainText('Feld (3 | 5), Blick nach Süden')
  await expect(page.locator('.debugger-info')).toContainText('Regel 1 in „Zustand 1“')
  await page.getByRole('button', { name: 'Schritt zurück' }).click()
  await expect(status(page)).toHaveText('Angehalten')
  await expect(page.locator('.debugger-info')).toContainText('2 von höchstens 10.000')
  await page.getByRole('button', { name: 'Zurücksetzen' }).first().click()
  await expect(status(page)).toHaveText('Noch nicht gestartet')
})

test('step limit, missing rules and manual stop are distinct outcomes', async ({ page }) => {
  await buildWalker(page)
  await goTo(page, 'Debugger')
  await page.getByLabel('Schrittlimit').fill('3')
  await page.getByLabel('Tempo').selectOption('max')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(status(page)).toHaveText('Schrittlimit erreicht – kein normales Ende')
  await page.getByRole('button', { name: 'Zurücksetzen' }).first().click()

  await goTo(page, 'Tabelle')
  await page.getByRole('button', { name: 'Regel 1 löschen' }).click()
  await goTo(page, 'Debugger')
  await page.getByLabel('Schrittlimit').fill('100')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(status(page)).toHaveText('Schrittlimit erreicht – kein normales Ende')
  await page.getByRole('button', { name: 'Zurücksetzen' }).first().click()

  await page.getByLabel('Tempo').selectOption('slow')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(status(page)).toHaveText('Läuft')
  await page.getByRole('button', { name: 'Stopp', exact: true }).click()
  await expect(status(page)).toHaveText('Manuell gestoppt')
})

test('a missing rule stops with a German error naming the state', async ({ page }) => {
  await openView(page, 'table')
  await page.getByRole('checkbox', { name: 'Felsen vorne' }).check()
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  await goTo(page, 'Debugger')
  await page.getByRole('button', { name: 'Einzelschritt' }).click()
  await expect(status(page)).toHaveText('Fehler')
  await expect(page.getByRole('alert')).toContainText('Im Zustand „Zustand 1“ passt keine Regel')
})

test('overlapping rules are shown in table and graph and block the start (PD-006)', async ({ page }) => {
  await buildWalker(page)
  await page.getByLabel('Felsen vorne für Regel 1 in „Zustand 1“').selectOption('any')
  await expect(page.locator('.diagnostics-summary summary')).toContainText('1 Fehler')
  await expect(page.locator('tr.has-error')).toHaveCount(2)
  await goTo(page, 'Graph')
  await expect(page.locator('.edge-label.has-error')).toHaveCount(2)
  await expect(page.locator('.graph-node').first()).toContainText('1 Fehler')
  await goTo(page, 'Debugger')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByRole('alert')).toContainText('Die Simulation kann nicht starten')
  await expect(page.getByRole('alert')).toContainText('Regel 1 in „Zustand 1“ und Regel 2 in „Zustand 1“')
})

test('graph and table edit the same automaton in both directions (ADR-009)', async ({ page }) => {
  await buildWalker(page)
  await page.getByRole('button', { name: 'Zustand hinzufügen' }).click()
  await goTo(page, 'Graph')
  await expect(page.locator('.graph-node')).toHaveCount(3)
  await expect(page.locator('.graph-node', { hasText: 'Zustand 2' })).toBeVisible()
  await page.locator('.edge-label', { hasText: 'Regel 2' }).click()
  const details = page.getByRole('region', { name: 'Regel bearbeiten' })
  await details.getByLabel('Folgezustand für Regel 2 in „Zustand 1“').selectOption({ label: 'Zustand 2' })
  await details.getByLabel('Aktion zu Regel 2 in „Zustand 1“ hinzufügen').selectOption('turnLeft')
  await goTo(page, 'Tabelle')
  await expect(page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“')).toHaveValue('s2')
  await expect(page.locator('tr[data-rule-id="t2"]')).toContainText('Links drehen')
  // The label follows the committed name, so keep one locator while typing.
  const nameInput = page.getByLabel('Name von „Zustand 2“')
  await nameInput.fill('Drehen')
  await nameInput.press('Enter')
  await expect(page.getByLabel('Name von „Drehen“')).toBeVisible()
  await goTo(page, 'Graph')
  await expect(page.locator('.graph-node', { hasText: 'Drehen' })).toBeVisible()
})

test('editing the program during a run makes the run stale; undo restores the rule', async ({ page }) => {
  await buildWalker(page)
  await goTo(page, 'Debugger')
  await page.getByRole('button', { name: 'Einzelschritt' }).click()
  await goTo(page, 'Tabelle')
  await page.getByRole('button', { name: 'Regel 2 löschen' }).click()
  await goTo(page, 'Debugger')
  await expect(page.getByText('Veraltet: Programm oder Welt wurden geändert')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fortsetzen' })).toBeDisabled()
  await goTo(page, 'Tabelle')
  await page.getByRole('button', { name: 'Rückgängig' }).last().click()
  await expect(page.locator('tr[data-rule-id="t2"]')).toBeVisible()
})

test('phones open the table first and every view passes axe (PD-010)', async ({ page }) => {
  await page.goto('/#/sandbox')
  if (narrow(page)) {
    await expect(page.getByRole('link', { name: 'Tabelle', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
  }
  await expect(page.getByRole('table', { name: 'Regeln von „Zustand 1“' })).toBeVisible()
  for (const view of ['table', 'graph', 'debugger'] as const) {
    await openView(page, view)
    await page.waitForLoadState('networkidle')
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    const blocking = results.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${view}: ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)
    expect(blocking).toEqual([])
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, view).toBeLessThanOrEqual(0)
  }
})

test('direct control acts on a practice copy and never changes the edited world (PD-009)', async ({
  page,
}) => {
  await openWorldEditor(page)
  await openView(page, 'debugger')
  const direct = page.getByRole('group', { name: 'Panda direkt steuern' })
  await direct.getByRole('button', { name: 'Vorwärts – direkt ausführen' }).click()
  await direct.getByRole('button', { name: 'Rechts drehen – direkt ausführen' }).click()
  await expect(page.getByText('Ausgeführte Aktionen in der Übungskopie: 2')).toBeVisible()
  const banner = page.locator('.simulation-banner')
  await expect(banner).toContainText('Übungskopie der Welt')
  await banner.getByRole('button', { name: 'Zurücksetzen' }).click()
  await expect(banner).toHaveCount(0)
  await goTo(page, 'Welt')
  await expect(page.getByRole('region', { name: 'Objekte in der Welt' })).toContainText(
    'Panda auf Feld (3 | 3), Blick nach Süden',
  )
})
