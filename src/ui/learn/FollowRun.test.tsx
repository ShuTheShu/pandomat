// „Mitlaufen“ (PD-085): the Lauf-Tabelle as the learner's sheet. One open column at a time, the
// first mistake named with its rule, the end as Ja or Nein, the next word, the arrows as a hint –
// and the same layout as the debugger's table.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Automaton, Level } from '../../core/types'
import { levelLibrary } from '../../state/hooks'
import { createLevelLibrary, findLevel } from '../../state/level-library'
import { createProgressStore, statusOf } from '../../state/progress'
import { createProjectLibrary } from '../../state/projects'
import { createWorkspace } from '../../state/workspace'
import { FollowRunCard } from './FollowRun'
import { WordList } from './WordList'

const builtIn = (id: string) => findLevel(levelLibrary().getState(), id)!.level
const L66 = 'L66-alle-laeufe'
const L67 = 'L67-in-welchen-zustaenden'
const L68 = 'L68-wie-viele-laeufe'

function renderCard(level: Level, answers?: Record<string, string>) {
  const progress = createProgressStore(() => '2026-12-08T12:00:00.000Z')
  const library = createLevelLibrary({ progress, builtIn: [level] })
  const workspace = createWorkspace({ library, progress, projects: createProjectLibrary() })
  const stores = workspace.levelSession(level.id)
  if (answers !== undefined)
    for (const [id, a] of Object.entries(answers)) stores.session.getState().setAnswer(id, a)
  const view = render(
    <>
      <FollowRunCard level={level} session={stores.session} />
      <WordList level={level} session={stores.session} program={stores.program} />
    </>,
  )
  return { ...stores, progress, view }
}

const cell = () => screen.getByRole('group', { name: /^Nach Zeichen/ })
const tick = (...names: string[]) => {
  for (const name of names) fireEvent.click(within(cell()).getByRole('checkbox', { name }))
}
const check = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }))
}
const endWith = (answer: 'Ja' | 'Nein') => {
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Sagt der Automat am Ende Ja?' })).getByRole('radio', {
      name: answer,
    }),
  )
}
const ownRow = () => screen.getByRole('row', { name: /^Zustände/ })

afterEach(() => {
  cleanup()
})

