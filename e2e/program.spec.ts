// Program editing (table + graph on one model, ADR-009/010) and the debugger (requirements §E/§F,
// PD-005, PD-006) in every browser/viewport project.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import {
  appendAction,
  axeViolations,
  clearDockEdge,
  openWorldEditor,
  actionTile,
  changeAction,
} from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024

async function openView(page: Page, view: 'table' | 'graph' | 'debugger' | 'world'): Promise<void> {
  await page.goto(`/#/sandbox/${view}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Sandbox' })).toBeVisible()
}

async function goTo(page: Page, view: 'Tabelle' | 'Graph' | 'Debugger' | 'Garten'): Promise<void> {
  // Wide screens show world and debugger permanently; only table/graph are tabs.
  if (!narrow(page) && (view === 'Debugger' || view === 'Garten')) return
  await page.getByRole('link', { name: view, exact: true }).click()
}

/** Walker: move until a rock is in front, then stop. */
async function buildWalker(page: Page): Promise<void> {
  await openView(page, 'table')
  // The sensor brings one rule per answer (PD-046): rule 1 „ja“ already stops, rule 2 „nein“ walks.
  await page.getByRole('checkbox', { name: 'Felsen vorne' }).check()
  await expect(page.getByLabel('Felsen vorne für Regel 1 in „Zustand 1“')).toHaveValue('true')
  await expect(page.getByLabel('Felsen vorne für Regel 2 in „Zustand 1“')).toHaveValue('false')
  await expect(page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“')).toHaveValue('STOP')
  await appendAction(page, 2, 'Zustand 1', 'move')
  await page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“').selectOption({ label: 'Zustand 1' })
}

/** Rock three cells south of the panda (panda starts at 3|3 facing south), placed by keyboard. */
async function placeRockSouth(page: Page): Promise<void> {
  await goTo(page, 'Garten')
  const canvas = await openWorldEditor(page, false)
  await canvas.focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Objekte im Garten' })).toContainText('(3 | 6)')
}

// The run status stands in the dock's headline; details wait behind „Mehr“ (PD-052).
const status = (page: Page) => page.locator('.debugger-status .status')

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
  await expect(page.locator('.debugger-info')).toContainText('Feld (3 | 5), Blick nach unten')
  await expect(page.locator('.debugger-info')).toContainText('Regel 1 in „Zustand 1“')
  await page.getByRole('button', { name: 'Schritt zurück' }).click()
  await expect(status(page)).toHaveText('Angehalten')
  await expect(page.locator('.debugger-info')).toContainText('2 von höchstens 10.000')
  await page.getByRole('button', { name: 'Zurücksetzen' }).first().click()
  await expect(status(page)).toHaveText('Noch nicht gestartet')
})

test('a failed step shows where the panda got stuck, the rule and the action (PD-049)', async ({ page }) => {
  // The owner's screenshot: a detour around the rock turns too early, and the debugger used to
  // show the panda before the step with the last rule that worked, so it looked like the wrong rule.
  await buildWalker(page)
  for (const action of ['turnLeft', 'move', 'turnRight', 'move', 'turnRight', 'move'] as const)
    await appendAction(page, 1, 'Zustand 1', action)
  await placeRockSouth(page)
  await goTo(page, 'Debugger')
  await page.getByLabel('Tempo').selectOption('max')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(status(page)).toHaveText(/Fehler/, { timeout: 15_000 })
  const info = page.locator('.debugger-info')
  // Walked to (3 | 5), then rule 1: left, forward, right, forward, right – and forward into the rock.
  await expect(info).toContainText('Regel mit dem Fehler')
  await expect(info).toContainText('Regel 1 in „Zustand 1“')
  await expect(info).toContainText('Felsen vorne: ja')
  await expect(info).toContainText('Feld (4 | 6), Blick nach links')
  await expect(info).toContainText('„Vorwärts“ ging nicht')
  await expect(page.locator('.run-error')).toContainText(
    'Regel 1 in „Zustand 1“, 6. Aktion „Vorwärts“: Der Panda kann nicht vorwärts gehen, auf Feld (3 | 6) liegt ein Felsen.',
  )
  await goTo(page, 'Tabelle')
  const rule = page.locator('tr.is-failed-rule')
  await expect(rule).toContainText('hier ging es schief')
  await expect(rule.locator('li.is-failed-action')).toContainText('ging nicht')
  await expect(page.locator('tr.is-last-rule')).toHaveCount(0)
  expect(await axeViolations(page, 'failed step')).toEqual([])
})

test('a chosen action tile moves left or right, changes or goes with one click (PD-050)', async ({
  page,
}) => {
  // Owner feedback after PD-049: a missing „Vorwärts“ in the middle meant changing three selects.
  await openView(page, 'table')
  for (const action of ['turnLeft', 'move', 'turnRight', 'move'] as const)
    await appendAction(page, 1, 'Zustand 1', action)
  const tiles = () =>
    page
      .locator('ol.action-tiles')
      .first()
      .locator('button.action-tile')
      .evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')?.split(': ')[1]))
  await actionTile(page, 1, 'Zustand 1', 4, 'move').click()
  await page.getByRole('button', { name: 'nach links', exact: true }).click()
  expect(await tiles()).toEqual(['Links drehen', 'Vorwärts', 'Vorwärts', 'Rechts drehen'])
  // The choice and the focus follow the moved action, so „nach links“ can be pressed again.
  await expect(page.getByRole('button', { name: 'nach links', exact: true })).toBeFocused()
  await expect(actionTile(page, 1, 'Zustand 1', 3, 'move')).toHaveAttribute('aria-pressed', 'true')
  await changeAction(page, 1, 'Zustand 1', 1, 'turnRight')
  expect(await tiles()).toEqual(['Rechts drehen', 'Vorwärts', 'Vorwärts', 'Rechts drehen'])
  await actionTile(page, 1, 'Zustand 1', 2, 'move').click()
  await page.getByRole('button', { name: 'entfernen', exact: true }).click()
  expect(await tiles()).toEqual(['Rechts drehen', 'Vorwärts', 'Rechts drehen'])
  await page.locator('.program-toolbar').getByRole('button', { name: 'Rückgängig', exact: true }).click()
  expect(await tiles()).toEqual(['Rechts drehen', 'Vorwärts', 'Vorwärts', 'Rechts drehen'])
  // On Linux WebKit axe reported „+ Aktion“ as too small here (target-size, main runs after PD-100
  // and after 1.0.0-rc.2). After „Rückgängig“ the last tile slides in from the right for 0.4 s and
  // covers „+ Aktion“ up to 2.7 px, so axe must wait for the slide. The verdict must not depend on
  // the scroll position either, see `clearDockEdge`.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
  )
  await clearDockEdge(page)
  expect(await axeViolations(page, 'action tiles')).toEqual([])
})

test('step limit and manual stop are distinct outcomes', async ({ page }) => {
  await buildWalker(page)
  await goTo(page, 'Debugger')
  await page.getByLabel('Schrittlimit').fill('3')
  await page.getByLabel('Tempo').selectOption('max')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(status(page)).toHaveText('Schrittlimit erreicht – kein normales Ende')
  await page.getByRole('button', { name: 'Zurücksetzen' }).first().click()

  // Without a rock the walker never stops; a larger limit ends it the same way. (Rules can no
  // longer be deleted, PD-046.)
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

test('every case has its rule: a new sensor brings one rule per answer, none is missing (PD-046)', async ({
  page,
}) => {
  await openView(page, 'table')
  // An empty rule shows only „+ Aktion“; „keine Aktion“ is there for screen readers (PD-054).
  await expect(page.getByText('keine Aktion', { exact: true })).toHaveClass(/visually-hidden/)
  await page.getByRole('checkbox', { name: 'Felsen vorne' }).check()
  await expect(page.getByLabel('Felsen vorne für Regel 1 in „Zustand 1“')).toHaveValue('true')
  await expect(page.getByLabel('Felsen vorne für Regel 2 in „Zustand 1“')).toHaveValue('false')
  await expect(page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' })).toHaveCount(0)
  // „egal“ merges the two rules into one; a value instead of „egal“ brings the second one back.
  await page.getByLabel('Felsen vorne für Regel 1 in „Zustand 1“').selectOption('any')
  await expect(page.getByLabel('Felsen vorne für Regel 2 in „Zustand 1“')).toHaveCount(0)
  await page.getByLabel('Felsen vorne für Regel 1 in „Zustand 1“').selectOption('true')
  await expect(page.getByLabel('Felsen vorne für Regel 2 in „Zustand 1“')).toHaveValue('false')
  await goTo(page, 'Debugger')
  await page.getByRole('button', { name: 'Einzelschritt' }).click()
  await expect(status(page)).toHaveText('Normal beendet – Stopp erreicht')
  await expect(page.getByText(/passt keine Regel/)).toHaveCount(0)
})

test('overlapping rules of an older file are shown in table and graph and block the start (PD-006)', async ({
  page,
}) => {
  // The editor never makes two rules for the same case (PD-046); a file from before can have them.
  await buildWalker(page)
  await page.goto('/#/projects')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '„Sandbox-Projekt 1“ exportieren' }).click()
  const project = JSON.parse(await readFile(await (await download).path(), 'utf-8')) as {
    id: string
    title: string
    automaton: { transitions: { conditions: Record<string, unknown> }[] }
  }
  project.id = 'older-file'
  project.title = 'Alte Datei'
  const first = project.automaton.transitions[0]
  if (first === undefined) throw new Error('no rule in the export')
  first.conditions = { ...first.conditions, rockFront: 'any' }
  await page.getByLabel('Projekt importieren', { exact: true }).setInputFiles({
    name: 'alte-datei.pmproject.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(project)),
  })
  await page
    .getByRole('region', { name: 'Import prüfen' })
    .getByRole('button', { name: 'Importieren' })
    .click()
  await page.getByRole('button', { name: '„Alte Datei“ öffnen' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sandbox' })).toBeVisible()
  await goTo(page, 'Tabelle')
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
  await changeAction(details, 2, 'Zustand 1', 1, 'turnLeft')
  await goTo(page, 'Tabelle')
  await expect(page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“')).toHaveValue('s2')
  await expect(actionTile(page.locator('tr[data-rule-id="t2"]'), 2, 'Zustand 1', 1, 'turnLeft')).toBeVisible()
  // The label follows the committed name, so keep one locator while typing.
  const nameInput = page.getByLabel('Name von „Zustand 2“')
  await nameInput.fill('Drehen')
  await nameInput.press('Enter')
  await expect(page.getByLabel('Name von „Drehen“')).toBeVisible()
  await goTo(page, 'Graph')
  await expect(page.locator('.graph-node', { hasText: 'Drehen' })).toBeVisible()
})

test('#7 the same action is appended several times, by touch too, also in the graph details', async ({
  page,
}, testInfo) => {
  const press = async (target: Locator) => {
    if (testInfo.project.use.hasTouch === true) await target.tap()
    else await target.click()
  }
  await buildWalker(page)
  // With a second state, the self-loop „Regel 2“ does not run across its own label.
  await page.getByRole('button', { name: 'Zustand hinzufügen' }).click()
  await goTo(page, 'Graph')
  await page.locator('.edge-label', { hasText: 'Regel 2' }).click()
  const details = page.getByRole('region', { name: 'Regel bearbeiten' })
  await press(details.getByRole('button', { name: 'Weitere Aktion für Regel 2 in „Zustand 1“' }))
  const forward = details
    .getByRole('group', { name: 'Aktion anhängen an Regel 2 in „Zustand 1“' })
    .getByRole('button', { name: 'Vorwärts', exact: true })
  await press(forward)
  await press(forward)
  await goTo(page, 'Tabelle')
  for (const n of [1, 2, 3]) await expect(actionTile(page, 2, 'Zustand 1', n, 'move')).toBeVisible()
  // The tiles run left to right (PD-050); the next state stands in the same row, on phones in
  // the line „→ weiter mit“ right below it (PD-053).
  const first = await actionTile(page, 2, 'Zustand 1', 1).boundingBox()
  const second = await actionTile(page, 2, 'Zustand 1', 2).boundingBox()
  expect(second?.x ?? 0).toBeGreaterThan(first?.x ?? 0)
  const row =
    (page.viewportSize()?.width ?? 0) <= 600
      ? page.locator('tr[data-rule-id="t2"] + tr.rule-target-row')
      : page.locator('tr[data-rule-id="t2"]')
  await expect(row.getByLabel('Folgezustand für Regel 2 in „Zustand 1“')).toBeVisible()
})

test('#23 the page and the graph stay light on a device in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await buildWalker(page)
  await goTo(page, 'Graph')
  await expect(page.locator('.graph-node')).toHaveCount(2)
  const colors = await page.evaluate(() => {
    const flow = document.querySelector('.program-graph .react-flow')
    const button = document.querySelector('.program-graph .react-flow__controls-button')
    if (flow === null || button === null) throw new Error('graph not rendered')
    return {
      scheme: getComputedStyle(document.documentElement).colorScheme,
      flow: getComputedStyle(flow).colorScheme,
      pane: getComputedStyle(flow).backgroundColor,
      button: getComputedStyle(button).backgroundColor,
    }
  })
  expect(colors).toEqual({
    scheme: 'light',
    flow: 'light',
    pane: 'rgba(0, 0, 0, 0)',
    button: 'rgb(254, 254, 254)',
  })
})

test('#17 editing the program during a run resets the debugger; undo restores the rule', async ({ page }) => {
  await buildWalker(page)
  await goTo(page, 'Debugger')
  const debuggerPanel = page.getByRole('region', { name: 'Simulation und Debugger' })
  await page.getByRole('button', { name: 'Einzelschritt' }).click()
  await expect(status(page)).toHaveText('Angehalten')
  // Rules are changed, not deleted (PD-046): rule 2 turns instead of walking.
  await goTo(page, 'Tabelle')
  await changeAction(page, 2, 'Zustand 1', 1, 'turnLeft')
  await goTo(page, 'Debugger')
  await expect(status(page)).toHaveText('Noch nicht gestartet')
  await expect(
    debuggerPanel.getByRole('status').filter({ hasText: 'Programm oder Garten geändert' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Zurücksetzen' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Einzelschritt' })).toBeEnabled()
  await goTo(page, 'Tabelle')
  await page.getByRole('button', { name: 'Rückgängig' }).last().click()
  await expect(actionTile(page, 2, 'Zustand 1', 1, 'move')).toBeVisible()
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
    expect(await axeViolations(page, view)).toEqual([])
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
  await expect(banner).toContainText('Übungskopie des Gartens')
  await banner.getByRole('button', { name: 'Zurücksetzen' }).click()
  await expect(banner).toHaveCount(0)
  await goTo(page, 'Garten')
  await expect(page.getByRole('region', { name: 'Objekte im Garten' })).toContainText(
    'Panda auf Feld (3 | 3), Blick nach unten',
  )
})

test('the mouse wheel over the graph scrolls the page and does not zoom (ADR-038)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'no mouse wheel on phones')
  await openView(page, 'graph')
  const graph = page.locator('.program-graph')
  const viewport = graph.locator('.react-flow__viewport')
  await expect(viewport).toBeVisible()
  await expect(graph.locator('.react-flow__node').first()).toBeVisible()
  // Wait until the initial "fit view" has happened and settled before comparing: React Flow starts
  // at translate(0px) scale(1); a slow browser (WebKit on the Linux CI runner) kept that for over
  // 300 ms and fitted only after the wheel.
  await expect(viewport).not.toHaveAttribute('style', /translate\(0px\) scale\(1\)/)
  let transform = await viewport.getAttribute('style')
  await expect
    .poll(async () => {
      const previous = transform
      await page.waitForTimeout(300)
      transform = await viewport.getAttribute('style')
      return transform === previous
    })
    .toBe(true)
  await graph.scrollIntoViewIfNeeded()
  const box = await graph.boundingBox()
  if (box === null) throw new Error('graph not visible')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3)
  const hintShown = graph.locator('.wheel-hint.is-visible').waitFor({ state: 'attached' })
  // The page or, on wide screens, the program column around the graph scrolls.
  const scrolled = () =>
    page.evaluate(() => window.scrollY + (document.querySelector('.sandbox-program')?.scrollTop ?? 0))
  const before = await scrolled()
  // Scroll towards the side with room left (narrow pages may already be at the bottom).
  const atBottom = await page.evaluate(
    () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
  )
  await page.mouse.wheel(0, atBottom ? -300 : 300)
  await expect.poll(async () => Math.abs((await scrolled()) - before)).toBeGreaterThan(0)
  expect(await viewport.getAttribute('style')).toBe(transform)
  await hintShown
})

test('wide screens: world, program and debugger are usable together without scrolling (ADR-038)', async ({
  page,
}) => {
  test.skip(narrow(page), 'one view per page on narrow screens')
  await buildWalker(page)
  const step = page.getByRole('button', { name: 'Einzelschritt' })
  await step.click()
  // Scroll the world into view once; from then on stepping needs no scrolling.
  await page.locator('.world-canvas').scrollIntoViewIfNeeded()
  const scrollY = await page.evaluate(() => window.scrollY)
  const inView = async (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((e) => {
        const r = e.getBoundingClientRect()
        // One pixel of tolerance for sub-pixel layout (Firefox).
        return r.top >= -1 && r.bottom <= window.innerHeight + 1
      })
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('Escape')
    await step.evaluate((b: HTMLButtonElement) => {
      b.click()
    })
    await expect(page.locator('tr.is-last-rule')).toHaveCount(1)
    expect(await inView('.world-canvas')).toBe(true)
    expect(await inView('.debugger.is-dock')).toBe(true)
    // The column follows the rule just used.
    expect(await inView('tr.is-last-rule')).toBe(true)
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollY)
  // The dock never covers the world.
  const dockTop = await page.locator('.debugger.is-dock').evaluate((e) => e.getBoundingClientRect().top)
  const worldBottom = await page.locator('.world-canvas').evaluate((e) => e.getBoundingClientRect().bottom)
  expect(worldBottom).toBeLessThanOrEqual(dockTop)
})

test('the diagram arranges itself; after moving a state "Automatisch anordnen" restores it (ADR-039)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'fine pointer dragging is not required on phones (PD-010)')
  await buildWalker(page)
  await page.getByRole('button', { name: 'Zustand hinzufügen' }).click()
  await goTo(page, 'Graph')
  const arrange = page.getByRole('button', { name: 'Automatisch anordnen' })
  await expect(arrange).toBeDisabled()
  // No state lies on another one.
  const boxes = await page
    .locator('.react-flow__node')
    .evaluateAll((nodes) =>
      nodes.map((n) => n.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height })),
    )
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1))
      expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true)
  // The diagram starts at a readable zoom from the start state (PD-061); show all of it first.
  await page.getByRole('button', { name: 'Ganzes Diagramm zeigen' }).click()
  const node = page.locator('.react-flow__node', { hasText: 'Zustand 2' })
  await node.scrollIntoViewIfNeeded()
  // Position in diagram coordinates (independent of page scrolling and zoom).
  const position = () => node.evaluate((e) => (e as HTMLElement).style.transform)
  const arranged = await position()
  const before = await node.boundingBox()
  if (before === null) throw new Error('node not visible')
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2)
  await page.mouse.down()
  await page.mouse.move(before.x + before.width / 2 + 60, before.y + before.height / 2 + 80, { steps: 5 })
  await page.mouse.up()
  await expect(arrange).toBeEnabled()
  expect(await position()).not.toBe(arranged)
  await arrange.click()
  await expect(arrange).toBeDisabled()
  await expect.poll(position).toBe(arranged)
})
