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
  // No line about the next level: it did not help (owner feedback, ADR-047).
  await expect(page.getByText(/Danach kommt das Level/)).toHaveCount(0)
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

  await page.getByRole('link', { name: 'Ich probiere es gleich selbst' }).click()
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
  await page.getByRole('button', { name: 'Erst zuschauen: Vorführung' }).click()
  await expect(page.getByRole('heading', { name: 'Vorführung: So geht es' })).toBeVisible()
  const pointer = page.locator('.guide-pointer')
  await expect(pointer).toContainText('Regel … hinzufügen')
  await expect(pointer).not.toContainText('Hier!')
})

test('"Ich komme gar nicht weiter" also writes the step next to the element, on every screen', async ({
  page,
}) => {
  // Owner feedback: in "Blüte ablegen", step 2 of 4 still said only "Hier!" on wide screens.
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  // The first program level opens "Hilfe" by itself the first time (introduction, ADR-043).
  const help = page.getByRole('button', { name: 'Hilfe', exact: true })
  if (await help.isVisible()) await help.click()
  const stuck = page.getByRole('button', { name: 'Ich komme gar nicht weiter' })
  if ((await stuck.getAttribute('aria-pressed')) !== 'true') await stuck.click()
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  const pointer = page.locator('.guide-pointer')
  await expect(pointer).toContainText('Wähle bei „Aktion“ den Eintrag „Blüte ablegen“.')
  await expect(pointer).not.toContainText('Hier!')
})

test('the introduction ends with three ways into the level and says that help stays at hand', async ({
  page,
}) => {
  await page.goto('/#/learn/L01-vor-dem-felsen/intro')
  const ways = page.getByRole('contentinfo').or(page.locator('.lesson-actions'))
  await expect(page.getByRole('heading', { name: 'Wie möchtest du anfangen?' })).toBeVisible()
  await expect(ways.getByRole('button', { name: 'Erst zuschauen: Vorführung' })).toBeVisible()
  await expect(ways.getByRole('link', { name: 'Ich probiere es gleich selbst' })).toBeVisible()
  await expect(page.getByText(/Im Level hilft dir jederzeit der Knopf „Hilfe“/)).toBeVisible()
  // Step by step: the level opens with "Ich komme gar nicht weiter".
  await ways.getByRole('button', { name: 'Schritt für Schritt mit Anleitung' }).click()
  const help = page.getByRole('region', { name: 'Hilfe', exact: true })
  await expect(help.getByRole('button', { name: 'Ich komme gar nicht weiter' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(help.locator('.guide-text')).toContainText('Setze bei Zustand 1 den Haken bei „Felsen vorne“')
  // A level without a guide offers only to try it alone.
  await page.goto('/#/learn/L03-zwei-blueten/intro')
  await expect(page.getByRole('link', { name: 'Ich probiere es gleich selbst' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Schritt für Schritt mit Anleitung' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Erst zuschauen: Vorführung' })).toHaveCount(0)
})

test('"Hilfe" explains why a test failed and what an error means', async ({ page }) => {
  const narrow = (page.viewportSize()?.width ?? 0) < 1024
  // A program that turns forever: the step limit ends the test (walking would hit the rock, an error).
  await page.goto('/#/learn/L06-bluete-vor-felsen/table')
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  await page.getByLabel('Aktion von Regel 1 in „Zustand 1“').selectOption('turnLeft')
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption({ label: 'Zustand 1' })
  if (narrow) await page.goto('/#/learn/L06-bluete-vor-felsen/task')
  await page.locator('.level-stage').getByLabel('Tempo').selectOption('max')
  await page.getByRole('button', { name: '„Hauptwelt“ testen' }).click()
  await expect(page.locator('.result-banner')).toBeVisible({ timeout: 20_000 })
  // Next to the closed help, the question about the failed test is offered at once.
  await page.getByRole('button', { name: 'Warum klappt es nicht?' }).click()
  const help = page.getByRole('region', { name: 'Hilfe', exact: true })
  await expect(help).toContainText('Schrittlimit')
  await expect(help.locator('.help-question').first()).toHaveText('Warum klappt es nicht?')
  // Two rules for the same case: the program has an error, and the help explains it.
  if (narrow) await page.goto('/#/learn/L06-bluete-vor-felsen/table')
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  await help.getByRole('button', { name: 'Erkläre den Fehler' }).click()
  await expect(help).toContainText('Dein Programm hat einen Fehler.')
  await expect(help.getByRole('button', { name: 'Warum klappt es nicht?' })).toHaveCount(0)
})
