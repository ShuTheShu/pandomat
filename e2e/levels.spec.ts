// Learn mode, progress, introduction and the level editor (M5: PD-002, PD-004, PD-009, ADR-016,
// acceptance EDIT-01..04, PROG-01..04, REF-05; owner feedback on M5) in every browser/viewport project.
import { expect, test, type Page } from '@playwright/test'
import {
  appendAction,
  axeViolations,
  guideStep,
  mainNavLink,
  openWorldEditor,
  stayAfterCompletion,
} from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024
const L01 = 'Vor dem Felsen anhalten'

/** Level view tabs exist only on narrow screens; wide screens show task, world and debugger together. */
async function levelView(page: Page, view: 'Aufgabe' | 'Tabelle' | 'Graph' | 'Debugger'): Promise<void> {
  if (!narrow(page) && view !== 'Tabelle' && view !== 'Graph') return
  await page.getByRole('link', { name: view, exact: true }).click()
}

const escapeRegExp = (text: string) => text.replace(/[?.()[\]\\^$*+{}|]/g, (c) => `\\${c}`)

/** A station of the path map; its name is "Level n: Titel, Status, …" (or "Knobel Titel, …"). */
const station = (page: Page, title: string) =>
  page.getByRole('link', { name: new RegExp(`^(Level \\d+: |Knobel )?${escapeRegExp(title)}\\s*,`) })

