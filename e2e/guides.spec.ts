// "Hilfe" – "Ich komme gar nicht weiter" – while testing and debugging, and "Level neu beginnen"
// (ADR-043, ADR-047), in
// every browser/viewport project. The first program level "Bambus pflanzen" has one test world (tester
// feedback #14); "Vor dem Felsen anhalten" has two, which are checked once the chosen one passed (PD-051).
import { expect, test, type Page } from '@playwright/test'
import { appendAction, stayAfterCompletion, actionTile, openHelp } from './support'

const L04 = 'L04-bluete-ablegen'
const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024
const guide = (page: Page) => page.getByRole('region', { name: 'Hilfe', exact: true })
const stage = (page: Page) => page.locator('.level-stage')

/** Phones show one view at a time; wide screens show everything together. */
async function view(page: Page, name: 'task' | 'table' | 'debugger'): Promise<void> {
  if (narrow(page)) await page.goto(`/#/learn/${L04}/${name}`)
}

/** The rule the guide asks for: "Zustand 1" places a blossom and stops (its rule already stops, PD-046). */
async function buildSolution(page: Page): Promise<void> {
  await page.goto(`/#/learn/${L04}/table`)
  await appendAction(page, 1, 'Zustand 1', 'placeBlossom')
  await expect(page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“')).toHaveValue('STOP')
}

/** A second start state that walks forever: the steps of the guide are done, the test fails. */
async function startInWalker(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Zustand hinzufügen' }).first().click()
  await appendAction(page, 1, 'Zustand 2', 'move')
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 2“').selectOption({ label: 'Zustand 2' })
  await page.getByRole('radio', { name: 'Startzustand' }).nth(1).check()
}

test('the help follows a running, paused and reset test up to the solved level', async ({
  page,
  browserName,
}) => {
  await buildSolution(page)
  await startInWalker(page)
  await view(page, 'task')
  await stage(page).getByLabel('Tempo').selectOption('slow')
  await stage(page).getByRole('button', { name: '„Hauptgarten“ testen' }).click()
  await expect(guide(page)).toContainText('Der Panda läuft gerade.')
  await expect(page.locator('.guide-ring')).toBeVisible()
  await stage(page).getByRole('button', { name: 'Pause' }).click()
  await expect(guide(page)).toContainText('Der Test ist angehalten. Klicke auf „Fortsetzen“')
  // Changing the program resets the paused run (#17, ADR-103): a new test starts instead of "Fortsetzen".
  await view(page, 'table')
  // WebKitGTK on the Linux CI runner reports this radio as "not stable" for 30 s although nothing
  // moves (identical screencast frames, CI run 46026788908); Windows WebKit and the other browsers
  // pass the actionability checks. The click is still real; the test is about the reset.
  await page
    .getByRole('radio', { name: 'Startzustand' })
    .first()
    .check({ force: browserName === 'webkit' })
  await view(page, 'task')
  await expect(stage(page).getByRole('button', { name: 'Fortsetzen' })).toHaveCount(0)
  await expect(guide(page)).toContainText('Klicke auf den grünen Knopf „… testen“')
  await stage(page).getByLabel('Tempo').selectOption('max')
  await stage(page).getByRole('button', { name: '„Hauptgarten“ testen' }).click()
  await expect(stage(page).locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })
  // One world: passing it completes the level.
  await stayAfterCompletion(page)
  await expect(page.getByText('Level geschafft!')).toBeVisible()
  await expect(guide(page)).toContainText('Geschafft! Du hast alles erledigt')
})

test('with several test worlds passing the chosen one checks the others and completes the level (PD-051)', async ({
  page,
}) => {
  const L01 = 'L01-vor-dem-felsen'
  await page.goto(`/#/learn/${L01}/table`)
  // The program in the order of the guide: the sensor brings a rule for „ja“ (rock ahead, it already
  // stops) and one for „nein“ (PD-046), which goes forward and stays in Zustand 1.
  await page.getByRole('checkbox', { name: 'Felsen vorne' }).check()
  await expect(page.getByLabel('Felsen vorne für Regel 2 in „Zustand 1“')).toHaveValue('false')
  await appendAction(page, 2, 'Zustand 1', 'move')
  await page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“').selectOption({ label: 'Zustand 1' })
  if (narrow(page)) await page.goto(`/#/learn/${L01}/task`)
  await page.getByRole('button', { name: 'Hilfe', exact: true }).click()
  await guide(page).getByRole('button', { name: 'Ich komme gar nicht weiter' }).click()
  await stage(page).getByLabel('Tempo').selectOption('max')
  await stage(page).getByRole('button', { name: '„Hauptgarten“ testen' }).click()
  await expect(stage(page).locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })
  await expect(stage(page).locator('.result-banner')).toContainText('Auch alle anderen Gärten klappen.')
  await expect(page.getByText('Level geschafft!')).toBeVisible()
  await stayAfterCompletion(page)
  await expect(guide(page)).toContainText('Geschafft! Du hast alles erledigt')
})

