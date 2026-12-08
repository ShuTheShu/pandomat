// What kind of task a level is (PD-034, ADR-096, ADR-097): the banner below the task text, what
// may change, the state limit, and for „Baue weiter“ where the program came from.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import references from '../../../fixtures/levels/seed-reference-automata.json'
import type { Automaton, Level, TestCase } from '../../core/types'
import { createDocumentHistory } from '../../state/document-history'
import { levelLibrary, levelSession, progress, projectLibrary, workspace } from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { currentAutomaton } from '../../state/program-editor'
import { StartBanner, taskTypeIcon, taskTypeLabel } from './StartBanner'

const main: TestCase = {
  id: 'main',
  name: 'Hauptgarten',
  role: 'main',
  required: true,
  visibility: 'visible',
  world: {
    width: 4,
    height: 3,
    topology: 'torus',
    panda: { x: 0, y: 1, direction: 'east' },
    rocks: [],
    bonsais: [],
    blossoms: [],
  },
  successCriteria: { all: [{ type: 'haltedNormally' }] },
  maxSteps: 10,
}
const program: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Los', selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: ['move'] }],
}

const acceptor: Automaton = {
  kind: 'acceptor',
  startStateId: 'a',
  states: [{ id: 'a', name: 'A', selectedSensors: ['blossomKind'], accepting: true }],
  transitions: [{ id: 'x', from: 'a', to: 'a', conditions: { blossomKind: 'any' }, actions: ['move'] }],
}

let counter = 0
function customLevel(fields: Partial<Level>): Level {
  counter += 1
  return {
    format: 'pandomat-level',
    schemaVersion: 1,
    id: `banner-test-${String(counter)}`,
    revision: 1,
    metadata: { title: 'Banner', description: 'Eine Aufgabe.', difficulty: 1 },
    testCases: [main],
    ...fields,
  }
}

function renderBanner(level: Level, onRestart: () => void = () => undefined) {
  if (findLevel(levelLibrary().getState(), level.id) === undefined) levelLibrary().getState().putCustom(level)
  const s = levelSession(level.id)
  const result = render(<StartBanner level={level} session={s.session} onRestart={onRestart} />)
  return { ...result, s }
}

const reference = (id: string): Automaton => {
  const found = (references.solutions as { levelId: string; automaton?: Automaton }[]).find(
    (r) => r.levelId === id,
  )
  if (found?.automaton === undefined) throw new Error(`no reference for ${id}`)
  return found.automaton
}

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  workspace().dropAllLevelSessions()
  for (const project of Object.values(projectLibrary().getState().projects))
    projectLibrary().getState().remove(project.id)
  for (const level of levelLibrary().getState().custom) levelLibrary().getState().deleteCustom(level.id)
  progress().getState().reset()
})

describe('StartBanner (PD-034)', () => {
  it('shows nothing for a plain „Programm bauen“ level', () => {
    const { container } = renderBanner(customLevel({}))
    expect(container).toBeEmptyDOMElement()
  })

  it.each([
    [
      'predict',
      { task: { type: 'predict', program, questions: [{ id: 'q', kind: 'outcome', testCaseId: 'main' }] } },
      'Was passiert?',
      'Lies das Programm. Sag vorher, was der Panda tut. Dann prüfst du es.',
    ],
    [
      'complete',
      { start: { purpose: 'complete', automaton: program } },
      'Ergänze das Programm',
      'Ein Teil des Programms fehlt noch. Ergänze ihn!',
    ],
    [
      'distinguish',
      {
        mode: 'acceptor',
        testCases: [],
        acceptor: { alphabet: ['none', 'pink'], stage: 'classic', words: [] },
        task: { type: 'distinguish', programs: [acceptor, acceptor], names: ['Mia', 'Ben'] },
      },
      'Gleich oder verschieden?',
      'Hier sind zwei Automaten. Sagen sie immer dasselbe? Oder findest du ein Wort, bei dem sie verschieden antworten?',
    ],
  ] as const)('a %s level names its task', (_kind, fields, label, line) => {
    renderBanner(customLevel(fields))
    expect(screen.getByText(label)).toBeInTheDocument()
    expect(screen.getByText(line)).toBeInTheDocument()
  })

  it('names the state limit and a missing split button (ADR-101)', () => {
    const { unmount } = renderBanner(customLevel({ maxStates: 1, offerSplit: false }))
    expect(screen.getByText('Programm bauen')).toBeInTheDocument()
    expect(screen.getByText('Schaffe es mit einem einzigen Zustand.')).toBeInTheDocument()
    expect(
      screen.getByText('Teile die Aktionen von Hand auf. Der Knopf dafür fehlt hier mit Absicht.'),
    ).toBeInTheDocument()
    unmount()
    renderBanner(customLevel({ maxStates: 3 }))
    expect(screen.getByText('Schaffe es mit höchstens 3 Zuständen.')).toBeInTheDocument()
  })

  it('lists every kind of change that is allowed', () => {
    renderBanner(
      customLevel({
        start: { purpose: 'fix', automaton: program },
        locks: { editable: ['conditions', 'targets', 'accepting'] },
      }),
    )
    expect(screen.getByText('Ändern darfst du: Bedingungen, Folgezustände, Ja-Zustände.')).toBeInTheDocument()
  })
})

