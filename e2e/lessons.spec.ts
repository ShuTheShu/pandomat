// "Einführung" before a level (owner feedback, PD-016, ADR-046) in every browser/viewport project:
// the first visit of a new level shows its introduction, examples with the real editor can be
// tried, renaming states and the graph view are introduced, and the demo says what it does.
import { expect, test, type Page } from '@playwright/test'
import { axeViolations } from './support'

const escapeRegExp = (text: string) => text.replace(/[?.()[\]\\^$*+{}|]/g, (c) => `\\${c}`)
const station = (page: Page, title: string) =>
  page.getByRole('link', { name: new RegExp(`^(Level \\d+: |Knobel )?${escapeRegExp(title)}\\s*,`) })
const example = (page: Page, heading: string) =>
  page.getByRole('region', { name: `Beispielprogramm: ${heading}` })
const task = (page: Page, heading: string) =>
  page
    .locator('.lesson-section', { has: page.getByRole('heading', { name: heading }) })
    .locator('.lesson-task')

async function expectAccessible(page: Page, label: string): Promise<void> {
  await page.waitForLoadState('networkidle')
  // Measured against the visible width: on emulated phones `innerWidth` grows with the page and
  // would hide an overflow (it did, while the example widened the page).
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, `${label}: horizontal overflow`).toBeLessThanOrEqual(0)
  expect(await axeViolations(page, label)).toEqual([])
}

test('a new level shows its introduction first, the puzzle afterwards', async ({ page }) => {
  await page.goto('/#/learn')
  await station(page, 'Blüte ablegen').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Dein erstes Programm' })).toBeVisible()
  await expect(page.getByText('Danach kommt das Level „Blüte ablegen“.')).toBeVisible()
  // The terms of the level are explained in the sections.
  await expect(page.getByText('Ein Programm aus Zuständen und Regeln.')).toBeVisible()
  await expectAccessible(page, 'introduction L04')

  // The example is the real editor; the task notices when it is done.
  const tryIt = task(page, 'Zustände und Regeln')
  await expect(tryIt).not.toContainText('Geschafft!')
  await example(page, 'Zustände und Regeln')
    .getByLabel('Aktion von Regel 1 in „Zustand 1“')
    .selectOption('turnRight')
  await expect(tryIt).toContainText('Geschafft!')

  await page.getByRole('link', { name: "Los geht's: „Blüte ablegen“" }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Blüte ablegen' })).toBeVisible()
  // The example never reached the learner's program.
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  await expect(page.getByText('Noch keine Regel.')).toBeVisible()

  // Seen once: the path map opens the puzzle directly; the task links back to the introduction.
  await page.goto('/#/learn')
  await station(page, 'Blüte ablegen').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Blüte ablegen' })).toBeVisible()
  await page.getByRole('link', { name: 'Einführung noch einmal ansehen' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Dein erstes Programm' })).toBeVisible()
})

test('renaming states and adding states are introduced with examples to try', async ({ page }) => {
  await page.goto('/#/learn/L47-anleitung-zwei-schritte/intro')
  await expect(page.getByRole('heading', { level: 1, name: 'Mehrere Schritte nacheinander' })).toBeVisible()

  const rename = example(page, 'Zustände umbenennen')
  const name = rename.getByRole('textbox', { name: 'Name von „Zustand 1“' })
  await name.fill('losgehen')
  await name.press('Enter')
  await expect(rename.getByRole('textbox', { name: 'Name von „losgehen“' })).toBeVisible()
  await expect(task(page, 'Zustände umbenennen')).toContainText('Geschafft!')

  const add = example(page, 'Neue Zustände anlegen')
  await add.getByRole('button', { name: 'Zustand hinzufügen' }).click()
  await expect(task(page, 'Neue Zustände anlegen')).toContainText('Geschafft!')
  // "Beispiel zurücksetzen" brings the example back; the task is open again.
  await page
    .locator('.lesson-section', { has: page.getByRole('heading', { name: 'Neue Zustände anlegen' }) })
    .getByRole('button', { name: 'Beispiel zurücksetzen' })
    .click()
  await expect(add.locator('.state-section')).toHaveCount(1)
  await expect(task(page, 'Neue Zustände anlegen')).not.toContainText('Geschafft!')
  await expectAccessible(page, 'introduction L47')
})

test('the graph view is introduced: the example switches between table and graph', async ({ page }) => {
  await page.goto('/#/learn/L49-anleitung-erst-bluete-dann-felsen/intro')
  const graphTask = task(page, 'Die Graph-Ansicht')
  await expect(graphTask).not.toContainText('Geschafft!')
  const view = page.getByRole('group', { name: 'Ansicht des Beispiels' })
  await view.getByRole('button', { name: 'Graph' }).click()
  await expect(view.getByRole('button', { name: 'Graph' })).toHaveAttribute('aria-pressed', 'true')
  await expect(example(page, 'Die Graph-Ansicht').locator('.react-flow')).toBeVisible()
  await expect(graphTask).toContainText('Geschafft!')
  await expectAccessible(page, 'introduction L49 graph')
})

test('from the introduction to the demo, which says what it does instead of "Hier!"', async ({ page }) => {
  await page.goto('/#/learn/L04-bluete-ablegen/intro')
  await page.getByRole('button', { name: 'Erst die Vorführung ansehen' }).click()
  await expect(page.getByRole('heading', { name: 'Vorführung: So geht es' })).toBeVisible()
  const pointer = page.locator('.guide-pointer')
  await expect(pointer).toContainText('Regel … hinzufügen')
  await expect(pointer).not.toContainText('Hier!')
})

test('"Was muss ich jetzt tun?" also writes the step next to the element, on every screen', async ({
  page,
}) => {
  // Owner feedback: in "Blüte ablegen", step 2 of 4 still said only "Hier!" on wide screens.
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  const help = page.getByRole('button', { name: 'Was muss ich jetzt tun?' })
  if (await help.isVisible()) await help.click()
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  const pointer = page.locator('.guide-pointer')
  await expect(pointer).toContainText('Wähle bei „Aktion“ den Eintrag „Blüte ablegen“.')
  await expect(pointer).not.toContainText('Hier!')
})