test('after a failed test the help leads into the debugger, step by step', async ({ page }) => {
  await buildSolution(page)
  await startInWalker(page)
  await view(page, 'task')
  await stage(page).getByLabel('Tempo').selectOption('max')
  await stage(page).getByRole('button', { name: '„Hauptgarten“ testen' }).click()
  await expect(stage(page).locator('.result-banner')).toBeVisible({ timeout: 20_000 })
  await expect(guide(page)).toContainText('Das hat noch nicht geklappt.')
  await page.getByRole('button', { name: '„Hauptgarten“ debuggen' }).click()
  await expect(guide(page)).toContainText('Klicke auf „Einzelschritt“.')
  await expect(page.locator('.guide-ring')).toBeVisible()
  await page.getByRole('button', { name: 'Einzelschritt' }).first().click()
  await expect(guide(page)).toContainText('Klicke auf „Einzelschritt“.')
})

test('"Level neu beginnen" resets program, hints, guide and progress of this level', async ({ page }) => {
  await buildSolution(page)
  await view(page, 'task')
  await openHelp(page)
  await guide(page).getByRole('button', { name: 'Gib mir einen Tipp' }).click()
  await expect(page.getByText('Tipp 1:')).toBeVisible()
  // Below 1024 px the open help is a sheet over the page (PD-060); Escape closes it.
  if (narrow(page)) await page.keyboard.press('Escape')
  await stage(page).getByLabel('Tempo').selectOption('max')
  await stage(page).getByRole('button', { name: '„Hauptgarten“ testen' }).click()
  await expect(stage(page).locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })
  await stayAfterCompletion(page)
  await expect(page.getByText('Level geschafft!')).toBeVisible()

  await page.getByRole('button', { name: 'Level neu beginnen' }).click()
  await expect(page.getByText(/„Bambus pflanzen“ wirklich neu beginnen\?/)).toBeVisible()
  await page.getByRole('button', { name: 'Ja, neu beginnen' }).click()
  await expect(page.getByText('Level geschafft!')).toHaveCount(0)
  await expect(page.getByText('Tipp 1:')).toHaveCount(0)
  await page.goto(`/#/learn/${L04}/table`)
  // A new program again: its one rule has no action yet (PD-046).
  await expect(actionTile(page, 1, 'Zustand 1', 1)).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Aktion für Regel 1 in „Zustand 1“', exact: true }),
  ).toBeVisible()
  // The introduction ended with the completed level; the help starts again at its first step.
  await page.getByRole('button', { name: 'Hilfe', exact: true }).click()
  await guide(page).getByRole('button', { name: 'Ich komme gar nicht weiter' }).click()
  await expect(guide(page)).toContainText('Klicke bei ihr auf „+ Aktion“ und dann auf „Bambus pflanzen“')
  // Saved at once: a reload shows the level as not started.
  await page.reload()
  await page.goto('/#/learn')
  await expect(page.getByText(/von 58 Leveln abgeschlossen/)).toHaveText(/^0 von 58/)
})

test('"Hilfe: So baust du ein Programm" in the sandbox opens only the first time, below the program, with an X', async ({
  page,
}) => {
  // In levels the same text answers "Wie baue ich ein Programm?" in "Hilfe" (ADR-048).
  await page.goto(`/#/learn/${L04}/table`)
  await expect(page.locator('details.program-help')).toHaveCount(0)
  await page.goto('/#/sandbox/table')
  const help = page.locator('details.program-help')
  await expect(help).toHaveAttribute('open', '')
  // Below the table: the rules come first.
  const tableBottom = await page.locator('.transition-table, .state-section').last().boundingBox()
  const helpTop = await help.boundingBox()
  expect(helpTop?.y ?? 0).toBeGreaterThan(tableBottom?.y ?? Infinity)
  await page.getByRole('button', { name: 'Hilfe zuklappen' }).click()
  await expect(help).not.toHaveAttribute('open', '')
  // After a reload the help starts folded; it opens on request.
  await page.reload()
  await expect(page.getByText('Hilfe: So baust du ein Programm')).toBeVisible()
  await expect(help).not.toHaveAttribute('open', '')
  await page.getByText('Hilfe: So baust du ein Programm').click()
  await expect(help).toHaveAttribute('open', '')
})