describe('„Baue weiter“ (ADR-097)', () => {
  const MIRROR = 'L09-spiegelbild'
  const builtIn = (id: string) => findLevel(levelLibrary().getState(), id)!.level

  it('takes over the program that passes the level before and links to that level', () => {
    // The learner solved „Durch die Lücke“; its program is saved with the level.
    const previous = levelSession('L07-durch-die-luecke')
    act(() => {
      previous.program.setState({
        history: createDocumentHistory({ automaton: reference('L07-durch-die-luecke'), layout: {} }),
      })
    })
    workspace().dropAllLevelSessions()
    renderBanner(builtIn(MIRROR))
    expect(screen.getByText('Baue weiter')).toBeInTheDocument()
    expect(screen.getByText('Übernommen aus „Durch die Lücke“. Baue darauf weiter.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zum Level „Durch die Lücke“' })).toHaveAttribute(
      'href',
      '#/learn/L07-durch-die-luecke/task',
    )
  })

  it('asks before starting over with the example program, and can be cancelled', async () => {
    const level = builtIn(MIRROR)
    const onRestart = vi.fn()
    const { s } = renderBanner(level, onRestart)
    expect(
      screen.getByText(
        'Dein Programm aus „Durch die Lücke“ fehlt noch. Du startest mit einem Beispielprogramm.',
      ),
    ).toBeInTheDocument()
    act(() => {
      s.program.getState().renameState(currentAutomaton(s.program.getState()).startStateId, 'Geändert')
    })
    fireEvent.click(screen.getByRole('button', { name: 'Mit dem Beispielprogramm neu beginnen' }))
    const confirm = screen.getByRole('alertdialog', { name: 'Mit dem Beispielprogramm neu beginnen' })
    expect(confirm).toHaveTextContent('Dein Programm in diesem Level geht dabei verloren.')
    fireEvent.click(within(confirm).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Mit dem Beispielprogramm neu beginnen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ja, neu beginnen' }))
    await waitFor(() => {
      expect(onRestart).toHaveBeenCalledTimes(1)
    })
    // The new session starts with the example program of the level.
    expect(currentAutomaton(levelSession(MIRROR).program.getState())).toEqual(level.start?.automaton)
  })
})

describe('task labels and icons (path map, book, level page; concept §5.4)', () => {
  it('names and marks every kind of task', () => {
    const cases: [Partial<Level>, string, string | undefined][] = [
      [{}, 'Programm bauen', undefined],
      [{ start: { purpose: 'fix', automaton: program } }, 'Finde den Fehler', 'wrench'],
      [{ start: { purpose: 'complete', automaton: program } }, 'Ergänze das Programm', 'pencil'],
      [{ start: { purpose: 'continue', automaton: program } }, 'Baue weiter', 'arrowRight'],
      [{ task: { type: 'predict', program, questions: [] } }, 'Was passiert?', 'magnifier'],
      // Without a given program the learner judges words by hand (L61).
      [{ task: { type: 'predict', questions: [] } }, 'Gehört das Wort dazu?', 'magnifier'],
      [
        { task: { type: 'distinguish', programs: [program, program], names: ['A', 'B'] } },
        'Gleich oder verschieden?',
        'scales',
      ],
      [{ task: { type: 'findRun', program } }, 'Lauf finden', undefined],
      [{ task: { type: 'findRun', program, all: true } }, 'Finde alle Läufe', undefined],
    ]
    for (const [fields, label, icon] of cases) {
      const level = customLevel(fields)
      expect(taskTypeLabel(level)).toBe(label)
      expect(taskTypeIcon(level)).toBe(icon)
    }
  })
})
