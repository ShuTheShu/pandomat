// Path 3 „Panda-Meister“ (PD-079) in every browser/viewport project: writing a run to Ja into the
// table of „Lauf finden“ (PD-097), filling in a state table (PD-083), a conversion with the finished state table
// beside the task and its guide, jumps without reading added in the table, removing a jump with the ε-NFA beside the task,
// and „Mitlaufen“ (PD-085) with the whole run in the debugger's Lauf-Tabelle (PD-086). The new start
// of path 3 (PD-091): the state table of an automaton with one next state per symbol with its guide,
// and „Finde alle Läufe“ (PD-088). The gentler jump chapters (PD-092): following and playing a jump,
// the state table with jumps, and the toggle of the Lauf-Tabelle in the control row of a DFA. One
// automaton for „Mehrere Läufe“ (PD-093): the first table of sets uses it, with its guide. Each
// conversion derives its table first (PD-094), bamboo first as in the rule table (PD-095).
import { expect, test, type Page } from '@playwright/test'
import { axeViolations, clearDockEdge, guideStep } from './support'

const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024

async function openLevel(
  page: Page,
  id: string,
  view: 'task' | 'table' | 'debugger' = 'task',
): Promise<void> {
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
  await clearDockEdge(page)
  expect(await axeViolations(page, label)).toEqual([])
}

const L64 = 'L64-finde-einen-lauf'

/** „Lauf finden“ (PD-097): the card, its choices of the open row and „Prüfen“. */
function runCard(page: Page, all = false) {
  const card = page.getByRole('region', { name: all ? 'Alle Läufe eintragen' : 'Lauf eintragen' })
  const choice = card.getByRole('group', { name: /^Lauf \d+ ist in/ })
  const pick = async (group: RegExp, name: string) => {
    await choice.getByRole('group', { name: group }).getByRole('radio', { name, exact: true }).check()
    await card.getByRole('button', { name: 'Prüfen' }).click()
  }
  return {
    card,
    read: (name: string) => pick(/^Liest/, name),
    jump: (name: string) => pick(/^Springt ohne Lesen/, name),
    stop: async () => {
      await choice.getByRole('radio', { name: 'Hört auf' }).check()
      await card.getByRole('button', { name: 'Prüfen' }).click()
    },
    nextRun: () => card.getByRole('button', { name: 'Nächster Lauf' }).click(),
  }
}

test('„Lauf finden“: the learner writes a run to Ja into the Lauf-Tabelle, step by step (PD-097)', async ({
  page,
}) => {
  await openLevel(page, L64)
  const { card, read } = runCard(page)
  // A step the automaton cannot take is named and not written.
  await read('C')
  await expect(card.getByRole('status')).toContainText('A geht mit Bambus nicht nach C.')
  await expectAccessible(page, 'writing a run')
  // „Bambus, Bambus, Lücke“ (PD-082): stay in A at the first bamboo, guess B at the second.
  for (const name of ['A', 'B', 'C']) await read(name)
  await expect(card.getByRole('row', { name: /^1 / })).toContainText('Ja')
  await expect(page.getByRole('dialog', { name: 'Super, geschafft!' })).toBeVisible()
  // The run is saved: after a reload the word is still found (an iPhone app reloads often).
  await expect(page.locator('.save-indicator')).toContainText('Gespeichert', { timeout: 10_000 })
  await page.reload()
  await openLevel(page, L64, 'task')
  const words = page.getByRole('list', { name: 'Beispielwörter' })
  await expect(words.getByRole('button').first()).toContainText('Lauf zum Ja gefunden')
})

