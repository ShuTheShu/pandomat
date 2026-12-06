// Path 3 „Panda-Meister“ (PD-079) in every browser/viewport project: choosing a run to Ja in
// „Lauf finden“, a conversion with the automaton to convert beside the task and its guide, and
// jumps without reading added in the table, and removing a jump with the ε-NFA beside the task.
import { expect, test, type Page } from '@playwright/test'
import { axeViolations, clearDockEdge, guideStep } from './support'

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

const L64 = 'L64-finde-einen-lauf'

test('„Lauf finden“: the learner chooses at each bamboo and finds a run to Ja', async ({ page }) => {
  await openLevel(page, L64, narrow(page) ? 'debugger' : 'task')
  const debuggerRegion = page.getByRole('region', { name: 'Simulation und Debugger' })
  await expect(debuggerRegion.getByRole('button', { name: 'Selbst wählen' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  // „Bambus, Bambus, Lücke“ (PD-082): stay in A at the first bamboo, guess B at the second.
  await debuggerRegion.getByRole('button', { name: /Einzelschritt/ }).click()
  const choice = debuggerRegion.getByRole('group', { name: 'Wähle, wie der Lauf weitergeht' })
  await expect(choice).toContainText('Bambus gelesen. Weiter mit A oder mit B?')
  await expectAccessible(page, 'choice of a run')
  await choice.getByRole('button', { name: 'Weiter mit A' }).click()
  await choice.getByRole('button', { name: 'Weiter mit B' }).click()
  await debuggerRegion.getByRole('button', { name: /Einzelschritt/ }).click()
  await expect(page.getByText(/Dieser Lauf endet im Ja-Zustand C – Ja!/).first()).toBeVisible()
  // The one word is found: the level is done.
  await expect(page.getByRole('dialog', { name: 'Super, geschafft!' })).toBeVisible()
  // The found run is saved: after a reload the word is still found (an iPhone app reloads often).
  await page.reload()
  await openLevel(page, L64, 'task')
  const words = page.getByRole('list', { name: 'Beispielwörter' })
  await expect(words.getByRole('button').first()).toContainText('Lauf zum Ja gefunden')
})

test('a conversion shows the automaton to convert and guides to the first set', async ({ page }) => {
  await openLevel(page, 'L74-aus-mengen-werden-zustaende')
  const given = page.getByRole('region', { name: 'Gegebener Automat' })
  await expect(given).toContainText('Nur zum Lesen.')
  await expect(given.getByRole('combobox')).toHaveCount(0)
  await expect(guideStep(page)).toContainText('Nenne ihn „A“.')
  await expectAccessible(page, 'conversion level')
  await given.getByRole('button', { name: 'Graph' }).click()
  await expect(given.getByRole('button', { name: 'Graph' })).toHaveAttribute('aria-pressed', 'true')
})

test('jumps without reading glue two automata to one start', async ({ page }) => {
  const id = 'L79-entweder-oder'
  await openLevel(page, id, narrow(page) ? 'table' : 'task')
  for (const target of ['nur Bambus', 'gerade']) {
    await page.getByRole('button', { name: 'Neue Regel in „Start“' }).click()
    const form = page.getByRole('group', { name: 'Neue Regel in „Start“' })
    await form.getByLabel('Liest').selectOption({ label: '— ohne Lesen' })
    await form.getByLabel('Folgezustand').selectOption({ label: target })
  }
  await expect(page.getByLabel('Sprung ohne Lesen in „Start“')).toHaveCount(2)
  await expectAccessible(page, 'jumps in the table')
  // The start follows both jumps; „Bambus“ then leaves „nur Bambus“ and „ungerade“.
  await openLevel(page, id, narrow(page) ? 'debugger' : 'task')
  const debuggerRegion = page.getByRole('region', { name: 'Simulation und Debugger' })
  await debuggerRegion.getByRole('button', { name: /Einzelschritt/ }).click()
  await expect(debuggerRegion).toContainText('Zustände: nur Bambus, ungerade')
})

test('removing a jump: the automaton with the jump stands beside the task, the guide starts', async ({
  page,
}) => {
  await openLevel(page, 'L83-ohne-spruenge')
  const given = page.getByRole('region', { name: 'Gegebener Automat' })
  // „Mit Sensoren“: a jump reads nothing and does nothing.
  await expect(given.getByRole('row', { name: /egal egal keine Sprung ohne Lesen in „A“: B/ })).toBeVisible()
  // The invitation to a new view belongs to the learner's table, not to the given automaton.
  await expect(given.getByRole('complementary', { name: 'Neu: „Mit Zeichen“.' })).toHaveCount(0)
  await expect(guideStep(page)).toContainText('Nenne den ersten Zustand „A“.')
  await expectAccessible(page, 'removing a jump')
})
