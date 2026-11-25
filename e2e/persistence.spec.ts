// Local storage, projects, backup and file exchange (M6: ADR-018, ADR-025, ADR-032; acceptance
// PROG-05, PROG-06, EDIT-05, criterion 8) in every browser/viewport project.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024

async function waitSaved(page: Page): Promise<void> {
  await expect(page.locator('.save-indicator')).toContainText('Gespeichert', { timeout: 10_000 })
}

/** Builds the walker that solves L01 and tests both worlds. */
async function solveL01(page: Page): Promise<void> {
  await page.goto('/#/learn/L01-vor-dem-felsen/table')
  await page.getByRole('checkbox', { name: 'Felsen vorne' }).check()
  const add = page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' })
  await add.click()
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption('STOP')
  await add.click()
  await page.getByLabel('Aktion zu Regel 2 in „Zustand 1“ hinzufügen').selectOption('move')
  if (narrow(page)) await page.getByRole('link', { name: 'Aufgabe', exact: true }).click()
  const stage = page.locator('.level-stage')
  await stage.getByLabel('Tempo').selectOption('max')
  await stage.getByRole('button', { name: '„Hauptwelt“ testen' }).click()
  await expect(stage.locator('.result-banner')).toContainText('Bestanden!')
  await page.getByRole('button', { name: 'Alle Welten testen (2 Welten)' }).click()
  await expect(page.locator('.level-header')).toContainText('Abgeschlossen ✓')
}