/** Opens a level from the path map; a new level shows its introduction first (ADR-046). */
async function openLevel(page: Page, title: string): Promise<void> {
  await page.goto('/#/learn')
  await station(page, title).click()
  const heading = page.getByRole('heading', { level: 1, name: title })
  // Guide levels offer both since ADR-102; the guide comes first there, as before.
  const start = page
    .getByRole('link', { name: /^(Ich probiere es gleich selbst|Los geht's mit der Anleitung)$/ })
    .first()
  await expect(heading.or(start)).toBeVisible()
  if (await start.isVisible()) await start.click()
  await expect(heading).toBeVisible()
}

/** Walker: stop when a rock is in front, otherwise move. Solves L01 in both test worlds. */
async function buildWalker(page: Page): Promise<void> {
  await levelView(page, 'Tabelle')
  // The sensor brings rule 1 (rock ahead, already „Stopp“) and rule 2 (free, PD-046).
  await page.getByRole('checkbox', { name: 'Felsen vorne' }).check()
  await expect(page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“')).toHaveValue('STOP')
  await appendAction(page, 2, 'Zustand 1', 'move')
  await page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“').selectOption({ label: 'Zustand 1' })
}

/** PD-010: no serious/critical WCAG 2.2 AA violations and no horizontal overflow. */
async function expectAccessible(page: Page, label: string): Promise<void> {
  await page.waitForLoadState('networkidle')
  // Measure final colours, not a fade-in in progress.
  // (The endless pulse of the suggested station keeps its colours and is not waited for.)
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
  )
  expect(await axeViolations(page, label)).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, label).toBeLessThanOrEqual(0)
}

const stage = (page: Page) => page.locator('.level-stage')
const summary = (page: Page) => page.getByRole('region', { name: 'Alle Testgärten' })
const worldTab = (page: Page, name: string) =>
  stage(page).getByRole('tab', { name: new RegExp(`^${name} – `) })

/** "„world“ testen" at the given speed; waits for the result banner. */
async function testWorld(page: Page, world: string, speed = 'max'): Promise<void> {
  await levelView(page, 'Aufgabe')
  await stage(page).getByLabel('Tempo').selectOption(speed)
  await stage(page)
    .getByRole('button', { name: `„${world}“ testen` })
    .click()
  await expect(stage(page).locator('.result-banner')).toBeVisible({ timeout: 20_000 })
}

test('the learning path is a garden path map with chapters, branches and a suggested start', async ({
  page,
}) => {
  // Four axe scans of the whole path map: with the puzzles of PD-100 (128 levels, 150 since PD-102) WebKit needed more
  // than the default 30 s in a full parallel run (8 s alone), so this test gets the slow budget.
  test.slow()
  await page.goto('/#/learn')
  await expect(page.getByRole('heading', { level: 1, name: 'Lernen' })).toBeVisible()
  // The section is located by its heading, not getByRole('region'): in Playwright's Firefox build a
  // region role query followed by axe on this page crashed the content process (progress.md, M5).
  // Paths (PD-078): the map shows path 1 until a card chooses another path.
  const pathSection = (name: string) =>
    page.locator('section', { has: page.getByRole('heading', { level: 2, name }) })
  const path = pathSection('Pfad 1: Panda-Programme')
  await expect(path.locator('.station:not(.is-lesson)')).toHaveCount(46)
  // Every introduction is a book station of its own (ADR-048).
  await expect(path.locator('.station.is-lesson')).toHaveCount(21)
  await expect(path.getByRole('heading', { level: 3 })).toHaveCount(7)
  await expect(path.getByRole('heading', { level: 3 }).first()).toHaveText('Kapitel 1 Den Panda kennenlernen')
  await expect(path).toContainText('0 von 58 Leveln abgeschlossen')
  // Main levels are numbered; optional "Knobel" levels branch off without a number.
  await expect(station(page, 'Erste Schritte')).toHaveAccessibleName(
    /^Level 1: Erste Schritte\s*, Noch nicht begonnen, Schwierigkeit 0 von 5$/,
  )
  // Introductions are book stations before their level; the first one is suggested (ADR-048).
  await expect(page.getByRole('link', { name: /^Einführung: Willkommen im Garten/ })).toHaveAccessibleName(
    /^Einführung: Willkommen im Garten\s*, noch nicht gelesen, als Nächstes empfohlen$/,
  )
  await expect(station(page, 'Lücken füllen')).toHaveAccessibleName(/^Knobel Lücken füllen\s*, /)
  await expect(path.locator('.station.is-optional:not(.is-lesson)')).toHaveCount(10)
  const choice = page.getByRole('group', { name: 'Lernpfad wählen' })
  await expect(choice.getByRole('button', { pressed: true })).toContainText('Panda-Programme')
  await expect(choice.getByRole('button', { name: /Panda-Profi/ })).toContainText('Am besten nach Pfad 1')
  // The data notice waits on the settings and projects pages (PD-059).
  await expect(page.getByText('automatisch in diesem Browser gespeichert')).toHaveCount(0)
  await expectAccessible(page, 'learn list')
  await choice.getByRole('button', { name: /Panda-Profi/ }).click()
  const second = pathSection('Pfad 2: Panda-Profi')
  await expect(second.locator('.station:not(.is-lesson)')).toHaveCount(28)
  await expect(second.locator('.station.is-lesson')).toHaveCount(14)
  await expect(second.getByRole('heading', { level: 3 }).first()).toHaveText(
    'Kapitel 1 Eine Aktion pro Regel',
  )
  await expect(station(page, 'Kehrtwende in Einzelschritten')).toHaveAccessibleName(/^Level 1: Kehrtwende/)
  await expectAccessible(page, 'learn list, path 2')
  // Path 3 „Panda-Meister“ (PD-079): several runs and several next states.
  const meister = choice.getByRole('button', { name: /Panda-Meister/ })
  await expect(meister).toContainText('Am besten nach Pfad 2')
  // How hard each path is (PD-080): bamboo stalks with a word, an honest note on the „Meisterklasse“ path.
  await expect(choice.getByRole('button', { name: /Panda-Programme/ })).toContainText(
    'Schwierigkeit: Einstieg',
  )
  await expect(choice.getByRole('button', { name: /Panda-Profi/ })).toContainText(
    'Schwierigkeit: Fortgeschritten',
  )
  await expect(meister).toContainText('Schwierigkeit: Meisterklasse')
  await expect(meister).toContainText('Wenn es schwer ist, ist das ganz normal.')
  await meister.click()
  const third = pathSection('Pfad 3: Panda-Meister')
  // Opened before path 2 is done: a notice, no lock.
  const notice = page.getByRole('group', { name: 'Pfad 3 gehört zur Meisterklasse' })
  await expect(notice).toContainText('Am besten schaffst du vorher Pfad 2.')
  await expect(notice.getByRole('button', { name: 'Zu Pfad 2' })).toBeVisible()
  await expectAccessible(page, 'learn list, path 3 notice')
  await notice.getByRole('button', { name: 'Trotzdem anschauen' }).click()
  await expect(notice).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 2, name: 'Pfad 3: Panda-Meister' })).toBeFocused()
  // Path 3 opens with the state table of an automaton without guessing (PD-091).
  await expect(third.locator('.station:not(.is-lesson)')).toHaveCount(39)
  await expect(third.locator('.station.is-lesson')).toHaveCount(26)
  await expect(third.getByRole('heading', { level: 3 }).first()).toHaveText('Kapitel 1 Die Zustandstabelle')
  await expect(station(page, 'Finde einen Lauf zum Ja')).toHaveAccessibleName(/^Level 3: Finde einen Lauf/)
  await expectAccessible(page, 'learn list, path 3')
})

