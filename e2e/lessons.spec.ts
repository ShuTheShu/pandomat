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

test('the book station before a level opens its introduction, the level station skips it', async ({
  page,
}) => {
  await page.goto('/#/learn')
  await page.getByRole('link', { name: /^Einführung: Dein erstes Programm/ }).click()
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
  await expect(page.getByRole('heading', { level: 1, name: 'Bambus pflanzen' })).toBeVisible()
  // The example never reached the learner's program.
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  await expect(page.getByText('Noch keine Regel.')).toBeVisible()

  // The book station now says it was read; the level station opens the puzzle directly.
  await page.goto('/#/learn')
  await expect(page.getByRole('link', { name: /^Einführung: Dein erstes Programm/ })).toHaveAccessibleName(
    /, gelesen/,
  )
  await station(page, 'Bambus pflanzen').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Bambus pflanzen' })).toBeVisible()
  await page.getByRole('link', { name: 'Einführung noch einmal ansehen' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Dein erstes Programm' })).toBeVisible()
})

test('renaming states and adding states are introduced with examples to try', async ({ page }) => {
  // Since action sequences are allowed again (PD-011), states are introduced with the change of
  // state in L49; L47 introduces several actions in one rule.
  await page.goto('/#/learn/L49-anleitung-erst-bluete-dann-felsen/intro')
  await expect(page.getByRole('heading', { level: 1, name: 'Zustandswechsel und der Graph' })).toBeVisible()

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
  await expectAccessible(page, 'introduction L49 states')
})

test('„egal“ is introduced with an example to try (tester feedback #24)', async ({ page }) => {
  await page.goto('/#/learn/L03-zwei-blueten/intro')
  await expect(page.getByRole('heading', { level: 1, name: '„egal“ und der Debugger' })).toBeVisible()
  const any = example(page, '„egal“')
  await expect(task(page, '„egal“')).not.toContainText('Geschafft!')
  await any.getByLabel('Auf Bambus für Regel 1 in „Umschauen“').selectOption('any')
  await expect(task(page, '„egal“')).toContainText('Geschafft!')
  await expectAccessible(page, 'introduction L03')
})

test('several actions in one rule are introduced with an example to try (PD-011)', async ({ page }) => {
  await page.goto('/#/learn/L47-anleitung-zwei-schritte/intro')
  await expect(page.getByRole('heading', { level: 1, name: 'Mehrere Schritte nacheinander' })).toBeVisible()
  const rule = example(page, 'Mehrere Aktionen in einer Regel')
  await rule.getByRole('button', { name: 'Weitere Aktion für Regel 1 in „Los“' }).click()
  await rule
    .getByRole('group', { name: 'Aktion anhängen an Regel 1 in „Los“' })
    .getByRole('button', { name: 'Vorwärts', exact: true })
    .click()
  await expect(rule.getByLabel('Aktion 3 von Regel 1 in „Los“')).toHaveValue('move')
  await expect(task(page, 'Mehrere Aktionen in einer Regel')).toContainText('Geschafft!')
  await expectAccessible(page, 'introduction L47')
})

test('one action per rule: the example splits a sequence into a chain of states (PD-011)', async ({
  page,
}) => {
  await page.goto('/#/learn/L50-kehrtwende-einzeln/intro')
  await expect(page.getByRole('heading', { level: 1, name: 'Ein Schritt, eine Aktion' })).toBeVisible()
  const chain = example(page, 'Nur eine Aktion pro Regel')
  await expect(chain.getByText(/Diese Regel hat 3 Aktionen/).first()).toBeVisible()
  await chain.getByRole('button', { name: 'Regel 1 in „Los“ in Einzelschritte aufteilen' }).click()
  await expect(chain.locator('.state-section')).toHaveCount(3)
  await expect(task(page, 'Nur eine Aktion pro Regel')).toContainText('Geschafft!')
  await expectAccessible(page, 'introduction L50')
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
  // Owner feedback: in "Bambus pflanzen", step 2 of 4 still said only "Hier!" on wide screens.
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  // The first program level opens "Hilfe" by itself the first time (introduction, ADR-043).
  const help = page.getByRole('button', { name: 'Hilfe', exact: true })
  if (await help.isVisible()) await help.click()
  const stuck = page.getByRole('button', { name: 'Ich komme gar nicht weiter' })
  if ((await stuck.getAttribute('aria-pressed')) !== 'true') await stuck.click()
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  const pointer = page.locator('.guide-pointer')
  await expect(pointer).toContainText('Wähle bei „Aktion“ den Eintrag „Bambus pflanzen“.')
  await expect(pointer).not.toContainText('Hier!')
})

test('the introduction ends with three ways into the level and says that help stays at hand', async ({
  page,
}) => {
  await page.goto('/#/learn/L02-eine-bluete/intro')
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
  await expect(help.locator('.guide-text')).toContainText('Setze bei Zustand 1 den Haken bei „Auf Bambus“')
  // A level without a guide offers only to try it alone.
  await page.goto('/#/learn/L20-versteckte-bluete/intro')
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
  await page.getByRole('button', { name: '„Hauptgarten“ testen' }).click()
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

test('"Lernbuch" lists every introduction; an introduction shows its levels and turns golden', async ({
  page,
}) => {
  await page.goto('/#/learn')
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('link', { name: 'Lernbuch' })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lernbuch' })).toBeVisible()
  const entry = page.locator('.book-entry', { hasText: 'Dein erstes Programm' })
  await expect(entry).toContainText('0 von 2 Aufgaben geschafft')
  await expect(entry).not.toHaveClass(/is-done/)
  await expectAccessible(page, 'book')
  await entry.getByRole('link').click()
  // Below the introduction: its levels and how far the learner got.
  const missions = page.getByRole('region', { name: 'Aufgaben zu dieser Einführung' })
  await expect(missions.getByRole('listitem')).toHaveCount(2)
  await expect(missions).toContainText('Bambus pflanzen')
  await expect(missions).toContainText('Bonsai schieben')

  // Solve both levels: the entry turns golden.
  for (const [id, action] of [
    ['L04-bluete-ablegen', 'placeBlossom'],
    ['L05-bonsai-schieben', 'move'],
  ] as const) {
    await page.goto(`/#/learn/${id}/table`)
    await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
    await page.getByLabel('Aktion von Regel 1 in „Zustand 1“').selectOption(action)
    await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption('STOP')
    if ((page.viewportSize()?.width ?? 0) < 1024) await page.goto(`/#/learn/${id}/task`)
    await page.locator('.level-stage').getByLabel('Tempo').selectOption('max')
    await page.getByRole('button', { name: '„Hauptgarten“ testen' }).click()
    await expect(page.locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })
    // One world (tester feedback #14): passing it completes the level, without "Alle Gärten testen".
    await expect(page.getByText('Level geschafft!')).toBeVisible()
    await expect(page.getByRole('button', { name: /Alle Gärten testen/ })).toHaveCount(0)
  }
  await page.goto('/#/book')
  await expect(entry).toHaveClass(/is-done/)
  await expect(entry).toContainText('2 von 2 Aufgaben geschafft')
  await page.goto('/#/learn/L04-bluete-ablegen/intro')
  await expect(page.getByText(/Alle Aufgaben geschafft/)).toBeVisible()
})

test('"Wie baue ich ein Programm?" is a question in "Hilfe", no longer below the program', async ({
  page,
}) => {
  await page.goto('/#/learn/L06-bluete-vor-felsen/table')
  await expect(page.locator('.program-help')).toHaveCount(0)
  await page.getByRole('button', { name: 'Hilfe', exact: true }).click()
  await page.getByRole('button', { name: 'Wie baue ich ein Programm?' }).click()
  await expect(page.getByRole('region', { name: 'Hilfe', exact: true })).toContainText('Zustand')
})

test('after much help, solving the level suggests trying it again alone', async ({ page }) => {
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  const help = page.getByRole('button', { name: 'Hilfe', exact: true })
  if (await help.isVisible()) await help.click()
  const stuck = page.getByRole('button', { name: 'Ich komme gar nicht weiter' })
  const task = page.getByRole('button', { name: 'Was muss ich nochmal tun?' })
  // "Ich komme gar nicht weiter" twice (switching to another question in between).
  await task.click()
  await stuck.click()
  await task.click()
  await stuck.click()
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  await page.getByLabel('Aktion von Regel 1 in „Zustand 1“').selectOption('placeBlossom')
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption('STOP')
  if ((page.viewportSize()?.width ?? 0) < 1024) await page.goto('/#/learn/L04-bluete-ablegen/task')
  await page.locator('.level-stage').getByLabel('Tempo').selectOption('max')
  await page.getByRole('button', { name: '„Hauptgarten“ testen' }).click()
  await expect(page.locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })
  const dialog = page.getByRole('dialog', { name: 'Super, geschafft!' })
  await expect(dialog).toContainText('Du hattest viel Hilfe')
  // Optional and below the way on, which keeps the focus (ADR-102).
  await expect(dialog.getByText('Freiwillig', { exact: true })).toBeVisible()
  const next = dialog.getByRole('link', { name: /^Weiter mit „/ })
  const retry = dialog.getByRole('button', { name: 'Nochmal allein versuchen' })
  await expect(next).toBeFocused()
  expect((await next.boundingBox())?.y ?? Infinity).toBeLessThan((await retry.boundingBox())?.y ?? 0)
  await retry.click()
  // The level opens again with its new session once the empty program is saved.
  await expect(dialog).toBeHidden()
  // An empty program, but the level stays completed.
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  await expect(page.getByText('Noch keine Regel.')).toBeVisible()
  await page.goto('/#/learn')
  await expect(page.getByText(/von 63 Leveln abgeschlossen/)).toHaveText(/^1 von 63/)
})

test('the first introduction shows the garden and lets the learner steer in a small world', async ({
  page,
}) => {
  await page.goto('/#/learn/L10-erste-schritte/intro')
  await expect(page.getByRole('heading', { level: 1, name: 'Willkommen im Garten' })).toBeVisible()
  // The things of the garden and the buttons, with their real pictures.
  await expect(page.getByText('Bonsai im Kübel')).toBeVisible()
  await expect(page.getByText('Der Panda erntet den Bambus, auf dem er steht.')).toBeVisible()
  // A small world with only the buttons of the first level.
  const world = page.getByRole('region', { name: 'Kleiner Garten: Was der Panda tun kann' })
  const controls = world.getByRole('group', { name: 'Panda steuern' })
  await expect(controls.getByRole('button', { name: 'Links drehen' })).toHaveCount(0)
  const tryIt = task(page, 'Was der Panda tun kann')
  await expect(tryIt).not.toContainText('Geschafft!')
  await controls.getByRole('button', { name: 'Vorwärts' }).click()
  await controls.getByRole('button', { name: 'Vorwärts' }).click()
  await controls.getByRole('button', { name: 'Bambus ernten' }).click()
  await expect(tryIt).toContainText('Geschafft!')
  await expectAccessible(page, 'introduction L10')
  // Nothing of it reached the level.
  await page.goto('/#/learn/L10-erste-schritte/task')
  await expect(page.getByRole('group', { name: 'Panda steuern' })).toContainText('Aktionen: 0 von höchstens')
})
