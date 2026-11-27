// The continuous acceptance run of docs/specification/acceptance-criteria.md ("Ein durchgehender
// Abnahmelauf") for the web version: create a level with an 8×8 world and all four object kinds, add
// a test world, build a program with two states and own sensors, run, step back, analyse the failure
// in the other world, fix the program, pass all worlds, see the progress, reload, reopen, export and
// import the level and reproduce the solution. Android follows in M8.
import { expect, test, type Page } from '@playwright/test'
import { appendAction, clickCell, openWorldEditor } from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024

async function view(page: Page, name: 'Aufgabe' | 'Tabelle' | 'Debugger'): Promise<void> {
  if (narrow(page)) await page.getByRole('link', { name, exact: true }).click()
}

async function place(page: Page, tool: string, x: number, y: number): Promise<void> {
  const canvas = await openWorldEditor(page, false)
  await page.getByRole('radio', { name: tool }).check({ force: true })
  await clickCell(page, canvas, x, y)
}

const sensors = (page: Page, state: string) =>
  page.getByRole('group', { name: `Aktive Sensoren von „${state}“` })
const condition = (page: Page, sensor: string, rule: number, state: string) =>
  page.getByLabel(`${sensor} für Regel ${String(rule)} in „${state}“`)
const target = (page: Page, rule: number, state: string) =>
  page.getByLabel(`Folgezustand für Regel ${String(rule)} in „${state}“`)
const action = (page: Page, rule: number, state: string) =>
  page.getByLabel(`Aktion von Regel ${String(rule)} in „${state}“`)

async function testWorld(page: Page, world: string): Promise<string> {
  await view(page, 'Aufgabe')
  const stage = page.locator('.level-stage')
  await stage.getByRole('tab', { name: new RegExp(`^${world} – `) }).click()
  await stage.getByLabel('Tempo').selectOption('max')
  await stage.getByRole('button', { name: `„${world}“ testen` }).click()
  const banner = stage.locator('.result-banner')
  await expect(banner).toBeVisible({ timeout: 20_000 })
  return (await banner.textContent()) ?? ''
}

