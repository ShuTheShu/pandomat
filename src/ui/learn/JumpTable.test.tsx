// „Sprungtabelle“ (PD-098): one row per state from the start, cells marked by „Prüfen“, the first
// mistake of a wrong cell named, and the read-only table beside the task that removes the jumps.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Automaton, Level } from '../../core/types'
import { levelLibrary } from '../../state/hooks'
import { createLevelLibrary, findLevel } from '../../state/level-library'
import { createProgressStore, statusOf } from '../../state/progress'
import { createProjectLibrary } from '../../state/projects'
import { createWorkspace } from '../../state/workspace'
import { JumpTableCard, JumpTableView } from './JumpTable'

const builtIn = (id: string) => findLevel(levelLibrary().getState(), id)!.level

/** „Erst Lücken, dann Bambus“: A reads gaps and jumps to B, B reads bamboo; both say Ja. */
const program: Automaton = {
  kind: 'acceptor',
  startStateId: 'a',
  states: [
    { id: 'a', name: 'A', selectedSensors: ['blossomKind'], accepting: true },
    { id: 'b', name: 'B', selectedSensors: ['blossomKind'], accepting: true },
  ],
  transitions: [
    { id: 'a0', from: 'a', to: 'a', conditions: { blossomKind: 'none' }, actions: ['move'] },
    { id: 'ab', from: 'a', to: 'b', conditions: { blossomKind: 'any' }, actions: [] },
    { id: 'b1', from: 'b', to: 'b', conditions: { blossomKind: 'pink' }, actions: ['move'] },
  ],
}
/** A jump table level, built from „Zustandstabelle mit Sprüngen“. */
const jumpLevel = (): Level => ({
  ...builtIn('L112-spruenge-in-der-tabelle'),
  id: 'jump-table',
  task: { type: 'stateTable', program, table: 'jumps' },
})

function renderCard(level: Level) {
  const progress = createProgressStore(() => '2026-12-09T12:00:00.000Z')
  const library = createLevelLibrary({ progress, builtIn: [level] })
  const workspace = createWorkspace({ library, progress, projects: createProjectLibrary() })
  const { session } = workspace.levelSession(level.id)
  render(<JumpTableCard level={level} session={session} />)
  return { progress }
}

const group = (name: string) => screen.getByRole('group', { name })
const tick = (cell: HTMLElement, ...names: string[]) => {
  for (const name of names) fireEvent.click(within(cell).getByRole('checkbox', { name }))
}
const end = (row: string, answer: 'Ja' | 'Nein') => {
  fireEvent.click(
    within(group(`Endet das Wort in ${row}: Ja oder Nein?`)).getByRole('radio', { name: answer }),
  )
}
const check = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }))
}

const withoutTask = (level: Level): Level => {
  const rest: { -readonly [K in keyof Level]: Level[K] } = { ...level }
  delete rest.task
  return rest
}

afterEach(() => {
  cleanup()
})