test('„Mitlaufen“: the learner fills in the Lauf-Tabelle column by column, then the debugger is free', async ({
  page,
}) => {
  // Seven columns, two ends and two axe scans: slow in WebKit while the whole suite runs.
  test.slow()
  await openLevel(page, 'L67-in-welchen-zustaenden')
  const card = page.getByRole('region', { name: 'Mitlaufen', exact: true })
  const open = () => card.getByRole('group', { name: /^Nach Zeichen/ })
  const check = () => card.getByRole('button', { name: 'Prüfen' }).click()
  const tick = async (names: readonly string[]) => {
    for (const name of names) await open().getByRole('checkbox', { name, exact: true }).check()
  }
  const end = async (answer: 'Ja' | 'Nein') => {
    await card
      .getByRole('group', { name: 'Sagt der Automat am Ende Ja?' })
      .getByRole('radio', { name: answer })
      .check()
    await check()
  }
  // The first mistake is named with the rule that is missed.
  await expect(open()).toHaveAccessibleName('Nach Zeichen 1 (Bambus)')
  await tick(['A'])
  await check()
  await expect(card.getByRole('status')).toContainText('B fehlt: A geht mit Bambus nach B.')
  await expectAccessible(page, 'follow along with a mistake')
  await tick(['B'])
  await check()
  await expect(card.getByRole('status')).toContainText('Stimmt.')
  await tick(['A', 'B', 'C'])
  await check()
  await tick(['A', 'C'])
  await check()
  await end('Ja')
  await card.getByRole('button', { name: 'Weiter mit dem nächsten Wort' }).click()
  for (const set of [['A', 'B'], ['A', 'C'], ['A']]) {
    await tick(set)
    await check()
  }
  await end('Nein')
  await expect(page.getByRole('dialog', { name: 'Super, geschafft!' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card.getByRole('status')).toContainText('Du bist bei jedem Wort richtig mitgelaufen.')
  await expectAccessible(page, 'follow along done')
  // Done: the debugger is free and shows the whole run of the word at once.
  if (narrow(page)) await openLevel(page, 'L67-in-welchen-zustaenden', 'debugger')
  const debuggerRegion = page.getByRole('region', { name: 'Simulation und Debugger' })
  await debuggerRegion.getByRole('button', { name: 'Lauf-Tabelle' }).click()
  // By keyboard: on a phone the dock scrolls (at most 45vh), and with the fonts of the Linux runner
  // „Ganzer Lauf“ sits at its lower edge, where a pointer hit test keeps meeting the edge (as with
  // `clearDockEdge`). Users scroll the dock; the keys need no hit test.
  const whole = debuggerRegion.getByRole('checkbox', { name: 'Ganzer Lauf' })
  await whole.press('Space')
  await expect(whole).toBeChecked()
  const current = debuggerRegion.locator('th[aria-current="step"]')
  await debuggerRegion.getByRole('button', { name: 'Zu 2. Lücke springen' }).press('Enter')
  await expect(current).toHaveText('2. Lücke')
  await expect(debuggerRegion.getByText(/bis Zeichen 2/)).toBeVisible()
})

test('„Zustandstabelle“: rows appear for every new set until the table is complete', async ({ page }) => {
  // Twelve cells, four checks and two axe scans: slow in WebKit while the whole suite runs.
  test.slow()
  await openLevel(page, 'L102-die-zustandstabelle')
  const card = page.getByRole('region', { name: 'Zustandstabelle' })
  const cell = (row: string, symbol: string) => card.getByRole('group', { name: `Von ${row} mit ${symbol}` })
  const check = () => card.getByRole('button', { name: 'Prüfen' }).click()
  await expect(card.getByRole('group', { name: /^Zeile / })).toHaveCount(1)
  // A wrong cell names its first mistake with the rule (PD-085).
  await cell('A', 'Bambus').getByRole('checkbox', { name: 'B', exact: true }).check()
  await check()
  await expect(cell('A', 'Bambus')).toContainText('A fehlt: A bleibt mit Bambus in A.')
  await expectAccessible(page, 'state table with a wrong cell')
  // A, A+B, A+C, A+B+C: where the runs are after Lücke and Bambus, and whether C is in the set.
  const rows: [string, string[], string[], 'Ja' | 'Nein'][] = [
    ['A', ['A'], ['A', 'B'], 'Nein'],
    ['A+B', ['A', 'C'], ['A', 'B', 'C'], 'Nein'],
    ['A+C', ['A'], ['A', 'B'], 'Ja'],
    ['A+B+C', ['A', 'C'], ['A', 'B', 'C'], 'Ja'],
  ]
  for (const [row, gap, bamboo, yes] of rows) {
    for (const name of gap) await cell(row, 'Lücke').getByRole('checkbox', { name, exact: true }).check()
    for (const name of bamboo) await cell(row, 'Bambus').getByRole('checkbox', { name, exact: true }).check()
    await card
      .getByRole('group', { name: `Ist in ${row} ein Ja-Zustand?` })
      .getByRole('radio', { name: yes })
      .check()
    await check()
  }
  const dialog = page.getByRole('dialog', { name: 'Super, geschafft!' })
  await expect(dialog).toBeVisible()
  // The last main level of „Mehrere Läufe“ sums up the chapter (PD-090).
  await expect(dialog.getByRole('region', { name: 'Das kannst du jetzt' })).toContainText(
    'mindestens ein Lauf in einem Ja-Zustand endet',
  )
  await page.keyboard.press('Escape')
  await expect(card.getByRole('status')).toContainText('Die Tabelle ist fertig.')
  await expect(cell('A+B+C', 'Bambus').getByRole('checkbox', { name: 'C', exact: true })).toBeDisabled()
  await expectAccessible(page, 'complete state table')
})

test('the first table of sets: the automaton of the chapter, the guide fills the first row (PD-093)', async ({
  page,
}) => {
  await openLevel(page, 'L107-mengen-in-der-tabelle')
  await expect(guideStep(page)).toContainText('Die erste Zeile ist „A“')
  const card = page.getByRole('region', { name: 'Zustandstabelle' })
  const cell = (symbol: string) => card.getByRole('group', { name: `Von A mit ${symbol}` })
  // The automaton of the whole chapter: A, B and C, so C can be ticked too.
  await expect(cell('Bambus').getByRole('checkbox')).toHaveCount(4)
  await cell('Lücke').getByRole('checkbox', { name: 'A', exact: true }).check()
  for (const name of ['A', 'B']) await cell('Bambus').getByRole('checkbox', { name, exact: true }).check()
  await card
    .getByRole('group', { name: 'Ist in A ein Ja-Zustand?' })
    .getByRole('radio', { name: 'Nein' })
    .check()
  await card.getByRole('button', { name: 'Prüfen' }).click()
  await expect(card.getByRole('group', { name: /^Zeile / })).toHaveCount(2)
  await expect(card.getByRole('group', { name: 'Zeile A+B' })).toBeVisible()
})

test('the first state table: one state per row, the guide fills the first row with the learner', async ({
  page,
}) => {
  await openLevel(page, 'L104-die-tabelle-eines-automaten')
  await expect(guideStep(page)).toContainText('Die erste Zeile ist „gerade“')
  const card = page.getByRole('region', { name: 'Zustandstabelle' })
  const choose = async (row: string, gap: string, bamboo: string, yes: 'Ja' | 'Nein') => {
    await card
      .getByRole('group', { name: `Von ${row} mit Lücke` })
      .getByRole('radio', { name: gap, exact: true })
      .check()
    await card
      .getByRole('group', { name: `Von ${row} mit Bambus` })
      .getByRole('radio', { name: bamboo, exact: true })
      .check()
    await card
      .getByRole('group', { name: `Ist ${row} ein Ja-Zustand?` })
      .getByRole('radio', { name: yes })
      .check()
    await card.getByRole('button', { name: 'Prüfen' }).click()
  }
  await choose('gerade', 'gerade', 'ungerade', 'Ja')
  await expect(card.getByRole('group', { name: /^Zeile / })).toHaveCount(2)
  await expectAccessible(page, 'state table of one state per row')
  await choose('ungerade', 'ungerade', 'gerade', 'Nein')
  await expect(page.getByRole('dialog', { name: 'Super, geschafft!' })).toBeVisible()
})

test('„Finde alle Läufe“: every run of a word is a row, also the one to Nein (PD-097)', async ({ page }) => {
  await openLevel(page, 'L106-finde-alle-laeufe')
  const { card, read, nextRun } = runCard(page, true)
  // „Bambus, Lücke“: A A A ends in Nein, A B C in Ja.
  for (const name of ['A', 'A']) await read(name)
  await expect(card.getByRole('status')).toContainText('Dieser Lauf ist fertig: 1 von 2 Läufen.')
  await nextRun()
  for (const name of ['B', 'C']) await read(name)
  await expect(card.getByRole('status')).toContainText('Du hast jeden Lauf dieses Wortes eingetragen.')
  const words = page.getByRole('list', { name: 'Beispielwörter' })
  await expect(words.getByRole('button').first()).toContainText('Alle Läufe gefunden')
  await expect(words.getByRole('button').nth(1)).toContainText('0 von 3 Läufen gefunden')
  await expectAccessible(page, 'find all runs')
})

test('a conversion: first the table in a level of its own, then the automaton from it (PD-094)', async ({
  page,
}) => {
  await openLevel(page, 'L113-erst-die-tabelle')
  const card = page.getByRole('region', { name: 'Zustandstabelle' })
  const cell = (row: string, symbol: string) => card.getByRole('group', { name: `Von ${row} mit ${symbol}` })
  // Bamboo first, as in the rule table (PD-095).
  await expect(card.getByRole('group', { name: /^Von A mit / }).first()).toHaveAccessibleName(
    'Von A mit Bambus',
  )
  const rows: [string, string[], string[], 'Ja' | 'Nein'][] = [
    ['A', ['A'], ['A', 'B'], 'Nein'],
    ['A+B', ['A', 'C'], ['A', 'B'], 'Nein'],
    ['A+C', ['A'], ['A', 'B'], 'Ja'],
  ]
  for (const [row, bamboo, gap, yes] of rows) {
    for (const name of bamboo) await cell(row, 'Bambus').getByRole('checkbox', { name, exact: true }).check()
    for (const name of gap) await cell(row, 'Lücke').getByRole('checkbox', { name, exact: true }).check()
    await card
      .getByRole('group', { name: `Ist in ${row} ein Ja-Zustand?` })
      .getByRole('radio', { name: yes })
      .check()
    await card.getByRole('button', { name: 'Prüfen' }).click()
  }
  await expect(page.getByRole('dialog', { name: 'Super, geschafft!' })).toBeVisible()
  // The next level builds from that table and says so.
  await openLevel(page, 'L75-selbst-umwandeln')
  await expect(page.getByText('Die Tabelle hast du im letzten Level selbst hergeleitet.')).toBeVisible()
  const given = page.getByRole('region', { name: 'Gegebener Automat' })
  await expect(given.getByRole('button', { name: 'Zustandstabelle' })).toHaveAttribute('aria-pressed', 'true')
  await expect(given.getByRole('columnheader').nth(1)).toHaveText('Mit Bambus')
  await expect(given.getByRole('rowheader', { name: 'A+C' })).toBeVisible()
})

test('a conversion shows the finished state table and guides to the first row', async ({ page }) => {
  await openLevel(page, 'L74-aus-mengen-werden-zustaende')
  const given = page.getByRole('region', { name: 'Gegebener Automat' })
  await expect(given).toContainText('Nur zum Lesen.')
  await expect(given.getByRole('combobox')).toHaveCount(0)
  await expect(given.getByRole('button', { name: 'Zustandstabelle' })).toHaveAttribute('aria-pressed', 'true')
  await expect(given.getByRole('rowheader', { name: 'A+B+C' })).toBeVisible()
  // Four columns fit into the card, also on a phone.
  const table = await given.getByRole('table', { name: 'Zustandstabelle' }).boundingBox()
  const card = await given.boundingBox()
  expect((table?.x ?? 0) + (table?.width ?? 0)).toBeLessThanOrEqual((card?.x ?? 0) + (card?.width ?? 0))
  await expect(guideStep(page)).toContainText('Nenne deinen ersten Zustand „A“.')
  await expectAccessible(page, 'conversion level')
  await given.getByRole('button', { name: 'Graph' }).click()
  await expect(given.getByRole('button', { name: 'Graph' })).toHaveAttribute('aria-pressed', 'true')
})

test('jumps without reading glue two automata to one start', async ({ page }) => {
  const id = 'L79-entweder-oder'
  await openLevel(page, id, narrow(page) ? 'table' : 'task')
  for (const target of ['nur Bambus', 'gerade']) {
    await page.getByRole('button', { name: 'Neue Regel in „Start“' }).click()
    const form = page.getByRole('group', { name: 'Neue Regel in „Start“' })
    // Only jumps may be added (PD-096): no reading rule, no new state.
    await expect(form.getByLabel('Liest').locator('option')).toHaveText(['— ohne Lesen'])
    await expect(form.getByLabel('Folgezustand').locator('option', { hasText: 'Neuer Zustand' })).toHaveCount(
      0,
    )
    await form.getByLabel('Liest').selectOption({ label: '— ohne Lesen' })
    await form.getByLabel('Folgezustand').selectOption({ label: target })
  }
  await expect(page.getByLabel('Sprung ohne Lesen in „Start“')).toHaveCount(2)
  await expectAccessible(page, 'jumps in the table')
  // The start follows both jumps; „Bambus“ then leaves „nur Bambus“ and „ungerade“.
  await openLevel(page, id, narrow(page) ? 'debugger' : 'task')
  const debuggerRegion = page.getByRole('region', { name: 'Simulation und Debugger' })
  await debuggerRegion.getByRole('button', { name: /Einzelschritt/ }).click()
  await expect(debuggerRegion).toContainText('Zustände: nur Bambus, ungerade')
})

test('removing a jump: the automaton with the jump stands beside the task, the guide starts', async ({
  page,
}) => {
  await openLevel(page, 'L83-ohne-spruenge')
  const given = page.getByRole('region', { name: 'Gegebener Automat' })
  // The jump table of the level before comes first (PD-098).
  const table = given.getByRole('table', { name: 'Sprungtabelle' })
  await expect(table.getByRole('row', { name: /^A A, B B A Ja$/ })).toBeVisible()
  await given.getByRole('button', { name: 'Tabelle', exact: true }).click()
  // „Mit Sensoren“: a jump reads nothing and does nothing.
  await expect(given.getByRole('row', { name: /egal egal keine Sprung ohne Lesen in „A“: B/ })).toBeVisible()
  // The invitation to a new view belongs to the learner's table, not to the given automaton.
  await expect(given.getByRole('complementary', { name: 'Neu: „Mit Zeichen“.' })).toHaveCount(0)
  await expect(guideStep(page)).toContainText('Nenne den ersten Zustand „A“.')
  await expectAccessible(page, 'removing a jump')
})

test('the jump table: one row per state, what it reaches without reading and its rules (PD-098)', async ({
  page,
}) => {
  await openLevel(page, 'L115-die-sprungtabelle')
  await expect(guideStep(page)).toContainText('Zeile A: A springt ohne Lesen nach B.')
  const card = page.getByRole('region', { name: 'Sprungtabelle' })
  await expect(card.getByRole('group', { name: /^Zeile [AB]$/ })).toHaveCount(2)
  const tick = async (group: string, names: string[]) => {
    for (const name of names)
      await card.getByRole('group', { name: group }).getByRole('checkbox', { name, exact: true }).check()
  }
  const yes = (row: string) =>
    card
      .getByRole('group', { name: `Endet das Wort in ${row}: Ja oder Nein?` })
      .getByRole('radio', { name: 'Ja' })
      .check()
  await tick('Von A ohne Lesen erreichbar', ['A', 'B'])
  await tick('Zeile A mit Bambus', ['B'])
  // A mistake first: B comes only by the jump after reading.
  await tick('Zeile A mit Lücke', ['A', 'B'])
  await yes('A')
  await card.getByRole('button', { name: 'Prüfen' }).click()
  await expect(card.getByRole('group', { name: 'Zeile A mit Lücke' })).toContainText(
    'Dorthin springt der Lauf erst nach dem Lesen.',
  )
  await expectAccessible(page, 'jump table with a mistake')
  await card
    .getByRole('group', { name: 'Zeile A mit Lücke' })
    .getByRole('checkbox', { name: 'B', exact: true })
    .uncheck()
  await tick('Von B ohne Lesen erreichbar', ['B'])
  await tick('Zeile B mit Bambus', ['B'])
  await tick('Zeile B mit Lücke', ['Kein Zustand'])
  await yes('B')
  await card.getByRole('button', { name: 'Prüfen' }).click()
  await expect(page.getByRole('dialog', { name: 'Super, geschafft!' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card.getByRole('status')).toContainText('Die Sprungtabelle ist fertig.')
})

test('„Mitlaufen mit Sprung“: after every Lücke the jump puts the runs in B as well', async ({ page }) => {
  await openLevel(page, 'L109-mitlaufen-mit-sprung')
  const card = page.getByRole('region', { name: 'Mitlaufen', exact: true })
  const open = () => card.getByRole('group', { name: /^Nach Zeichen/ })
  const check = () => card.getByRole('button', { name: 'Prüfen' }).click()
  const tick = async (names: readonly string[]) => {
    for (const name of names) await open().getByRole('checkbox', { name, exact: true }).check()
  }
  // The start column is given: A and, by the jump, B.
  await expect(card.getByRole('table')).toContainText('A, B')
  // Forgetting the jump is named with the jump.
  await tick(['A'])
  await check()
  await expect(card.getByRole('status')).toContainText('B fehlt')
  await expectAccessible(page, 'follow along with a jump')
  await tick(['B'])
  await check()
  await expect(card.getByRole('status')).toContainText('Stimmt.')
  await tick(['A', 'B'])
  await check()
  await tick(['B'])
  await check()
  await card
    .getByRole('group', { name: 'Sagt der Automat am Ende Ja?' })
    .getByRole('radio', { name: 'Ja' })
    .check()
  await check()
  await expect(card.getByRole('button', { name: 'Weiter mit dem nächsten Wort' })).toBeVisible()
})

test('„Wo springt der Lauf?“: a jump is a choice of its own, in the column where it happens', async ({
  page,
}) => {
  await openLevel(page, 'L110-wo-springt-der-lauf')
  const { card, read, jump, stop, nextRun } = runCard(page, true)
  // The open row offers reading and jumping, each as a group of its own.
  await expect(card.getByRole('group', { name: 'Springt ohne Lesen nach:' })).toBeVisible()
  await expectAccessible(page, 'a jump to choose')
  // „Lücke, Bambus“: jumping at once ends at the Lücke, since B has no rule for it.
  await jump('B')
  await expect(card.getByRole('row', { name: /^1 / })).toContainText('A → B')
  await stop()
  await nextRun()
  await read('A')
  await jump('B')
  await read('B')
  const words = page.getByRole('list', { name: 'Beispielwörter' })
  await expect(words.getByRole('button').first()).toContainText('Alle Läufe gefunden')
})

test('the state table with jumps: the first row is the start with the targets of its jumps', async ({
  page,
}) => {
  // Fifteen cells, five checks and an axe scan: slow in WebKit while the whole suite runs.
  test.slow()
  await openLevel(page, 'L112-spruenge-in-der-tabelle')
  const card = page.getByRole('region', { name: 'Zustandstabelle' })
  const cell = (row: string, symbol: string) => card.getByRole('group', { name: `Von ${row} mit ${symbol}` })
  await expect(card.getByRole('group', { name: /^Zeile / })).toHaveCount(1)
  const rows: [string, string[], string[], 'Ja' | 'Nein'][] = [
    ['Start+nur Bambus+gerade', ['gerade'], ['nur Bambus', 'ungerade'], 'Ja'],
    ['gerade', ['gerade'], ['ungerade'], 'Ja'],
    ['nur Bambus+ungerade', ['ungerade'], ['nur Bambus', 'gerade'], 'Ja'],
    ['ungerade', ['ungerade'], ['gerade'], 'Nein'],
    ['nur Bambus+gerade', ['gerade'], ['nur Bambus', 'ungerade'], 'Ja'],
  ]
  for (const [row, gap, bamboo, yes] of rows) {
    for (const name of gap) await cell(row, 'Lücke').getByRole('checkbox', { name, exact: true }).check()
    for (const name of bamboo) await cell(row, 'Bambus').getByRole('checkbox', { name, exact: true }).check()
    await card
      .getByRole('group', { name: `Ist in ${row} ein Ja-Zustand?` })
      .getByRole('radio', { name: yes })
      .check()
    await card.getByRole('button', { name: 'Prüfen' }).click()
  }
  const dialog = page.getByRole('dialog', { name: 'Du bist ein Panda-Meister!' })
  await expect(dialog.or(page.getByRole('dialog', { name: 'Super, geschafft!' }))).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card.getByRole('status')).toContainText('Die Tabelle ist fertig.')
  await expectAccessible(page, 'state table with jumps')
})

test('one next state per symbol: „Lauf-Tabelle“ sits in the control row of the debugger', async ({
  page,
}) => {
  await openLevel(page, 'L105-automat-aus-der-tabelle', narrow(page) ? 'debugger' : 'task')
  const debuggerRegion = page.getByRole('region', { name: 'Simulation und Debugger' })
  const toggle = debuggerRegion.getByRole('button', { name: 'Lauf-Tabelle' })
  await expect(
    debuggerRegion.locator('.debugger-bar').getByRole('button', { name: 'Lauf-Tabelle' }),
  ).toBeVisible()
  // Checked closed: open, the tall dock makes the verdict depend on where the page is scrolled.
  await expectAccessible(page, 'Lauf-Tabelle in the control row')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(debuggerRegion.getByRole('table')).toBeVisible()
})