test('a direct-control level: steer the panda, take back, finish and continue', async ({ page }) => {
  // New terms are explained on a page of their own before the level (ADR-046).
  await page.goto('/#/learn')
  await page.getByRole('link', { name: /^Einführung: Willkommen im Garten/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Willkommen im Garten' })).toBeVisible()
  await page
    .locator('.lesson-section', { has: page.getByRole('heading', { name: 'Was der Panda tun kann' }) })
    .getByText('Mehr lesen', { exact: true })
    .click()
  await expect(page.getByText('Etwas, das der Panda tut')).toBeVisible()
  await openLevel(page, 'Erste Schritte')
  await expect(page.locator('.panda-says')).toContainText('Hallo, ich bin der Panda!')
  // No program in difficulty 0: neither table nor debugger.
  await expect(page.getByRole('link', { name: 'Tabelle', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Programm' })).toHaveCount(0)
  const controls = page.getByRole('group', { name: 'Panda steuern' })
  const banner = stage(page).locator('.result-banner')

  // "Fertig" too early: the goal is named.
  await controls.getByRole('button', { name: 'Fertig – Panda hält an' }).click()
  await expect(banner).toContainText('Fast!')
  await expect(banner).toContainText('Noch nicht geschafft:')
  await expect(banner.getByRole('button', { name: /debuggen/ })).toHaveCount(0)

  await controls.getByRole('button', { name: 'Bambus ernten' }).click()
  await expect(controls.getByRole('alert')).toContainText('Kein Bambus hier')
  await expect(controls).toContainText('Aktionen: 0 von höchstens 20')
  // Only what the first level needs (ADR-049): no turning, no placing yet.
  await expect(controls.getByRole('button', { name: 'Links drehen' })).toHaveCount(0)
  await expect(controls.getByRole('button', { name: 'Bambus pflanzen' })).toHaveCount(0)
  await controls.getByRole('button', { name: 'Vorwärts' }).click()
  await controls.getByRole('button', { name: 'Schritt zurück' }).click()
  await expect(controls).toContainText('Aktionen: 0 von höchstens 20')
  for (let i = 0; i < 3; i++) await controls.getByRole('button', { name: 'Vorwärts' }).click()
  await controls.getByRole('button', { name: 'Bambus ernten' }).click()
  await expect(controls).toContainText('Aktionen: 4 von höchstens 20')
  await controls.getByRole('button', { name: 'Fertig – Panda hält an' }).click()
  await expect(banner).toContainText('Bestanden!')
  await expect(banner).toContainText('Du hast „Hauptgarten“ nach 4 Schritten geschafft.')
  await expect(page.locator('.level-header')).toContainText('Abgeschlossen ✓')
  // No region role queries around axe here: in Playwright's Firefox that combination crashes the
  // content process (tool limit, docs/testing/accessibility-audit.md).
  await expectAccessible(page, 'direct level')
  await expect(page.locator('.level-summary').getByRole('status')).toContainText('Level geschafft!')
  // The dialog "Super, geschafft!" leads on (ADR-045); the link in the summary says the same.
  await expect(page.locator('.level-summary')).toContainText('Weiter mit „Bambusse pflanzen“')
  await page
    .getByRole('dialog', { name: 'Super, geschafft!' })
    .getByRole('link', { name: 'Weiter mit „Bambusse pflanzen“' })
    .click()
  // The next level brings a new button: its introduction comes first (ADR-046, ADR-049).
  await expect(page.getByRole('heading', { level: 1, name: 'Der Panda als Gärtner' })).toBeVisible()
})

test('a direct-control level caps the actions at the step limit', async ({ page }) => {
  await openLevel(page, 'Über den Rand')
  const controls = page.getByRole('group', { name: 'Panda steuern' })
  for (let i = 0; i < 4; i++) await controls.getByRole('button', { name: 'Links drehen' }).click()
  await expect(controls).toContainText('Aktionen: 4 von höchstens 4')
  await expect(controls.getByRole('button', { name: 'Vorwärts' })).toBeDisabled()
  await expect(controls.getByRole('status')).toContainText('alle Aktionen verbraucht')
  await controls.getByRole('button', { name: 'Neu beginnen' }).click()
  for (let i = 0; i < 3; i++) await controls.getByRole('button', { name: 'Vorwärts' }).click()
  await controls.getByRole('button', { name: 'Bambus ernten' }).click()
  await controls.getByRole('button', { name: 'Fertig – Panda hält an' }).click()
  await expect(stage(page).locator('.result-banner')).toContainText('Bestanden!')
})

test('the task comes first, the world right below it; test worlds are compact tabs with arrow keys', async ({
  page,
}) => {
  await openLevel(page, L01)
  // No data notice in a level (PD-059).
  await expect(page.getByRole('button', { name: 'Hinweis ausblenden' })).toHaveCount(0)
  // The task stands above the world on every screen (ADR-102); on phones the world follows on scrolling.
  await expect(page.getByRole('region', { name: 'Aufgabe', exact: true })).toBeInViewport()
  const world = stage(page).getByRole('application')
  await world.scrollIntoViewIfNeeded()
  await expect(world).toBeInViewport()
  await expect(worldTab(page, 'Hauptgarten')).toHaveAttribute('aria-selected', 'true')
  await expect(worldTab(page, 'Hauptgarten')).toHaveAccessibleName('Hauptgarten – noch nicht getestet')
  await worldTab(page, 'Hauptgarten').focus()
  await page.keyboard.press('ArrowRight')
  await expect(worldTab(page, 'Testgarten 2')).toHaveAttribute('aria-selected', 'true')
  await expect(worldTab(page, 'Testgarten 2')).toBeFocused()
  // Exact goals are only shown when a world was not passed (owner feedback).
  await expect(stage(page)).not.toContainText('Der Panda soll auf Feld')
})

test('passing the chosen world checks the others at once; one that fails is one click away (PD-051)', async ({
  page,
}) => {
  await openLevel(page, L01)
  await expect(page.locator('.level-header')).toContainText('Noch nicht begonnen')
  await levelView(page, 'Aufgabe')
  // There is no extra „Alle Gärten testen“ step any more.
  await expect(page.getByRole('button', { name: /Alle Gärten testen/ })).toHaveCount(0)

  // One step forward, then „Stopp“: right in „Hauptgarten“, one cell short in „Testgarten 2“.
  await buildWalker(page)
  await page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“').selectOption({ label: 'Stopp' })
  await testWorld(page, 'Hauptgarten')
  const banner = stage(page).locator('.result-banner')
  // The level is not done, so the box is not green (PD-064).
  await expect(banner).toContainText('Noch nicht ganz!')
  await expect(banner).toHaveClass(/is-fail/)
  await expect(banner).toContainText('„Hauptgarten“ nach 1 Schritt geschafft')
  await expect(banner).toContainText('Aber „Testgarten 2“ klappt noch nicht.')
  await expect(worldTab(page, 'Testgarten 2')).toHaveAccessibleName('Testgarten 2 – nicht bestanden')
  await expect(summary(page)).toContainText('1 von 2 Pflichtgärten bestanden.')
  await expect(page.locator('.level-header')).toContainText('In Arbeit')
  await banner.getByRole('button', { name: '„Testgarten 2“ ansehen' }).click()
  await expect(worldTab(page, 'Testgarten 2')).toHaveAttribute('aria-selected', 'true')
  await expect(banner).toContainText('Fast!')
  await expect(banner.getByRole('button', { name: '„Testgarten 2“ debuggen' })).toBeVisible()

  // Fixed: the panda walks on until the rock. Testing „Testgarten 2“ checks „Hauptgarten“ too.
  await levelView(page, 'Tabelle')
  await page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“').selectOption({ label: 'Zustand 1' })
  await testWorld(page, 'Testgarten 2')
  await expect(banner).toContainText('Auch alle anderen Gärten klappen.')
  await expect(summary(page)).toContainText('2 von 2 Pflichtgärten bestanden.')
  await expect(summary(page).getByRole('status')).toContainText('Level geschafft!')
  await expect(page.locator('.level-header')).toContainText('Abgeschlossen ✓')
  await expect(summary(page).getByRole('link', { name: 'Weiter mit „Was passiert?“' })).toBeVisible()
  await stayAfterCompletion(page)

  // Changing the program makes the results outdated instead of silently keeping them. (Rules are
  // changed, not deleted, PD-046.)
  await levelView(page, 'Tabelle')
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption({ label: 'Zustand 1' })
  await levelView(page, 'Aufgabe')
  await expect(worldTab(page, 'Hauptgarten')).toHaveAccessibleName('Hauptgarten – noch nicht getestet')

  await page.getByRole('link', { name: 'Zur Levelübersicht' }).first().click()
  await expect(station(page, L01)).toHaveAccessibleName(/Abgeschlossen ✓/)
})

test('a test is an animated run with adjustable speed; pause, resume and stop work', async ({ page }) => {
  // The walker needs one move in the main garden: at „langsam“ its run lasts about a second (ADR-108).
  // The page clock stands still while the test clicks, so no click can come after the run's end.
  await page.clock.install()
  const holdClock = async () => {
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
  }
  await openLevel(page, L01)
  await buildWalker(page)
  await levelView(page, 'Aufgabe')
  await stage(page).getByLabel('Tempo').selectOption('slow')

  // A manual stop gives no result.
  await worldTab(page, 'Testgarten 2').click()
  await holdClock()
  await stage(page).getByRole('button', { name: '„Testgarten 2“ testen' }).click()
  await stage(page).getByRole('button', { name: 'Stopp' }).click()
  await expect(stage(page).locator('.result-banner')).toHaveCount(0)
  await expect(worldTab(page, 'Testgarten 2')).toHaveAccessibleName('Testgarten 2 – noch nicht getestet')
  await stage(page).getByRole('button', { name: 'Zurücksetzen' }).click()
  await worldTab(page, 'Hauptgarten').click()

  await holdClock()
  await stage(page).getByRole('button', { name: '„Hauptgarten“ testen' }).click()
  // While the run plays: pause/stop instead of the test button, a step counter, no result yet.
  await expect(stage(page).getByRole('button', { name: 'Pause' })).toBeVisible()
  await expect(stage(page).locator('.result-banner')).toHaveCount(0)
  await stage(page).getByRole('button', { name: 'Pause' }).click()
  await expect(stage(page).getByRole('button', { name: 'Fortsetzen' })).toBeVisible()
  // The speed can be changed during the run.
  await stage(page).getByLabel('Tempo').selectOption('max')
  await stage(page).getByRole('button', { name: 'Fortsetzen' }).click()
  await page.clock.resume()
  await expect(stage(page).locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })

  // Passing it checks „Testgarten 2“ as well (PD-051) and completes the level.
  await stayAfterCompletion(page)
})

test('a failing world names the missed goal and opens in the debugger with a fixed limit', async ({
  page,
}) => {
  await openLevel(page, L01)
  await levelView(page, 'Tabelle')
  // A new program stops immediately (its one rule leads to „Stopp“, PD-046) and misses the target cell.
  await expect(page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“')).toHaveValue('STOP')
  await testWorld(page, 'Hauptgarten')
  const banner = stage(page).locator('.result-banner')
  await expect(banner).toContainText('Fast!')
  await expect(banner).toContainText('Noch nicht geschafft: Der Panda soll auf Feld (2 | 1) stehen.')
  await expect(worldTab(page, 'Hauptgarten')).toHaveAccessibleName('Hauptgarten – nicht bestanden')

  await banner.getByRole('button', { name: '„Hauptgarten“ debuggen' }).click()
  if (narrow(page))
    await expect(page.getByRole('link', { name: 'Debugger', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
  await expect(page.getByLabel('Schrittlimit')).toHaveCount(0)
  await page.getByRole('button', { name: 'Einzelschritt' }).click()
  await expect(page.locator('.debugger-info')).toContainText('1 von höchstens 80')
  // The bar states the level's verdict, never a tick on a failure (PD-052).
  await expect(page.locator('.debugger-status .status')).toHaveText('Ziel nicht erreicht')
})

test('"Hilfe" gives tips one at a time, the task in other words and the most concrete tip', async ({
  page,
}) => {
  await openLevel(page, 'Durch die Lücke')
  const help = page.getByRole('region', { name: 'Hilfe', exact: true })
  await page.getByRole('button', { name: 'Hilfe', exact: true }).click()
  await help.getByRole('button', { name: 'Gib mir einen Tipp' }).click()
  const tips = help.locator('.hint-list > li')
  await expect(tips).toHaveCount(1)
  await expect(tips.first()).toContainText('Tipp 1:')
  await help.getByRole('button', { name: 'Noch ein Tipp (2 von 3)' }).click()
  await expect(tips).toHaveCount(2)
  await help.getByRole('button', { name: 'Noch ein Tipp (3 von 3)' }).click()
  await expect(tips).toHaveCount(3)
  await expect(help).toContainText('Das war der letzte Tipp.')
  await help.getByRole('button', { name: 'Was muss ich nochmal tun?' }).click()
  await expect(help).toContainText('Lauf an den Felsen links entlang.')
  // Without a guide, "Ich komme gar nicht weiter" gives the most concrete tip (owner decision).
  await help.getByRole('button', { name: 'Ich komme gar nicht weiter' }).click()
  await expect(help).toContainText('Der genaueste Tipp:')
})

test('the introduction opens "Hilfe" with the next step in the first program level (ADR-043)', async ({
  page,
}) => {
  await page.goto('/#/learn')
  await page.getByRole('button', { name: 'Rundgang: So funktioniert die Hilfe' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Bambus pflanzen' })).toBeVisible()
  const guide = page.getByRole('region', { name: 'Hilfe', exact: true })
  // The guide starts as the slim bar (PD-060): one line on how it helps, the first time only.
  await expect(guide.getByText(/Der gelbe Rahmen zeigt, wo du klickst/)).toBeVisible()
  await expect(guideStep(page)).toContainText('Klicke bei ihr auf „+ Aktion“')
  await levelView(page, 'Aufgabe')
  await expect(page.getByRole('link', { name: 'Einführung noch einmal ansehen' })).toBeVisible()
  // Direct control was learnt in chapter 1; program levels do not offer it any more.
  await expect(page.getByRole('group', { name: 'Panda direkt steuern' })).toHaveCount(0)

  // Closing ends the introduction; the button brings the help back, also after a reload.
  await guide.getByRole('button', { name: 'Hilfe schließen' }).click()
  await expect(guide).toHaveCount(0)
  await page.reload()
  const request = page.getByRole('button', { name: 'Hilfe', exact: true })
  await expect(request).toBeVisible()
  await expect(
    page.getByText(/Weißt du nicht weiter\? Hier bekommst du die Aufgabe in anderen Worten/),
  ).toBeVisible()
  await request.click()
  await guide.getByRole('button', { name: 'Ich komme gar nicht weiter' }).click()
  await expect(guide.getByText(/Der gelbe Rahmen zeigt/)).toHaveCount(0)
  await levelView(page, 'Tabelle')
  await appendAction(page, 1, 'Zustand 1', 'placeBlossom')
  await expect(guideStep(page)).toContainText('Als Folgezustand steht schon „Stopp“')
})

test('copying a built-in level leaves the original unchanged (EDIT-01, EDIT-02)', async ({ page }) => {
  await openLevel(page, L01)
  // Origin and copy wait behind „Mehr“ (⋯) in the level header (PD-059).
  await page.locator('.level-actions').getByRole('button', { name: 'Mehr' }).click()
  await expect(page.getByText('Eingebautes Level (schreibgeschützt)')).toBeVisible()
  await page.getByRole('button', { name: 'Als eigenes Level kopieren' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: `Level bearbeiten: Kopie von ${L01}` }),
  ).toBeVisible()
  const title = page.getByLabel('Titel', { exact: true })
  await title.fill('Mein Felsenlevel')
  await title.press('Enter')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Level bearbeiten: Mein Felsenlevel' }),
  ).toBeVisible()

  await (await mainNavLink(page, 'Lernen')).click()
  await expect(station(page, L01)).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Eigene Level' }).getByRole('link', { name: 'Mein Felsenlevel' }),
  ).toBeVisible()
})

test('create a level with a second test world, solve it and confirm solvability (EDIT-03, EDIT-04, REF-05)', async ({
  page,
}) => {
  await page.goto('/#/create')
  await expect(page.getByRole('heading', { level: 1, name: 'Level erstellen' })).toBeVisible()
  await page.getByRole('button', { name: 'Neues Level' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Level bearbeiten: Neues Level' })).toBeVisible()
  await expect(page.getByText('Lösbarkeit nicht bestätigt')).toBeVisible()
  const description = page.getByLabel('Aufgabenbeschreibung')
  await description.fill('Laufe bis vor den Felsen.')
  await description.blur()

  // Rock three cells south of the panda (3|3 facing south) in the main world, by keyboard.
  const canvas = await openWorldEditor(page, false)
  await canvas.focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Objekte im Garten' })).toContainText('(3 | 6)')

  const criteria = page.getByRole('region', { name: 'Ziele für „Hauptgarten“' })
  await expect(criteria).toContainText('Programm endet normal')
  await criteria.getByRole('button', { name: 'Ziel hinzufügen' }).click()
  await criteria.getByLabel('x (Spalte)').fill('3')
  await criteria.getByLabel('y (Zeile)').fill('5')
  await expect(
    criteria.getByRole('button', { name: 'Ziel „Panda steht auf Feld (3 | 5)“ entfernen' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Testgarten hinzufügen' }).click()
  await expect(page.getByRole('radio', { name: '„Testgarten 2“ bearbeiten' })).toBeVisible()
  await page.getByRole('button', { name: '„Hauptgarten“ duplizieren' }).click()
  await expect(page.getByRole('radio', { name: '„Kopie von Hauptgarten“ bearbeiten' })).toBeVisible()
  await page.getByRole('button', { name: '„Testgarten 2“ löschen' }).click()
  await expect(page.getByRole('radio', { name: '„Testgarten 2“ bearbeiten' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Prüfung des Levels' })).toContainText(
    'Das Level ist gültig.',
  )

  await page.getByRole('link', { name: 'Ausprobieren' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Neues Level' })).toBeVisible()
  await buildWalker(page)
  await testWorld(page, 'Hauptgarten')
  await expect(summary(page)).toContainText('Level geschafft!')
  await summary(page).getByRole('button', { name: 'Als Referenzlösung übernehmen' }).click()
  await expect(summary(page)).toContainText('Lösbarkeit bestätigt')

  await page.locator('.level-actions').getByRole('button', { name: 'Mehr' }).click()
  await page.getByRole('link', { name: 'Level bearbeiten' }).click()
  await expect(page.locator('.level-header')).toContainText('Lösbarkeit bestätigt')
  await expectAccessible(page, 'level editor')
})

test('a level page passes axe on every viewport', async ({ page }) => {
  await openLevel(page, L01)
  await expectAccessible(page, 'level page')
})

test('a level page with a result passes axe', async ({ page }) => {
  // In Firefox only the flow and the layout are checked; axe runs in Chromium and WebKit (support.ts).
  await openLevel(page, L01)
  await buildWalker(page)
  await testWorld(page, 'Hauptgarten')
  await expectAccessible(page, 'level page with result')
})

test('built-in levels cannot be opened in the level editor', async ({ page }) => {
  await page.goto('/#/create/L01-vor-dem-felsen')
  await expect(page.getByRole('main').getByRole('status')).toContainText('schreibgeschützt')
  await expect(page.getByLabel('Titel', { exact: true })).toHaveCount(0)
})

test('a custom direct-control level: steer it, then the steered way confirms solvability (ADR-035)', async ({
  page,
}) => {
  await page.goto('/#/create')
  await page.getByRole('button', { name: 'Neues Level' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Level bearbeiten: Neues Level' })).toBeVisible()
  await page.getByLabel('Lösungsweg').selectOption('direct')
  await expect(page.getByLabel(/^Schwierigkeit/)).toHaveValue('0')
  const story = page.getByLabel(/Satz des Pandas/)
  await story.fill('Einfach mal losgehen!')
  await story.press('Enter')

  await page.getByRole('link', { name: 'Ausprobieren' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Neues Level' })).toBeVisible()
  await expect(page.locator('.panda-says')).toContainText('Einfach mal losgehen!')
  const controls = page.getByRole('group', { name: 'Panda steuern' })
  await controls.getByRole('button', { name: 'Vorwärts' }).click()
  await controls.getByRole('button', { name: 'Fertig – Panda hält an' }).click()
  const summaryBox = page.locator('.level-summary')
  await expect(summaryBox).toContainText('Level geschafft!')
  await summaryBox.getByRole('button', { name: 'Als Referenzlösung übernehmen' }).click()
  await expect(summaryBox).toContainText('Lösbarkeit bestätigt')
})
