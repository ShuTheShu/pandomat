// "Einführung" before a level (owner feedback, PD-016, ADR-046) in every browser/viewport project:
// the first visit of a new level shows its introduction, examples with the real editor can be
// tried, renaming states and the graph view are introduced. The demo is turned off (PD-045).
import { expect, test, type Page } from '@playwright/test'
import { appendAction, axeViolations } from './support'

const escapeRegExp = (text: string) => text.replace(/[?.()[\]\\^$*+{}|]/g, (c) => `\\${c}`)
const station = (page: Page, title: string) =>
  page.getByRole('link', { name: new RegExp(`^(Level \\d+: |Knobel )?${escapeRegExp(title)}\\s*,`) })
const example = (page: Page, heading: string) =>
  page.getByRole('region', { name: `Beispielprogramm: ${heading}` })
const section = (page: Page, heading: string) =>
  page.locator('.lesson-section', { has: page.getByRole('heading', { name: heading }) })
const task = (page: Page, heading: string) => section(page, heading).locator('.lesson-task')
/** Examples are watched first; „Selbst ausprobieren“ makes them editable (tester feedback #10). */
async function tryExample(page: Page, heading: string): Promise<void> {
  await section(page, heading).getByRole('button', { name: 'Selbst ausprobieren' }).click()
}
/** Terms and further text wait behind „Mehr lesen“ (tester feedback #11). */
async function readMore(page: Page, heading: string): Promise<void> {
  await section(page, heading).getByText('Mehr lesen', { exact: true }).click()
}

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
  // The terms of the level are explained in the sections, behind „Mehr lesen“ (#11).
  await expect(page.getByText('Ein Programm aus Zuständen und Regeln.')).toBeHidden()
  await readMore(page, 'Vom Knopf zum Programm')
  await expect(page.getByText('Ein Programm aus Zuständen und Regeln.')).toBeVisible()
  await expectAccessible(page, 'introduction L04')

  // The example is watched first; „Selbst ausprobieren“ makes it the real editor, and the task
  // notices when it is done.
  const tryIt = task(page, 'Zustände und Regeln')
  await expect(tryIt).toHaveCount(0)
  await tryExample(page, 'Zustände und Regeln')
  await expect(tryIt).not.toContainText('Geschafft!')
  await example(page, 'Zustände und Regeln')
    .getByLabel('Aktion von Regel 1 in „Zustand 1“')
    .selectOption('turnRight')
  await expect(tryIt).toContainText('Geschafft!')

  await page.getByRole('link', { name: 'Ich probiere es gleich selbst' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Bambus pflanzen' })).toBeVisible()
  // The example never reached the learner's program: its one rule still has no action (PD-046).
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  await expect(
    page.getByRole('button', { name: 'Aktion für Regel 1 in „Zustand 1“', exact: true }),
  ).toBeVisible()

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

test('an example plays by itself, marks the rule in use and stays read-only until „Selbst ausprobieren“', async ({
  page,
}) => {
  // Tester feedback #10 (ADR-113): children skipped the examples to edit; now they watch first.
  await page.goto('/#/learn/L56-loch-in-der-reihe/intro')
  const repair = example(page, 'Eine Regel reparieren')
  await expect(repair.getByText('Nur zum Ansehen: Dieses Programm ist vorgegeben.')).toBeVisible()
  await expect(repair.getByRole('combobox')).toHaveCount(0)
  // It plays only on screen (phones show it further down).
  await repair.scrollIntoViewIfNeeded()
  // The panda walks to the rock and turns: the table marks the rule just used.
  await expect(repair.locator('tr.is-last-rule')).toHaveCount(1, { timeout: 10_000 })
  const pause = section(page, 'Eine Regel reparieren').getByRole('button', { name: 'Anhalten' })
  await expect(pause).toHaveAttribute('aria-pressed', 'true')
  await pause.click()
  await expect(
    section(page, 'Eine Regel reparieren').getByRole('button', { name: 'Abspielen' }),
  ).toHaveAttribute('aria-pressed', 'false')
  await tryExample(page, 'Eine Regel reparieren')
  await repair.getByLabel('Aktion von Regel 2 in „Laufen“').selectOption('turnRight')
  await expect(task(page, 'Eine Regel reparieren')).toContainText('Geschafft!')
  await expectAccessible(page, 'introduction L56')
})

test('with „Bewegung reduzieren“ an example waits for „Abspielen“', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#/learn/L56-loch-in-der-reihe/intro')
  const play = section(page, 'Eine Regel reparieren').getByRole('button', { name: 'Abspielen' })
  await expect(play).toHaveAttribute('aria-pressed', 'false')
  await page.waitForTimeout(1500)
  await expect(example(page, 'Eine Regel reparieren').locator('tr.is-last-rule')).toHaveCount(0)
  await play.click()
  await expect(example(page, 'Eine Regel reparieren').locator('tr.is-last-rule')).toHaveCount(1, {
    timeout: 10_000,
  })
})

test('L49 shows two states, renaming in pictures, and an example that switches to the graph by itself', async ({
  page,
}) => {
  // Tester feedback on L49: example 1 shows two states, example 2 how to rename, example 3 how to
  // switch to the graph – all without touching anything.
  await page.goto('/#/learn/L49-anleitung-erst-bluete-dann-felsen/intro')
  await expect(page.getByRole('heading', { level: 1, name: 'Zustandswechsel und der Graph' })).toBeVisible()

  const add = example(page, 'Neue Zustände anlegen')
  await expect(add.locator('.state-section')).toHaveCount(2)
  await tryExample(page, 'Neue Zustände anlegen')
  await add.getByRole('button', { name: 'Zustand hinzufügen' }).click()
  await expect(task(page, 'Neue Zustände anlegen')).toContainText('Geschafft!')
  // "Beispiel zurücksetzen" brings the example back; the task is open again.
  await section(page, 'Neue Zustände anlegen').getByRole('button', { name: 'Beispiel zurücksetzen' }).click()
  await expect(add.locator('.state-section')).toHaveCount(2)
  await expect(task(page, 'Neue Zustände anlegen')).not.toContainText('Geschafft!')

  const rename = section(page, 'Zustände umbenennen')
  await expect(rename.getByText('1. Klicke auf den Namen „Zustand 1“ über den Regeln.')).toBeVisible()
  await expect(rename.getByText('2. Tippe den neuen Namen, zum Beispiel „Drehen“.')).toBeVisible()
  await expect(rename.getByText('3. Drücke die Eingabetaste. Fertig!')).toBeVisible()
  await expect(rename.locator('.lesson-demo')).toHaveCount(0)

  const graph = section(page, 'Die Graph-Ansicht')
  await graph.scrollIntoViewIfNeeded()
  const view = graph.getByRole('group', { name: 'Ansicht des Beispiels' })
  await expect(view.getByRole('button', { name: 'Tabelle' })).toHaveAttribute('aria-pressed', 'true')
  // After the first run and its pause the example presses „Graph“ by itself.
  await expect(view.getByRole('button', { name: 'Graph' })).toHaveAttribute('aria-pressed', 'true', {
    timeout: 20_000,
  })
  await expect(example(page, 'Die Graph-Ansicht').locator('.react-flow')).toBeVisible()
  await expectAccessible(page, 'introduction L49 states')
})

test('„egal“ is introduced with an example to try (tester feedback #24)', async ({ page }) => {
  await page.goto('/#/learn/L03-zwei-blueten/intro')
  await expect(page.getByRole('heading', { level: 1, name: '„egal“ und der Debugger' })).toBeVisible()
  const any = example(page, '„egal“')
  await tryExample(page, '„egal“')
  await expect(task(page, '„egal“')).not.toContainText('Geschafft!')
  await any.getByLabel('Auf Bambus für Regel 1 in „Umschauen“').selectOption('any')
  await expect(task(page, '„egal“')).toContainText('Geschafft!')
  // „egal“ takes over the case of rule 2, which disappears (PD-046): three rules are left.
  await expect(any.getByLabel('Auf Bambus für Regel 4 in „Umschauen“')).toHaveCount(0)
  await expectAccessible(page, 'introduction L03')
})

test('several actions in one rule are introduced with an example to try (PD-011)', async ({ page }) => {
  await page.goto('/#/learn/L47-anleitung-zwei-schritte/intro')
  await expect(page.getByRole('heading', { level: 1, name: 'Mehrere Schritte nacheinander' })).toBeVisible()
  const rule = example(page, 'Mehrere Aktionen in einer Regel')
  await tryExample(page, 'Mehrere Aktionen in einer Regel')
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
  await tryExample(page, 'Nur eine Aktion pro Regel')
  await expect(chain.getByText(/Diese Regel hat 3 Aktionen/).first()).toBeVisible()
  await chain.getByRole('button', { name: 'Regel 1 in „Los“ in Einzelschritte aufteilen' }).click()
  await expect(chain.locator('.state-section')).toHaveCount(3)
  await expect(task(page, 'Nur eine Aktion pro Regel')).toContainText('Geschafft!')
  await expectAccessible(page, 'introduction L50')
})

test('the graph view is introduced: the example switches between table and graph', async ({ page }) => {
  await page.goto('/#/learn/L49-anleitung-erst-bluete-dann-felsen/intro')
  await tryExample(page, 'Die Graph-Ansicht')
  const graphTask = task(page, 'Die Graph-Ansicht')
  await expect(graphTask).not.toContainText('Geschafft!')
  const view = page.getByRole('group', { name: 'Ansicht des Beispiels' })
  await view.getByRole('button', { name: 'Graph' }).click()
  await expect(view.getByRole('button', { name: 'Graph' })).toHaveAttribute('aria-pressed', 'true')
  await expect(example(page, 'Die Graph-Ansicht').locator('.react-flow')).toBeVisible()
  await expect(graphTask).toContainText('Geschafft!')
  await expectAccessible(page, 'introduction L49 graph')
})

test('"Ich komme gar nicht weiter" also writes the step next to the element, on every screen', async ({
  page,
}) => {
  // Owner feedback: in "Bambus pflanzen", a step said only "Hier!" on wide screens. The first step
  // now points at „+ Aktion“ of the rule that is already there (PD-046, tester feedback #5).
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  // The first program level opens "Hilfe" by itself the first time (introduction, ADR-043).
  const help = page.getByRole('button', { name: 'Hilfe', exact: true })
  if (await help.isVisible()) await help.click()
  const stuck = page.getByRole('button', { name: 'Ich komme gar nicht weiter' })
  if ((await stuck.getAttribute('aria-pressed')) !== 'true') await stuck.click()
  const pointer = page.locator('.guide-pointer')
  await expect(pointer).toContainText('Klicke bei ihr auf „+ Aktion“ und dann auf „Bambus pflanzen“.')
  await expect(pointer).not.toContainText('Hier!')
})

test('the introduction ends with the ways into the level and says that help stays at hand', async ({
  page,
}) => {
  await page.goto('/#/learn/L02-eine-bluete/intro')
  const ways = page.getByRole('contentinfo').or(page.locator('.lesson-actions'))
  await expect(page.getByRole('heading', { name: 'Wie möchtest du anfangen?' })).toBeVisible()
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
  await appendAction(page, 1, 'Zustand 1', 'turnLeft')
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
  // Walking into the rock is an error, and the help explains it. (The editor no longer makes two
  // rules for the same case, PD-046, so the error comes from the run.)
  if (narrow) await page.goto('/#/learn/L06-bluete-vor-felsen/table')
  await page.getByLabel('Aktion von Regel 1 in „Zustand 1“').selectOption('move')
  if (narrow) await page.goto('/#/learn/L06-bluete-vor-felsen/task')
  await page.getByRole('button', { name: '„Hauptgarten“ testen' }).click()
  await expect(page.locator('.result-banner')).toBeVisible({ timeout: 20_000 })
  await help.getByRole('button', { name: 'Erkläre den Fehler' }).click()
  await expect(help).toContainText('Beim letzten Test ist der Panda auf einen Fehler gestoßen:')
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
    await appendAction(page, 1, 'Zustand 1', action)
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
  await appendAction(page, 1, 'Zustand 1', 'placeBlossom')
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
  // A new program (one rule without action, PD-046), but the level stays completed.
  await page.goto('/#/learn/L04-bluete-ablegen/table')
  await expect(
    page.getByRole('button', { name: 'Aktion für Regel 1 in „Zustand 1“', exact: true }),
  ).toBeVisible()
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
