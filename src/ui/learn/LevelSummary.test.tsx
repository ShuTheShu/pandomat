// Overview of all test worlds below the world (PD-051, ADR-035): how many pass, the celebration
// with the way on, open requirements, and the reference solution of own levels.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import references from '../../../fixtures/levels/seed-reference-automata.json'
import { stateTable, tableAnswers } from '../../core/state-table'
import type { Automaton, Level, TestCase, World } from '../../core/types'
import { createDocumentHistory } from '../../state/document-history'
import { findLevel, solvability } from '../../state/level-library'
import { levelLibrary, levelSession, progress, projectLibrary, workspace } from '../../state/hooks'
import type { LevelSession } from '../../state/level-session'
import { LevelSummary } from './LevelSummary'

const world = (rockX: number): World => ({
  width: 6,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [{ x: rockX, y: 1 }],
  bonsais: [],
  blossoms: [],
})
const garden = (id: string, rockX: number, goalX: number): TestCase => ({
  id,
  name: id === 'main' ? 'Hauptgarten' : 'Zweiter Garten',
  role: id === 'main' ? 'main' : 'additional',
  required: true,
  visibility: 'visible',
  world: world(rockX),
  successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: goalX, y: 1 }] },
  maxSteps: 20,
})

const walker: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Laufen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}

let counter = 0
function customLevel(fields: Partial<Level>): Level {
  counter += 1
  return {
    format: 'pandomat-level',
    schemaVersion: 1,
    id: `summary-test-${String(counter)}`,
    revision: 1,
    metadata: { title: 'Übersicht', description: 'Lauf bis vor den Felsen.', difficulty: 1 },
    testCases: [garden('main', 4, 3), garden('second', 3, 2)],
    ...fields,
  }
}

function setProgram(s: LevelSession, automaton: Automaton) {
  act(() => {
    s.program.setState({ history: createDocumentHistory({ automaton, layout: {} }) })
  })
}

function renderSummary(level: Level, builtIn: boolean) {
  if (!builtIn) levelLibrary().getState().putCustom(level)
  const s = levelSession(level.id)
  const onRetry = vi.fn()
  render(
    <LevelSummary
      level={level}
      builtIn={builtIn}
      session={s.session}
      program={s.program}
      simulation={s.simulation}
      onRetry={onRetry}
    />,
  )
  return s
}

const summary = () => screen.getByRole('region', { name: /Alle|Deine Antworten/ })

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  workspace().dropAllLevelSessions()
  for (const project of Object.values(projectLibrary().getState().projects))
    projectLibrary().getState().remove(project.id)
  for (const level of levelLibrary().getState().custom) levelLibrary().getState().deleteCustom(level.id)
  progress().getState().reset()
  localStorage.clear()
})

