// Path 3 „Panda-Meister“ (PD-079) in every browser/viewport project: choosing a run to Ja in
// „Lauf finden“, and a conversion with the automaton to convert beside the task and its guide.
import { expect, test, type Page } from '@playwright/test'
import { axeViolations, guideStep } from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024

async function openLevel(page: Page, id: string, view: 'task' | 'debugger' = 'task'): Promise<void> {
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
  expect(await axeViolations(page, label)).toEqual([])
}

const L64 = 'L64-finde-einen-lauf'

test('„Lauf finden“: the learner chooses at a bamboo and finds a run to Ja', async ({ page }) => {
  await openLevel(page, L64, narrow(page) ? 'debugger' : 'task')
  const debuggerRegion = page.getByRole('region', { name: 'Simulation und Debugger' })
  await expect(debuggerRegion.getByRole('button', { name: 'Selbst wählen' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  // „Lücke, Bambus, Lücke“: the gap has one rule, the bamboo asks.
  await debuggerRegion.getByRole('button', { name: /Einzelschritt/ }).click()
  const choice = debuggerRegion.getByRole('group', { name: 'Wähle, wie der Lauf weitergeht' })
  await expect(choice).toContainText('Bambus gelesen. Weiter mit A oder mit B?')
  await expectAccessible(page, 'choice of a run')
  await choice.getByRole('button', { name: 'Weiter mit B' }).click()
  await debuggerRegion.getByRole('button', { name: /Einzelschritt/ }).click()
  await expect(page.getByText(/Dieser Lauf endet im Ja-Zustand C – Ja!/).first()).toBeVisible()
  if (narrow(page)) await openLevel(page, L64, 'task')
  const words = page.getByRole('list', { name: 'Beispielwörter' })
  await expect(words.getByRole('button').first()).toContainText('Lauf zum Ja gefunden')
  await expect(words.getByRole('button').nth(1)).toContainText('Lauf zum Ja finden')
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
