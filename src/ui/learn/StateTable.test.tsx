// „Zustandstabelle“ (PD-083): rows appear when a checked cell is right, right cells lock, wrong
// cells say what to look at, and the read-only table beside a conversion task.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Level } from '../../core/types'
import { levelLibrary } from '../../state/hooks'
import { createLevelLibrary, findLevel } from '../../state/level-library'
import { createProgressStore, statusOf } from '../../state/progress'
import { createProjectLibrary } from '../../state/projects'
import { createWorkspace } from '../../state/workspace'
import { StateTableCard, StateTableView } from './StateTable'

const builtIn = (id: string) => findLevel(levelLibrary().getState(), id)!.level
const L102 = 'L102-die-zustandstabelle'

function renderCard(level: Level) {
  const progress = createProgressStore(() => '2026-12-07T12:00:00.000Z')
  const library = createLevelLibrary({ progress, builtIn: [level] })
  const workspace = createWorkspace({ library, progress, projects: createProjectLibrary() })
  const { session } = workspace.levelSession(level.id)
  render(<StateTableCard level={level} session={session} />)
  return { session, progress }
}

const row = (name: string) => screen.getByRole('group', { name: `Zeile ${name}` })
const cell = (name: string, symbol: string) =>
  screen.getByRole('group', { name: `Von ${name} mit ${symbol}` })
const tick = (group: HTMLElement, ...names: string[]) => {
  for (const name of names) fireEvent.click(within(group).getByRole('checkbox', { name }))
}
const end = (name: string, answer: 'Ja' | 'Nein') => {
  fireEvent.click(
    within(screen.getByRole('group', { name: `Ist in ${name} ein Ja-Zustand?` })).getByRole('radio', {
      name: answer,
    }),
  )
}
const check = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }))
}

afterEach(() => {
  cleanup()
})

describe('StateTableCard', () => {
  it('starts with the start set; a right cell adds its set as a row and locks', () => {
    renderCard(builtIn(L102))
    expect(screen.getAllByRole('group', { name: /^Zeile / })).toHaveLength(1)
    expect(row('A')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Prüfen' })).toBeDisabled()
    tick(cell('A', 'Lücke'), 'A')
    tick(cell('A', 'Bambus'), 'A', 'B')
    check()
    expect(screen.getByRole('status')).toHaveTextContent('Neue Zeile: A+B')
    expect(row('A+B')).toBeInTheDocument()
    expect(within(cell('A', 'Bambus')).getByRole('checkbox', { name: 'B' })).toBeDisabled()
    expect(within(cell('A', 'Bambus')).getByText('Stimmt')).toBeInTheDocument()
  })

  it('a wrong cell says what to look at and stays open; changing it clears the mark', () => {
    renderCard(builtIn(L102))
    tick(cell('A', 'Bambus'), 'B')
    end('A', 'Ja')
    check()
    // The first mistake, named with the rule that explains it (PD-085).
    expect(within(cell('A', 'Bambus')).getByText('A fehlt: A bleibt mit Bambus in A.')).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'Ist in A ein Ja-Zustand?' })).getByText(
        'Hier ist kein Ja-Zustand dabei. Also Nein.',
      ),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('group', { name: /^Zeile / })).toHaveLength(1)
    tick(cell('A', 'Bambus'), 'A')
    expect(within(cell('A', 'Bambus')).queryByText(/fehlt/)).toBeNull()
    expect(within(cell('A', 'Bambus')).getByRole('checkbox', { name: 'A' })).toBeEnabled()
  })

  it('„Kein Zustand“ is its own answer, and the whole table completes the level', () => {
    const { progress } = renderCard(builtIn(L102))
    // A, A+B, A+C, A+B+C: where the runs are after Lücke and Bambus, and whether C is in the set.
    const rows: [string, string[], string[], 'Ja' | 'Nein'][] = [
      ['A', ['A'], ['A', 'B'], 'Nein'],
      ['A+B', ['A', 'C'], ['A', 'B', 'C'], 'Nein'],
      ['A+C', ['A'], ['A', 'B'], 'Ja'],
      ['A+B+C', ['A', 'C'], ['A', 'B', 'C'], 'Ja'],
    ]
    for (const [name, gap, bamboo, yes] of rows) {
      tick(cell(name, 'Lücke'), ...gap)
      tick(cell(name, 'Bambus'), ...bamboo)
      end(name, yes)
      check()
    }
    expect(screen.getByRole('status')).toHaveTextContent('Die Tabelle ist fertig.')
    expect(statusOf(progress.getState(), L102, builtIn(L102).revision)).toBe('completed')
    const none = within(cell('A', 'Lücke')).getByRole('checkbox', { name: 'Kein Zustand' })
    expect(none).toBeDisabled()
    expect(none).not.toBeChecked()
  })

  it('keeps the checked answers when the level is opened again', () => {
    const level = builtIn(L102)
    const { session } = renderCard(level)
    act(() => {
      session.getState().setAnswer('r0-pink', 'A,B')
      session.getState().checkTable()
    })
    expect(row('A+B')).toBeInTheDocument()
    expect(within(cell('A', 'Lücke')).getByRole('checkbox', { name: 'Kein Zustand' })).toBeEnabled()
    fireEvent.click(within(cell('A', 'Lücke')).getByRole('checkbox', { name: 'Kein Zustand' }))
    expect(session.getState().answers['r0-none']).toBe('-')
    fireEvent.click(within(cell('A', 'Lücke')).getByRole('checkbox', { name: 'Kein Zustand' }))
    expect(session.getState().answers['r0-none']).toBe('')
  })

  it('renders nothing for other tasks', () => {
    const { container } = render(
      <StateTableCard
        level={builtIn('L69-das-vorletzte-zeichen')}
        session={renderCard(builtIn(L102)).session}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe('StateTableView', () => {
  it('shows every set with its next sets and whether it says Ja', () => {
    const level = builtIn(L102)
    if (level.task?.type !== 'stateTable') throw new Error('L102 is a state table')
    render(<StateTableView program={level.task.program} alphabet={['none', 'pink']} />)
    const table = screen.getByRole('table', { name: 'Zustandstabelle' })
    const lines = within(table)
      .getAllByRole('row')
      .map((r) => [...r.querySelectorAll('th, td')].map((c) => c.textContent))
    expect(lines).toEqual([
      ['Zustandsmenge', 'Mit Lücke', 'Mit Bambus', 'Ja-Zustand dabei?'],
      ['A', 'A', 'A+B', 'Nein'],
      ['A+B', 'A+C', 'A+B+C', 'Nein'],
      ['A+C', 'A', 'A+B', 'Ja'],
      ['A+B+C', 'A+C', 'A+B+C', 'Ja'],
    ])
  })
})
