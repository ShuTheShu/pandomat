// Acceptors, views of the rules, the level rule and step-by-step guides (PD-012, PD-013, PD-076) in every browser/viewport project.
import { expect, test, type Page } from '@playwright/test'
import { axeViolations, guideStep, openHelp, stayAfterCompletion } from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024

async function openLevel(
  page: Page,
  id: string,
  view: 'task' | 'table' | 'debugger' = 'task',
): Promise<void> {
  await page.goto(`/#/learn/${id}/${view}`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

/** The program table: on narrow screens a view of its own. */
async function table(page: Page, id: string): Promise<void> {
  if (narrow(page)) await openLevel(page, id, 'table')
}

async function task(page: Page, id: string): Promise<void> {
  if (narrow(page)) await openLevel(page, id, 'task')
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

const L37 = 'L37-gerade-bluetenzahl'

test('an acceptor level is solved in the DEA table and all example words are judged', async ({ page }) => {
  // A new view is named on the introduction of the level that brings it (ADR-046, PD-076).
  await page.goto('/#/learn/L36-das-letzte-zeichen/intro')
  await expect(page.getByRole('heading', { name: 'Neu in der Tabelle' })).toBeVisible()
  await page.goto(`/#/learn/${L37}/intro`)
  await expect(page.getByRole('heading', { level: 1, name: 'Ja-Zustände' })).toBeVisible()
  await openLevel(page, L37)
  await expect(page.getByRole('list', { name: 'Beispielwörter' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Einführung noch einmal ansehen' })).toBeVisible()
  await table(page, L37)
  await page.getByRole('button', { name: 'Zustand hinzufügen' }).first().click()
  const cell = (symbol: string, state: string) => page.getByLabel(`Bei „${symbol}“ in „${state}“`)
  // „Mit Sensoren“ comes first (PD-076): one row per rule, the next state by its name. „Mit Falle“:
  // a rule without a next state is still missing.
  await expect(cell('Bambus', 'Zustand 1')).toHaveValue('')
  await expect(cell('Bambus', 'Zustand 1').locator('option').first()).toHaveText('– fehlt noch')
  await cell('Bambus', 'Zustand 1').selectOption({ label: 'Zustand 2' })
  await cell('Lücke', 'Zustand 1').selectOption({ label: 'Zustand 1' })
  // The views not tried yet are „neu“, and the panda invites to the first of them.
  const layouts = page.getByRole('group', { name: 'Regeln anzeigen' })
  await expect(layouts.getByText('neu')).toHaveCount(2)
  const invitation = page.getByRole('complementary', { name: 'Neu: „Mit Zeichen“.' })
  await invitation.getByRole('button', { name: 'Ausprobieren' }).click()
  await expect(layouts.getByRole('button', { name: 'Mit Zeichen' })).toHaveAttribute('aria-pressed', 'true')
  // One invitation at a time: next comes „Kurz“; „Später“ keeps only its badge.
  const next = page.getByRole('complementary', { name: 'Neu: „Kurz“.' })
  await next.getByRole('button', { name: 'Später' }).click()
  await expect(page.getByRole('complementary', { name: /^Neu: / })).toHaveCount(0)
  await expect(layouts.getByText('neu')).toHaveCount(1)
  // „Kurz“ edits the same rules in cards.
  await layouts.getByRole('button', { name: 'Kurz' }).click()
  await cell('Bambus', 'Zustand 2').selectOption({ label: 'weiter mit Zustand 1' })
  await cell('Lücke', 'Zustand 2').selectOption({ label: 'weiter mit Zustand 2' })
  // „⋯“ hides the view shown; it comes back only in the settings.
  await page.getByLabel('Mehr zu den Ansichten').click()
  await page.getByRole('button', { name: '„Kurz“ ausblenden' }).click()
  await expect(layouts.getByRole('button', { name: 'Kurz' })).toHaveCount(0)
  await layouts.getByRole('button', { name: 'Mit Sensoren' }).click()
  // „Mit Falle“: every end of word is decided; the name of a Ja-Zustand is shown by its double border.
  await page.getByLabel('Am Wortende in „Zustand 1“').selectOption('yes')
  await page.getByLabel('Am Wortende in „Zustand 2“').selectOption('no')
  await task(page, L37)
  await page.getByRole('button', { name: 'Dieses Wort testen' }).click()
  await expect(page.getByText('Dieses Wort gehört zur Sprache. Dein Automat sagt: Ja.')).toBeVisible({
    timeout: 15_000,
  })
  // The other words are checked at once (PD-051).
  await expect(page.getByText('Auch bei allen anderen Wörtern stimmt das Urteil.')).toBeVisible()
  await expect(page.getByText('Level geschafft!')).toBeVisible()
  await stayAfterCompletion(page)
  // As in the tutorial test below: after testing, the sticky view tabs on phones cover the test bar,
  // which axe counts as a too small target. Check the page from its top.
  await page.evaluate(() => {
    window.scrollTo(0, 0)
  })
  await expectAccessible(page, 'acceptor level')
})

test('„Mit Falle“: an open end of word stops the run, the debugger states the verdict', async ({ page }) => {
  const id = 'L35-irgendwo-eine-bluete'
  await openLevel(page, id)
  await table(page, id)
  // Without a rule for "Bambus" and without an end-of-word decision, the table shows the open cases.
  await expect(page.getByLabel('Am Wortende in „Zustand 1“')).toHaveValue('open')
  // Before „Das erste Zeichen“ only „Mit Sensoren“ is offered, so there is no switch (PD-076): the
  // two sensors of every program (PD-075).
  await expect(page.getByRole('group', { name: 'Regeln anzeigen' })).toHaveCount(0)
  const rules = page.getByRole('table', { name: 'Regeln von „Zustand 1“' })
  await expect(rules.getByRole('columnheader', { name: 'Auf Bambus' })).toBeVisible()
  await expect(rules.getByRole('columnheader', { name: 'Felsen vorne' })).toBeVisible()
  await page.getByLabel('Bei „Lücke“ in „Zustand 1“').selectOption({ label: 'Zustand 1' })
  await page.getByLabel('Bei „Bambus“ in „Zustand 1“').selectOption({ label: 'Zustand 1' })
  await expect(page.getByRole('cell', { name: /Vorwärts/ }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Fangzustand ergänzen' }).waitFor({ state: 'detached' })
  await task(page, id)
  await page.getByRole('button', { name: 'Dieses Wort testen' }).click()
  await expect(page.getByText(/Das Wort ist zu Ende\. In „Zustand 1“ ist noch offen/).first()).toBeVisible({
    timeout: 15_000,
  })
  await table(page, id)
  await page.getByLabel('Am Wortende in „Zustand 1“').selectOption('no')
  if (narrow(page)) await openLevel(page, id, 'debugger')
  // The program changed after the run ended: the debugger starts over by itself (#17, ADR-103).
  await expect(page.getByText('Programm oder Garten geändert').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Zurücksetzen' }).first()).toBeDisabled()
  await page.getByRole('button', { name: 'Einzelschritt' }).first().click()
  await expect(page.getByText('Wort zu Ende. In „Zustand 1“ gilt: Nein.')).toBeVisible()
})

test('"Eigenes Wort testen" lays a long word into the bed', async ({ page }) => {
  const id = 'L39-nur-blueten'
  await openLevel(page, id)
  await page.getByText('Eigenes Wort testen').click()
  const add = page.getByRole('button', { name: 'Bambus anhängen' })
  for (let i = 0; i < 25; i++) await add.click()
  await page.getByRole('button', { name: 'Dieses Wort ins Beet legen' }).click()
  await expect(page.getByRole('heading', { name: /^Beet: Bambus, Bambus/ })).toBeAttached()
  await expect(page.locator('.word-bar .word-symbol')).toHaveCount(26)
})

test('a tutorial leads click by click; the next level offers the next step in "Hilfe"', async ({ page }) => {
  const id = 'L47-anleitung-zwei-schritte'
  await openLevel(page, id)
  // The guide is a slim bar above the program (PD-060); a step stands in the bubble next to its
  // element, or in the bar when that element is not on the page.
  const guide = page.locator('.guide-bar')
  await expect(guide.getByText('Schritt 1 von 4')).toBeVisible()
  await guide.getByRole('button', { name: 'Weiter' }).click()
  // Zustand 1 already has its rule (PD-046); the first action comes from „+ Aktion“ (tester
  // feedback #5).
  await expect(guideStep(page)).toContainText('Klicke bei Regel 1 auf „+ Aktion“')
  if (narrow(page)) await guide.getByRole('button', { name: 'Zur Tabelle' }).click()
  await expect(page.locator('.guide-ring')).toBeVisible()
  await page.getByRole('button', { name: 'Aktion für Regel 1 in „Zustand 1“', exact: true }).click()
  const palette = page.getByRole('group', { name: 'Aktion anhängen an Regel 1 in „Zustand 1“' })
  await palette.getByRole('button', { name: 'Vorwärts', exact: true }).click()
  // A second action in the same rule (PD-011): the row of buttons stays open for the next tap.
  await expect(guideStep(page)).toContainText('noch einmal auf „Vorwärts“')
  await palette.getByRole('button', { name: 'Vorwärts', exact: true }).click()
  // The rule already leads to „Stopp“: no step for the next state is left.
  await expect(page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“')).toHaveValue('STOP')
  await expect(guide.getByText('Schritt 4 von 4')).toBeVisible()
  if (narrow(page)) await guide.getByRole('button', { name: 'Zur Aufgabe' }).click()
  await page.getByRole('button', { name: '„Hauptgarten“ testen' }).click()
  // The tutorial has one world (tester feedback #14): passing it completes the level, and the guide
  // celebrates; with several worlds the others are checked at once (PD-051, e2e/levels.spec.ts).
  await expect(guide.locator('.guide-done')).toContainText('Geschafft!', { timeout: 15_000 })
  await stayAfterCompletion(page)
  // The run scrolled the page; on phones the sticky view tabs would then cover the
  // world details, which axe counts as a too small target. Check the page from its top.
  await page.evaluate(() => {
    window.scrollTo(0, 0)
  })
  await expectAccessible(page, 'tutorial')

  await openLevel(page, 'L15-drei-schritte')
  await openHelp(page)
  await page.getByRole('button', { name: 'Ich komme gar nicht weiter' }).click()
  await expect(guideStep(page)).toContainText('Klicke bei Regel 1 auf „+ Aktion“')
})

test('the sandbox has acceptors with a word, alphabet and level rule', async ({ page }) => {
  await page.goto('/#/sandbox/world')
  await page.getByRole('button', { name: 'Neuer Akzeptor mit Wort' }).click()
  await expect(page.getByRole('heading', { name: 'Wort zum Ausprobieren' })).toBeVisible()
  await page.getByLabel('Nein sagen').selectOption('optional')
  await page.getByLabel('Zeichen im Beet').selectOption('colours')
  await page.getByRole('button', { name: 'golden anhängen' }).click()
  await expect(page.locator('.word-bar .word-symbol')).toHaveCount(5)
  await expectAccessible(page, 'sandbox acceptor')
})
