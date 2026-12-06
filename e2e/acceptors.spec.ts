// Acceptors, help stages and step-by-step guides (PD-012, PD-013) in every browser/viewport project.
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
  // The before/after of the new help stage is on the introduction of the level (ADR-046).
  await page.goto(`/#/learn/${L37}/intro`)
  await expect(page.getByRole('heading', { level: 1, name: 'Ja-Zustände' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Neue Hilfestufe in der Tabelle' })).toBeVisible()
  await openLevel(page, L37)
  await expect(page.getByRole('list', { name: 'Beispielwörter' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Einführung noch einmal ansehen' })).toBeVisible()
  await table(page, L37)
  await page.getByRole('button', { name: 'Zustand hinzufügen' }).first().click()
  const cell = (symbol: string, state: string) => page.getByLabel(`Bei „${symbol}“ in „${state}“`)
  // „Ausführlich“ is the standard (PD-073): one row per rule, the next state by its name.
  await cell('Bambus', 'Zustand 1').selectOption({ label: 'Zustand 2' })
  await cell('Lücke', 'Zustand 1').selectOption({ label: 'Zustand 1' })
  // „Kurz“ edits the same rules in cards.
  const layouts = page.getByRole('group', { name: 'Regeln anzeigen' })
  await layouts.getByRole('button', { name: 'Kurz' }).click()
  await expect(page.getByRole('button', { name: 'Als Standard verwenden' })).toBeVisible()
  await cell('Bambus', 'Zustand 2').selectOption({ label: 'weiter mit Zustand 1' })
  await cell('Lücke', 'Zustand 2').selectOption({ label: 'weiter mit Zustand 2' })
  await layouts.getByRole('button', { name: 'Ausführlich' }).click()
  await expect(page.getByRole('button', { name: 'Als Standard verwenden' })).toHaveCount(0)
  // Help stage 3: Ja-Zustände instead of end-of-word rules.
  await page.getByRole('checkbox', { name: '„Zustand 1“ ist ein Ja-Zustand' }).check()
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

test('help stage 1: an open end of word stops the run, the debugger states the verdict', async ({ page }) => {
  const id = 'L35-irgendwo-eine-bluete'
  await openLevel(page, id)
  await table(page, id)
  // Without a rule for "Bambus" and without an end-of-word decision, the table shows the open cases.
  await expect(page.getByLabel('Am Wortende in „Zustand 1“')).toHaveValue('open')
  // Before „Das erste Zeichen“ the rules are always written out in full, without a switch (PD-073),
  // in help stage 1 with the two sensors of every program (PD-075).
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

test('the sandbox has acceptors with a word, alphabet and help stage', async ({ page }) => {
  await page.goto('/#/sandbox/world')
  await page.getByRole('button', { name: 'Neuer Akzeptor mit Wort' }).click()
  await expect(page.getByRole('heading', { name: 'Wort zum Ausprobieren' })).toBeVisible()
  await page.getByLabel('Hilfestufe').selectOption('classic')
  await page.getByLabel('Zeichen im Beet').selectOption('colours')
  await page.getByRole('button', { name: 'golden anhängen' }).click()
  await expect(page.locator('.word-bar .word-symbol')).toHaveCount(5)
  await expectAccessible(page, 'sandbox acceptor')
})