test('progress and the program of a level survive a reload (PROG-05)', async ({ page }) => {
  await solveL01(page)
  await waitSaved(page)
  await page.reload()
  await page.goto('/#/learn')
  await expect(page.getByRole('listitem').filter({ hasText: 'Vor dem Felsen anhalten' })).toContainText(
    'Abgeschlossen ✓',
  )
  await page.goto('/#/learn/L01-vor-dem-felsen/table')
  await expect(page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“')).toHaveValue('STOP')
  await expect(page.getByLabel('Felsen vorne für Regel 2 in „Zustand 1“')).toHaveValue('false')
})

test('sandbox projects are stored, listed, switched and restored after a reload', async ({ page }) => {
  await page.goto('/#/sandbox/table')
  await page.getByRole('button', { name: 'Zustand hinzufügen' }).click()
  await waitSaved(page)
  await page.reload()
  await page.goto('/#/projects')
  const card = page.getByRole('listitem').filter({ hasText: 'Sandbox-Projekt 1' })
  await expect(card).toContainText('In der Sandbox geöffnet')
  await page.getByRole('button', { name: 'Neues Sandbox-Projekt' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sandbox' })).toBeVisible()
  await expect(page.getByRole('table', { name: 'Regeln von „Zustand 2“' })).toHaveCount(0)

  await page.goto('/#/projects')
  await card.getByRole('button', { name: '„Sandbox-Projekt 1“ öffnen' }).click()
  await expect(page.getByRole('table', { name: 'Regeln von „Zustand 2“' })).toBeVisible()

  await page.goto('/#/projects')
  const title = card.getByLabel('Name des Projekts')
  await title.fill('Mein Garten')
  await title.press('Enter')
  await expect(page.getByRole('listitem').filter({ hasText: 'Mein Garten' })).toBeVisible()
  await expectAccessible(page, 'projects')
})

test('a backup restores everything in a fresh browser; importing it again finds nothing new (PROG-06)', async ({
  page,
  browser,
}) => {
  await solveL01(page)
  await page.goto('/#/create')
  await page.getByRole('button', { name: 'Neues Level' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Level bearbeiten: Neues Level' })).toBeVisible()
  await waitSaved(page)

  await page.goto('/#/settings')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Backup exportieren' }).click()
  const file = await (await download).path()
  expect((await download).suggestedFilename()).toMatch(
    /^panda-garden-backup-\d{4}-\d{2}-\d{2}\.pgbackup\.json$/,
  )
  await expect(page.getByText('Letztes Backup:')).toBeVisible()

  // Same browser: every item is identical, nothing is overwritten.
  await page.getByLabel('Backup einlesen').setInputFiles(file)
  const review = page.getByRole('region', { name: 'Import prüfen' })
  await expect(review).toContainText('bereits vorhanden (identisch)')
  await expect(review.getByRole('radio', { name: 'Vorhandenes ersetzen' })).toHaveCount(0)
  await review.getByRole('button', { name: 'Importieren' }).click()
  await expect(page.getByText('Import abgeschlossen: 0 hinzugefügt')).toBeVisible()

  // A fresh browser (no local data) gets projects, levels and progress back.
  const fresh = await browser.newContext()
  const other = await fresh.newPage()
  await other.goto('/#/settings')
  await other.getByLabel('Backup einlesen').setInputFiles(file)
  await other
    .getByRole('region', { name: 'Import prüfen' })
    .getByRole('button', { name: 'Importieren' })
    .click()
  await expect(other.getByText('Import abgeschlossen:')).toBeVisible()
  await other.goto('/#/learn')
  await expect(other.getByRole('listitem').filter({ hasText: 'Vor dem Felsen anhalten' })).toContainText(
    'Abgeschlossen ✓',
  )
  await expect(
    other.getByRole('region', { name: 'Eigene Level' }).getByRole('link', { name: 'Neues Level' }),
  ).toBeVisible()
  await fresh.close()
})

test('a custom level is exported, deleted and imported again unchanged (EDIT-05)', async ({ page }) => {
  await page.goto('/#/create')
  await page.getByRole('button', { name: 'Neues Level' }).click()
  const title = page.getByLabel('Titel', { exact: true })
  await title.fill('Mein Exportlevel')
  await title.press('Enter')
  await page.getByRole('link', { name: 'Zur Liste der eigenen Level' }).click()

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '„Mein Exportlevel“ exportieren' }).click()
  expect((await download).suggestedFilename()).toBe('mein-exportlevel.pglevel.json')
  const file = await (await download).path()

  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: '„Mein Exportlevel“ löschen' }).click()
  await expect(page.getByRole('button', { name: '„Mein Exportlevel“ löschen' })).toHaveCount(0)

  await page.getByLabel('Level oder Paket importieren').setInputFiles(file)
  const review = page.getByRole('region', { name: 'Import prüfen' })
  await expect(review).toContainText('Level „Mein Exportlevel“ – neu')
  await review.getByRole('button', { name: 'Importieren' }).click()
  await expect(page.getByRole('button', { name: '„Mein Exportlevel“ exportieren' })).toBeVisible()

  // Importing the same file again: identical, nothing to do.
  await page.getByLabel('Level oder Paket importieren').setInputFiles(file)
  await expect(review).toContainText('bereits vorhanden (identisch)')
})

test('broken and foreign files are rejected with a clear message', async ({ page }) => {
  await page.goto('/#/create')
  const input = page.getByLabel('Level oder Paket importieren')
  await input.setInputFiles({
    name: 'kaputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"format": '),
  })
  await expect(page.getByRole('alert')).toContainText('„kaputt.json“ wurde nicht importiert')
  await expect(page.getByRole('alert')).toContainText('Datei nicht lesbar')
  await input.setInputFiles({
    name: 'fremd.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'panda-garden-project', schemaVersion: 1 })),
  })
  await expect(page.getByRole('alert')).toContainText('Unbekanntes Format')
  await expect(page.getByRole('region', { name: 'Import prüfen' })).toHaveCount(0)
})

/** PD-010: no serious/critical WCAG 2.2 AA violations and no horizontal overflow. */
async function expectAccessible(page: Page, label: string): Promise<void> {
  await page.waitForLoadState('networkidle')
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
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

test('"Bewegung reduzieren" in the settings applies at once and survives a reload (PD-010)', async ({
  page,
}) => {
  await page.goto('/#/settings')
  const toggle = page.getByRole('checkbox', { name: 'Bewegung reduzieren' })
  await expect(toggle).not.toBeChecked()
  await toggle.check()
  await expect(page.locator('html')).toHaveClass(/reduce-motion/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/reduce-motion/)
  await expect(page.getByRole('checkbox', { name: 'Bewegung reduzieren' })).toBeChecked()
})

test('settings and projects pages pass axe', async ({ page }) => {
  await page.goto('/#/settings')
  await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen und Hilfe' })).toBeVisible()
  await expectAccessible(page, 'settings')
})