describe('JumpTableCard', () => {
  it('shows one row per state from the start, with the reach column first', () => {
    renderCard(jumpLevel())
    expect(screen.getByRole('heading', { name: 'Sprungtabelle' })).toBeInTheDocument()
    expect(screen.getAllByRole('group', { name: /^Zeile [AB]$/ })).toHaveLength(2)
    const legends = within(group('Zeile A'))
      .getAllByRole('group')
      .map((g) => g.getAttribute('aria-label') ?? g.querySelector('legend')?.textContent)
    expect(legends).toEqual([
      'Von A ohne Lesen erreichbar',
      'Zeile A mit Bambus',
      'Zeile A mit Lücke',
      'Endet das Wort in A: Ja oder Nein?',
    ])
    // Reach has no „Kein Zustand“: the state itself is always there.
    expect(
      within(group('Von A ohne Lesen erreichbar')).queryByRole('checkbox', { name: 'Kein Zustand' }),
    ).toBeNull()
    expect(
      within(group('Zeile B mit Lücke')).getByRole('checkbox', { name: 'Kein Zustand' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Prüfen' })).toBeDisabled()
  })

  it('names the first mistake of a wrong cell and locks the right ones', () => {
    renderCard(jumpLevel())
    tick(group('Von A ohne Lesen erreichbar'), 'A')
    tick(group('Zeile A mit Lücke'), 'A', 'B')
    tick(group('Von B ohne Lesen erreichbar'), 'A', 'B')
    tick(group('Zeile B mit Bambus'), 'B')
    check()
    expect(group('Von A ohne Lesen erreichbar')).toHaveTextContent(
      'B fehlt: Von A geht es ohne Lesen weiter nach B.',
    )
    expect(group('Zeile A mit Lücke')).toHaveTextContent(
      'B ist zu viel: Dorthin springt der Lauf erst nach dem Lesen. Hier zählen nur die Regeln.',
    )
    expect(group('Von B ohne Lesen erreichbar')).toHaveTextContent(
      'A ist zu viel: Von B kommt kein Lauf ohne Lesen nach A.',
    )
    const right = group('Zeile B mit Bambus')
    expect(right).toHaveTextContent('Stimmt')
    expect(within(right).getByRole('checkbox', { name: 'B' })).toBeDisabled()
    // A changed answer is no longer marked.
    tick(group('Zeile A mit Lücke'), 'B')
    expect(group('Zeile A mit Lücke')).not.toHaveTextContent('zu viel')
  })

  it('a missing own state and a missing rule target are named with their reason', () => {
    renderCard(jumpLevel())
    tick(group('Von A ohne Lesen erreichbar'), 'B')
    tick(group('Zeile A mit Bambus'), 'Kein Zustand')
    end('B', 'Nein')
    check()
    expect(group('Von A ohne Lesen erreichbar')).toHaveTextContent(
      'A fehlt: Ohne zu lesen bleibt ein Lauf in A. Das zählt mit.',
    )
    expect(group('Zeile A mit Bambus')).toHaveTextContent('B fehlt: B bleibt mit Bambus in B.')
    expect(group('Endet das Wort in B: Ja oder Nein?')).toHaveTextContent(
      'B ist ein Ja-Zustand. Ein Lauf endet dort, also Ja.',
    )
  })

  it('is complete, and the level done, once every cell is right', () => {
    const level = jumpLevel()
    const { progress } = renderCard(level)
    tick(group('Von A ohne Lesen erreichbar'), 'A', 'B')
    tick(group('Zeile A mit Bambus'), 'B')
    tick(group('Zeile A mit Lücke'), 'A')
    end('A', 'Ja')
    tick(group('Von B ohne Lesen erreichbar'), 'B')
    tick(group('Zeile B mit Bambus'), 'B')
    tick(group('Zeile B mit Lücke'), 'Kein Zustand')
    end('B', 'Ja')
    check()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Die Sprungtabelle ist fertig. Jede Zeile ist ein Zustand ohne Sprung.',
    )
    expect(statusOf(progress.getState(), level.id, level.revision)).toBe('completed')
  })

  it('shows nothing for a level without a table task', () => {
    const level = jumpLevel()
    const progress = createProgressStore(() => '2026-12-09T12:00:00.000Z')
    const library = createLevelLibrary({ progress, builtIn: [level] })
    const workspace = createWorkspace({ library, progress, projects: createProjectLibrary() })
    const { session } = workspace.levelSession(level.id)
    const { container } = render(<JumpTableCard level={withoutTask(level)} session={session} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('JumpTableView', () => {
  it('shows the filled table: reach, the targets per symbol and Ja', () => {
    render(<JumpTableView program={program} alphabet={['none', 'pink']} />)
    const table = screen.getByRole('table', { name: 'Sprungtabelle' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Zustand', 'Ohne Lesen erreichbar', 'Mit Bambus', 'Mit Lücke', 'Am Ende'])
    expect(
      within(table)
        .getAllByRole('row')
        .map((r) => r.textContent),
    ).toEqual(['ZustandOhne Lesen erreichbarMit BambusMit LückeAm Ende', 'AA, BBAJa', 'BBBKein ZustandJa'])
  })
})