describe('FollowRunCard', () => {
  it('fills the row „Zustände“ column by column and names the first mistake', () => {
    renderCard(builtIn(L67))
    // Same columns as the Lauf-Tabelle in the debugger, and a column for the end.
    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent)
    expect(headers).toEqual(['Lauf', 'Start', '1. Bambus', '2. Bambus', '3. Lücke', 'Am Ende'])
    expect(within(ownRow()).getAllByRole('cell')[0]).toHaveTextContent('A')
    expect(cell()).toHaveAccessibleName('Nach Zeichen 1 (Bambus)')
    expect(screen.getByRole('button', { name: 'Prüfen' })).toBeDisabled()
    tick('A')
    check()
    expect(screen.getByRole('status')).toHaveTextContent('B fehlt: A geht mit Bambus nach B.')
    // The same answer cannot be checked twice; changing it clears the mistake.
    expect(screen.getByRole('button', { name: 'Prüfen' })).toBeDisabled()
    tick('B')
    expect(screen.queryByText(/fehlt/)).toBeNull()
    check()
    expect(screen.getByRole('status')).toHaveTextContent('Stimmt. Weiter mit der nächsten Spalte.')
    expect(within(ownRow()).getAllByRole('cell')[1]).toHaveTextContent('A, B')
    expect(cell()).toHaveAccessibleName('Nach Zeichen 2 (Bambus)')
    tick('A', 'B', 'C')
    check()
    tick('A', 'B', 'C')
    check()
    expect(screen.getByRole('status')).toHaveTextContent('B ist zu viel: Keine Regel mit Lücke führt nach B.')
    tick('B')
    check()
    endWith('Nein')
    check()
    expect(screen.getByRole('status')).toHaveTextContent(
      'C ist ein Ja-Zustand. Ein Lauf endet dort, also Ja.',
    )
    endWith('Ja')
    check()
    expect(screen.getByRole('status')).toHaveTextContent('Fertig mit diesem Wort.')
    expect(within(ownRow()).getAllByRole('cell').at(-1)).toHaveTextContent('Ja')
  })

  it('goes on with the next word and completes the level after the last one', () => {
    const { progress, session } = renderCard(builtIn(L67), {
      'f-w1-1': 'A,B',
      'f-w1-2': 'A,B,C',
      'f-w1-3': 'A,C',
      'f-w1-end': 'accept',
    })
    // Saved answers were not checked in this visit: „Prüfen“ confirms them all at once.
    check()
    fireEvent.click(screen.getByRole('button', { name: 'Weiter mit dem nächsten Wort' }))
    expect(session.getState().selectedTestCaseId).toBe('w2')
    // The word list shows which words are done – never their verdict.
    const list = screen.getByRole('list', { name: 'Beispielwörter' })
    expect(within(list).getAllByText('Fertig')).toHaveLength(1)
    expect(within(list).queryByText(/soll:/i)).toBeNull()
    for (const set of [
      ['A', 'B'],
      ['A', 'C'],
      ['A', 'C'],
    ]) {
      tick(...set)
      check()
    }
    expect(screen.getByRole('status')).toHaveTextContent('C ist zu viel: C hat bei Lücke keine Regel.')
    tick('C')
    check()
    endWith('Nein')
    check()
    expect(screen.getByRole('status')).toHaveTextContent('Du bist bei jedem Wort richtig mitgelaufen.')
    expect(statusOf(progress.getState(), L67, builtIn(L67).revision)).toBe('completed')
  })

  it('shows the runs above the open column to merge, without the ✓ that would answer the end', () => {
    renderCard(builtIn(L66))
    expect(screen.getByText(/Die Zeilen darüber sind die einzelnen Läufe/)).toBeInTheDocument()
    const runRows = () => screen.getAllByRole('row').filter((r) => /^\d/.test(r.textContent))
    // Up to the open column: the first symbol shows the runs in A and in B.
    expect(runRows().map((r) => within(r).getAllByRole('cell')[1]?.textContent)).toEqual(['A', 'A', 'B'])
    expect(runRows().map((r) => within(r).getAllByRole('cell')[2]?.textContent)).toEqual(['', '', ''])
    tick('A', 'B')
    check()
    tick('A', 'B')
    check()
    tick('A', 'B')
    check()
    expect(screen.queryByText(/✓/)).toBeNull()
    endWith('Ja')
    check()
    expect(screen.getAllByText(/✓/).length).toBeGreaterThan(0)
  })

  it('asks „Kein Zustand“ when no state is left, and nothing after it', () => {
    renderCard(builtIn(L68))
    fireEvent.click(screen.getByRole('button', { name: /Bambus, Lücke/ }))
    tick('A', 'B')
    check()
    tick('Kein Zustand')
    check()
    expect(screen.getByRole('group', { name: 'Sagt der Automat am Ende Ja?' })).toBeInTheDocument()
    expect(within(ownRow()).getAllByRole('cell')[2]).toHaveTextContent('–')
  })

  it('offers the arrows as a hint once per column', () => {
    const { session } = renderCard(builtIn(L67))
    expect(screen.getByText('Du kannst die Zustände auch im Graphen antippen.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Zeig mir die Pfeile' }))
    expect(session.getState().followHint).toBe(true)
    expect(screen.queryByRole('button', { name: 'Zeig mir die Pfeile' })).toBeNull()
    expect(screen.getByText('Die Pfeile für dieses Zeichen leuchten im Graphen.')).toBeInTheDocument()
  })

  it('with one next state per symbol a column holds one state', () => {
    const even: Automaton = {
      kind: 'acceptor',
      startStateId: 'g',
      states: [
        { id: 'g', name: 'gerade', selectedSensors: ['blossomKind'], accepting: true },
        { id: 'u', name: 'ungerade', selectedSensors: ['blossomKind'], accepting: false },
      ],
      transitions: [
        { id: 'g0', from: 'g', to: 'g', conditions: { blossomKind: 'none' }, actions: ['move'] },
        { id: 'g1', from: 'g', to: 'u', conditions: { blossomKind: 'pink' }, actions: ['move'] },
        { id: 'u0', from: 'u', to: 'u', conditions: { blossomKind: 'none' }, actions: ['move'] },
        { id: 'u1', from: 'u', to: 'g', conditions: { blossomKind: 'pink' }, actions: ['move'] },
      ],
    }
    const level: Level = {
      ...builtIn(L67),
      id: 'follow-one',
      acceptor: {
        alphabet: ['none', 'pink'],
        stage: 'explicit',
        words: [{ id: 'w1', word: ['pink', 'none'], expected: 'reject' }],
      },
      task: { type: 'followRun', program: even },
    }
    renderCard(level)
    expect(screen.getByRole('row', { name: /^Zustand / })).toBeInTheDocument()
    const radio = (name: string) => within(cell()).getByRole('radio', { name })
    fireEvent.click(radio('gerade'))
    fireEvent.click(radio('ungerade'))
    expect(radio('gerade')).not.toBeChecked()
    check()
    expect(within(screen.getByRole('row', { name: /^Zustand / })).getAllByRole('cell')[1]).toHaveTextContent(
      'ungerade',
    )
  })

  it('asks for an example word when the learner’s own word is shown', () => {
    const { session } = renderCard(builtIn(L67))
    session.getState().tryWord(['pink'])
    cleanup()
    render(<FollowRunCard level={builtIn(L67)} session={session} />)
    expect(screen.getByText('Wähle oben ein Beispielwort zum Mitlaufen.')).toBeInTheDocument()
  })
})