test('the continuous acceptance run of the web version', async ({ page }) => {
  test.setTimeout(180_000)

  // 1. New custom level; the new level has an 8×8 world with the panda at (3|3) looking south.
  await page.goto('/#/create')
  await page.getByRole('button', { name: 'Neues Level' }).click()
  const title = page.getByLabel('Titel', { exact: true })
  await title.fill('Abnahmelauf')
  await title.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Level bearbeiten: Abnahmelauf' })).toBeVisible()
  const objects = page.getByRole('region', { name: 'Objekte im Garten' })
  await expect(objects).toContainText('Größe: 8 × 8')

  // 2. Main world: rock south of the panda, blossom to the east of the turn, a bonsai aside.
  await place(page, 'Felsen', 3, 6)
  await place(page, 'Grüner Bambus', 6, 5)
  await place(page, 'Bonsai', 0, 0)
  await expect(objects).toContainText('1 Felsen')
  await expect(objects).toContainText('1 Bonsai')
  await expect(objects).toContainText('1 Bambus')
  const criteria = page.getByRole('region', { name: 'Ziele für „Hauptgarten“' })
  await criteria.getByRole('button', { name: 'Ziel hinzufügen' }).click()
  await criteria.getByLabel('Art des Ziels 1').selectOption('noBlossomsRemaining')
  await expect(criteria).toContainText('Kein Bambus')

  // 3. A second test world: the blossom lies on the way south instead.
  await page.getByRole('button', { name: '„Hauptgarten“ duplizieren' }).click()
  await page.getByRole('radio', { name: '„Kopie von Hauptgarten“ bearbeiten' }).check()
  await place(page, 'Entfernen', 6, 5)
  await place(page, 'Grüner Bambus', 3, 4)
  await expect(page.getByRole('region', { name: 'Prüfung des Levels' })).toContainText(
    'Das Level ist gültig.',
  )

  // 4. Program with two states, each with its own sensors – first with a bug: state 1 ignores
  //    blossoms on the way south.
  await page.getByRole('link', { name: 'Ausprobieren' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Abnahmelauf' })).toBeVisible()
  await view(page, 'Tabelle')
  await page.getByRole('button', { name: 'Zustand hinzufügen' }).click()
  // A sensor brings one rule per answer, „ja“ first (PD-046); new rules stop and do nothing.
  await sensors(page, 'Zustand 1').getByRole('checkbox', { name: 'Felsen vorne' }).check()
  await expect(condition(page, 'Felsen vorne', 1, 'Zustand 1')).toHaveValue('true')
  await expect(condition(page, 'Felsen vorne', 2, 'Zustand 1')).toHaveValue('false')
  await appendAction(page, 1, 'Zustand 1', 'turnLeft')
  await target(page, 1, 'Zustand 1').selectOption({ label: 'Zustand 2' })
  await appendAction(page, 2, 'Zustand 1', 'move')
  await target(page, 2, 'Zustand 1').selectOption({ label: 'Zustand 1' })
  await sensors(page, 'Zustand 2').getByRole('checkbox', { name: 'Auf Bambus' }).check()
  await expect(condition(page, 'Auf Bambus', 1, 'Zustand 2')).toHaveValue('true')
  await appendAction(page, 1, 'Zustand 2', 'pickBlossom')
  await expect(target(page, 1, 'Zustand 2')).toHaveValue('STOP')
  await appendAction(page, 2, 'Zustand 2', 'move')
  await target(page, 2, 'Zustand 2').selectOption({ label: 'Zustand 2' })

  // 5. Main world passes.
  expect(await testWorld(page, 'Hauptgarten')).toContain('Bestanden!')

  // 6. Single step and step back in the debugger.
  await page.locator('.level-stage').getByRole('button', { name: 'Zurücksetzen' }).click()
  await view(page, 'Debugger')
  await page.getByRole('button', { name: 'Einzelschritt' }).click()
  await page.getByRole('button', { name: 'Einzelschritt' }).click()
  await expect(page.locator('.debugger-info')).toContainText('2 von höchstens')
  await page.getByRole('button', { name: 'Schritt zurück' }).click()
  await expect(page.locator('.debugger-info')).toContainText('1 von höchstens')

  // 7. The other world fails: the panda walks over the blossom and never stops.
  const failure = await testWorld(page, 'Kopie von Hauptgarten')
  expect(failure).toContain('Puh, das dauert zu lange!')

  // 8. Fix: state 1 also looks for blossoms.
  await view(page, 'Tabelle')
  //    The new sensor splits both rules (PD-046): 1 rock+bamboo, 2 rock, 3 free+bamboo, 4 free.
  await sensors(page, 'Zustand 1').getByRole('checkbox', { name: 'Auf Bambus' }).check()
  await expect(condition(page, 'Auf Bambus', 4, 'Zustand 1')).toHaveValue('false')
  //    „egal“ on rule 1 takes over the case of rule 3, which disappears.
  await condition(page, 'Felsen vorne', 1, 'Zustand 1').selectOption('any')
  await expect(page.getByLabel('Felsen vorne für Regel 4 in „Zustand 1“')).toHaveCount(0)
  await action(page, 1, 'Zustand 1').selectOption('pickBlossom')
  await target(page, 1, 'Zustand 1').selectOption('STOP')

  // 9. All required worlds pass; the progress is visible.
  expect(await testWorld(page, 'Kopie von Hauptgarten')).toContain('Bestanden!')
  await page.getByRole('button', { name: 'Alle Gärten testen (2 Gärten)' }).click()
  await expect(page.locator('.level-summary')).toContainText('Level geschafft!')
  await expect(page.locator('.level-header')).toContainText('Abgeschlossen ✓')
  await expect(page.locator('.save-indicator')).toContainText('Gespeichert', { timeout: 10_000 })

  // 10. Restart: progress and the program are still there.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Abnahmelauf' })).toBeVisible()
  await expect(page.locator('.level-header')).toContainText('Abgeschlossen ✓')
  await view(page, 'Tabelle')
  await expect(condition(page, 'Felsen vorne', 1, 'Zustand 1')).toHaveValue('any')

  // 11. Export the level, delete it, import it again and reproduce the solution.
  await page.goto('/#/create')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '„Abnahmelauf“ exportieren' }).click()
  const file = await (await download).path()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: '„Abnahmelauf“ löschen' }).click()
  await expect(page.getByRole('button', { name: '„Abnahmelauf“ löschen' })).toHaveCount(0)
  await page.getByLabel('Level oder Paket importieren').setInputFiles(file)
  const review = page.getByRole('region', { name: 'Import prüfen' })
  await expect(review).toContainText('Level „Abnahmelauf“ – neu')
  await review.getByRole('button', { name: 'Importieren' }).click()
  await page.getByRole('link', { name: 'Lernen', exact: true }).click()
  await page.getByRole('link', { name: /^Abnahmelauf/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Abnahmelauf' })).toBeVisible()
  // The program of the level is stored with the learner's work and is reused for the same level.
  await view(page, 'Tabelle')
  await expect(condition(page, 'Felsen vorne', 1, 'Zustand 1')).toHaveValue('any')
  expect(await testWorld(page, 'Hauptgarten')).toContain('Bestanden!')
  await page.getByRole('button', { name: 'Alle Gärten testen (2 Gärten)' }).click()
  await expect(page.locator('.level-summary')).toContainText('Level geschafft!')
})