describe('counting the required worlds (PD-051)', () => {
  it('counts passed required worlds and celebrates completion with the way back to the list', () => {
    const level = customLevel({})
    const s = renderSummary(level, false)
    expect(screen.getByRole('heading', { name: 'Alle Testgärten' })).toBeInTheDocument()
    expect(summary()).toHaveTextContent('0 von 2 Pflichtgärten bestanden.')
    expect(summary()).toHaveTextContent('Lösbarkeit nicht bestätigt')
    setProgram(s, walker)
    act(() => {
      s.session.getState().testAll()
    })
    expect(summary()).toHaveTextContent('2 von 2 Pflichtgärten bestanden.')
    const celebration = screen.getByRole('status')
    expect(celebration).toHaveTextContent('Level geschafft!')
    expect(celebration).toHaveTextContent('Dein Programm besteht alle Pflichtgärten.')
    expect(within(celebration).getByRole('link', { name: 'Zur Levelübersicht' })).toHaveAttribute(
      'href',
      '#/learn',
    )
  })

  it('an own level can take the passing program as its reference solution, which confirms it', () => {
    const level = customLevel({})
    const s = renderSummary(level, false)
    setProgram(s, walker)
    act(() => {
      s.session.getState().testAll()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Als Referenzlösung übernehmen' }))
    expect(levelLibrary().getState().references[level.id]).toEqual(walker)
    expect(solvability(levelLibrary().getState(), level.id)).toBe('confirmed')
    expect(summary()).toHaveTextContent('Lösbarkeit bestätigt (Referenzlösung besteht alle Pflichtgärten)')
  })

  it('a direct-control level turns the steered actions into the reference program', () => {
    const level = customLevel({ mode: 'direct', testCases: [garden('main', 4, 1)] })
    const s = renderSummary(level, false)
    act(() => {
      s.simulation.getState().directAction('move')
      s.session.getState().finishDirect()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Als Referenzlösung übernehmen' }))
    const reference = levelLibrary().getState().references[level.id]
    expect(reference?.transitions.flatMap((tr) => tr.actions)).toEqual(['move'])
  })

  it('a completed level whose current program is untested says it was solved earlier', () => {
    const level = customLevel({})
    const s = renderSummary(level, false)
    setProgram(s, walker)
    act(() => {
      s.session.getState().testAll()
    })
    // A changed program has no results yet; the level stays completed.
    act(() => {
      s.program.getState().setAction('t2', 'turnLeft')
    })
    expect(screen.queryByText('Level geschafft!')).toBeNull()
    expect(summary()).toHaveTextContent(
      'Dieses Level hast du schon einmal geschafft. Dein aktuelles Programm wurde noch nicht vollständig getestet.',
    )
  })

  it('names an open requirement once every world passes (too many states, PD-034)', () => {
    const level = customLevel({ maxStates: 1 })
    const s = renderSummary(level, false)
    setProgram(s, {
      ...walker,
      states: [...walker.states, { id: 's2', name: 'Extra', selectedSensors: [] }],
      transitions: [...walker.transitions, { id: 't3', from: 's2', to: 'STOP', conditions: {}, actions: [] }],
    })
    act(() => {
      s.session.getState().testAll()
    })
    expect(summary()).toHaveTextContent('2 von 2 Pflichtgärten bestanden.')
    const open = screen.getByRole('status')
    expect(open).toHaveTextContent('Alle Gärten bestanden. Noch offen:')
    expect(screen.queryByText('Level geschafft!')).toBeNull()
  })
})

describe('built-in levels lead along the path (ADR-035)', () => {
  const reference = (id: string): Automaton => {
    const found = (references.solutions as { levelId: string; automaton?: Automaton }[]).find(
      (r) => r.levelId === id,
    )
    if (found?.automaton === undefined) throw new Error(`no reference for ${id}`)
    return found.automaton
  }

  it('after a pass offers the next main level and the bonus level branching off, no reference solution', () => {
    const level = findLevel(levelLibrary().getState(), 'L03-zwei-blueten')!.level
    const s = renderSummary(level, true)
    expect(summary()).not.toHaveTextContent('Lösbarkeit')
    setProgram(s, reference(level.id))
    act(() => {
      s.session.getState().testAll()
    })
    const celebration = screen.getByRole('status')
    expect(celebration).toHaveTextContent('Level geschafft!')
    expect(
      within(celebration).getByRole('link', { name: 'Weiter mit „Bis zum Bambus schieben“' }),
    ).toHaveAttribute('href', '#/learn/L19-bis-zur-bluete-schieben/task')
    expect(
      within(celebration).getByRole('link', { name: 'Knobel-Level: „Lücken füllen“' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Als Referenzlösung übernehmen' })).toBeNull()
  })
})

describe('other kinds of levels (PD-012, PD-034)', () => {
  it('an acceptor level counts words', () => {
    const level = customLevel({
      mode: 'acceptor',
      testCases: [],
      acceptor: {
        alphabet: ['none', 'pink'],
        stage: 'classic',
        words: [
          { id: 'w1', word: ['pink'], expected: 'accept' },
          { id: 'w2', word: [], expected: 'reject' },
        ],
      },
    })
    const s = renderSummary(level, false)
    expect(screen.getByRole('heading', { name: 'Alle Beispielwörter' })).toBeInTheDocument()
    act(() => {
      s.session.getState().testAll()
    })
    // The empty program says no to every word: one of the two verdicts is right.
    expect(summary()).toHaveTextContent('1 von 2 Wörtern richtig beurteilt.')
  })

  it('a „Was passiert?“ level counts right answers', () => {
    const level = customLevel({
      task: {
        type: 'predict',
        program: walker,
        questions: [
          { id: 'q1', kind: 'outcome', testCaseId: 'main' },
          { id: 'q2', kind: 'outcome', testCaseId: 'second' },
        ],
      },
    })
    const s = renderSummary(level, false)
    expect(screen.getByRole('heading', { name: 'Deine Antworten' })).toBeInTheDocument()
    expect(summary()).toHaveTextContent('0 von 2 Fragen richtig')
    act(() => {
      s.session.getState().setAnswer('q1', 'halts')
      s.session.getState().setAnswer('q2', 'error')
      s.session.getState().checkAnswers()
    })
    expect(summary()).toHaveTextContent('1 von 2 Fragen richtig')
    act(() => {
      s.session.getState().setAnswer('q2', 'halts')
      s.session.getState().checkAnswers()
    })
    expect(screen.getByRole('status')).toHaveTextContent('Level geschafft!')
    // Given programs are not reference solutions.
    expect(screen.queryByRole('button', { name: 'Als Referenzlösung übernehmen' })).toBeNull()
  })
  it('a „Zustandstabelle“ counts as done once the whole table is right (PD-083)', () => {
    const level = findLevel(levelLibrary().getState(), 'L102-die-zustandstabelle')!.level
    if (level.task?.type !== 'stateTable') throw new Error('L102 is a state table')
    const table = stateTable(level.task.program, ['none', 'pink'])!
    const s = renderSummary(level, true)
    expect(summary()).toHaveTextContent('Die Tabelle ist noch nicht fertig.')
    expect(screen.queryByText(/von 0 Wörtern/)).toBeNull()
    act(() => {
      for (const [id, answer] of tableAnswers(table)) s.session.getState().setAnswer(id, answer)
      s.session.getState().checkTable()
    })
    expect(summary()).toHaveTextContent('Die Tabelle ist fertig.')
    expect(screen.getByRole('status')).toHaveTextContent('Level geschafft!')
  })

  it('„Mitlaufen“ counts as done once every word is followed to its end (PD-085)', () => {
    const level = findLevel(levelLibrary().getState(), 'L67-in-welchen-zustaenden')!.level
    const s = renderSummary(level, true)
    expect(summary()).toHaveTextContent('Noch nicht bei jedem Wort mitgelaufen.')
    act(() => {
      const answers: [string, string][] = [
        ['f-w1-1', 'A,B'],
        ['f-w1-2', 'A,B,C'],
        ['f-w1-3', 'A,C'],
        ['f-w1-end', 'accept'],
        ['f-w2-1', 'A,B'],
        ['f-w2-2', 'A,C'],
        ['f-w2-3', 'A'],
        ['f-w2-end', 'reject'],
      ]
      for (const [id, answer] of answers) s.session.getState().setAnswer(id, answer)
      for (const word of ['w1', 'w2']) {
        s.session.getState().selectTestCase(word)
        s.session.getState().checkFollow()
      }
    })
    expect(summary()).toHaveTextContent('Bei jedem Wort richtig mitgelaufen.')
    expect(screen.getByRole('status')).toHaveTextContent('Level geschafft!')
  })
})
