// "Hilfe" – "Ich komme gar nicht weiter" – while testing and debugging, and "Level neu beginnen"
// (ADR-043, ADR-047), in
// every browser/viewport project. The first program level "Bambus pflanzen" has one test world (tester
// feedback #14); "Vor dem Felsen anhalten" has two, so the help asks for "Alle Gärten testen" there.
import { expect, test, type Page } from '@playwright/test'
import { stayAfterCompletion } from './support'

const L04 = 'L04-bluete-ablegen'
const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024
const guide = (page: Page) => page.getByRole('region', { name: 'Hilfe', exact: true })
const stage = (page: Page) => page.locator('.level-stage')

/** Phones show one view at a time; wide screens show everything together. */
async function view(page: Page, name: 'task' | 'table' | 'debugger'): Promise<void> {
  if (narrow(page)) await page.goto(`/#/learn/${L04}/${name}`)
}

/** The rule the guide asks for: "Zustand 1" places a blossom and stops. */
async function buildSolution(page: Page): Promise<void> {
  await page.goto(`/#/learn/${L04}/table`)
  await page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }).click()
  await page.getByLabel('Aktion von Regel 1 in „Zustand 1“').selectOption('placeBlossom')
  await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption('STOP')
}

/** A second start state that walks forever: the steps of the guide are done, the test fails. */
async function startInWalker(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Zustand hinzufügen' }).first().click()
  await page.getByRole('button', { name: 'Regel zu „Zustand 2“ hinzufügen' }).click()
  await page.getByLabel('Aktion von Regel 1 in „Zustand 2“').selectOption('move')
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
  // One world: passing it completes the level, so the help does not ask for "Alle Gärten testen".
  await stayAfterCompletion(page)
  await expect(page.getByText('Level geschafft!')).toBeVisible()
  await expect(guide(page)).toContainText('Geschafft! Du hast alles erledigt')
})

test('with several test worlds the help asks for "Alle Gärten testen" after the first one passed', async ({
  page,
}) => {
  const L01 = 'L01-vor-dem-felsen'
  await page.goto(`/#/learn/${L01}/table`)
  // The program in the order of the guide: no rock ahead – forward; rock ahead – stop.
  await page.getByRole('checkbox', { name: 'Felsen vorne' }).check()
  const addRule = page.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' })
  await addRule.click()
  await page.getByLabel('Felsen vorne für Regel 1 in „Zustand 1“').selectOption('false')
  await page.getByLabel('Aktion von Regel 1 in „Zustand 1“').selectOption('move')
  await addRule.click()
  await page.getByLabel('Felsen vorne für Regel 2 in „Zustand 1“').selectOption('true')
  await page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“').selectOption('STOP')
  if (narrow(page)) await page.goto(`/#/learn/${L01}/task`)
  await page.getByRole('button', { name: 'Hilfe', exact: true }).click()
  await guide(page).getByRole('button', { name: 'Ich komme gar nicht weiter' }).click()
  await stage(page).getByLabel('Tempo').selectOption('max')
  await stage(page).getByRole('button', { name: '„Hauptgarten“ testen' }).click()
  await expect(stage(page).locator('.result-banner')).toContainText('Bestanden!', { timeout: 20_000 })
  await expect(guide(page)).toContainText('Klicke jetzt auf „Alle Gärten testen“')
  await page.getByRole('button', { name: /Alle Gärten testen/ }).click()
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
  await guide(page).getByRole('button', { name: 'Gib mir einen Tipp' }).click()
  await expect(page.getByText('Tipp 1:')).toBeVisible()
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
  await expect(page.getByLabel('Aktion von Regel 1 in „Zustand 1“')).toHaveCount(0)
  // The introduction ended with the completed level; the help starts again at its first step.
  await page.getByRole('button', { name: 'Hilfe', exact: true }).click()
  await guide(page).getByRole('button', { name: 'Ich komme gar nicht weiter' }).click()
  await expect(guide(page)).toContainText('Klicke unter Zustand 1 auf „Regel … hinzufügen“')
  // Saved at once: a reload shows the level as not started.
  await page.reload()
  await page.goto('/#/learn')
  await expect(page.getByText(/von 63 Leveln abgeschlossen/)).toHaveText(/^0 von 63/)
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
