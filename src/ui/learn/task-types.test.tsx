import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Automaton, Level, TestCase, World } from '../../core/types'
import { createLevelLibrary } from '../../state/level-library'
import { createProgressStore } from '../../state/progress'
import { createProjectLibrary } from '../../state/projects'
import { createWorkspace } from '../../state/workspace'
import { DistinguishPane } from './DistinguishPane'
import { QuestionCard } from './QuestionCard'
import { StartBanner } from './StartBanner'

const world: World = {
  width: 5,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [{ x: 4, y: 1 }],
  bonsais: [],
  blossoms: [],
}
const tc = (id: string, name: string): TestCase => ({
  id,
  name,
  role: id === 'main' ? 'main' : 'additional',
  required: true,
  visibility: 'visible',
  world,
  successCriteria: { all: [{ type: 'haltedNormally' }] },
  maxSteps: 50,
})
const walker: Automaton = {
  startStateId: 'S0',
  states: [{ id: 'S0', name: 'Laufen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 'S0', to: 'S0', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 'S0', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}
const level = (id: string, fields: Partial<Level>): Level => ({
  format: 'panda-garden-level',
  schemaVersion: 1,
  id,
  revision: 1,
  metadata: { title: id, description: '', difficulty: 1 },
  testCases: [tc('main', 'Hauptwelt')],
  ...fields,
})

function sessionFor(levels: Level[], id: string) {
  const progress = createProgressStore(() => '2026-11-26T12:00:00.000Z')
  const library = createLevelLibrary({ progress, builtIn: levels })
  const workspace = createWorkspace({ library, progress, projects: createProjectLibrary() })
  return workspace.levelSession(id)
}

describe('QuestionCard', () => {
  const predict = level('predict', {
    task: {
      type: 'predict',
      program: walker,
      questions: [
        { id: 'q1', kind: 'endCell', testCaseId: 'main' },
        { id: 'q2', kind: 'outcome', testCaseId: 'main' },
      ],
    },
  })

  it('enables „Prüfen“ only with an answer and says whether it was right', () => {
    const { session, program } = sessionFor([predict], 'predict')
    render(<QuestionCard level={predict} session={session} program={program} onDebug={() => undefined} />)
    expect(screen.getByRole('heading', { name: 'Frage 1 von 2' })).toBeInTheDocument()
    const check = screen.getByRole('button', { name: 'Prüfen' })
    expect(check).toBeDisabled()
    fireEvent.change(screen.getByRole('combobox', { name: 'Spalte' }), { target: { value: '2' } })
    expect(check).toBeDisabled()
    fireEvent.change(screen.getByRole('combobox', { name: 'Zeile' }), { target: { value: '1' } })
    expect(check).toBeEnabled()
    fireEvent.click(check)
    expect(screen.getByRole('status')).toHaveTextContent('Nicht ganz. Richtig ist: Feld (3 | 1).')
    fireEvent.change(screen.getByRole('combobox', { name: 'Spalte' }), { target: { value: '3' } })
    fireEvent.click(check)
    expect(screen.getByRole('status')).toHaveTextContent('Richtig!')
  })

  it('offers radio buttons for the outcome', () => {
    const { session, program } = sessionFor([predict], 'predict')
    session.getState().selectQuestion('q2')
    render(<QuestionCard level={predict} session={session} program={program} onDebug={() => undefined} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Er hält an.' }))
    fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }))
    expect(screen.getByRole('status')).toHaveTextContent('Richtig!')
  })
})

describe('DistinguishPane', () => {
  const rule = (id: string, symbol: 'none' | 'pink' | 'any') => ({
    id,
    from: 'a',
    to: 'a',
    conditions: { blossomKind: symbol },
    actions: ['move' as const],
  })
  const state = { id: 'a', name: 'A', selectedSensors: ['blossomKind' as const], accepting: true }
  const all: Automaton = {
    kind: 'acceptor',
    startStateId: 'a',
    states: [state],
    transitions: [rule('x', 'any')],
  }
  const empty: Automaton = {
    kind: 'acceptor',
    startStateId: 'a',
    states: [state],
    transitions: [rule('x', 'none')],
  }
  const distinguish = level('distinguish', {
    mode: 'acceptor',
    testCases: [],
    acceptor: { alphabet: ['none', 'pink'], stage: 'classic', words: [] },
    task: { type: 'distinguish', programs: [all, empty], names: ['Mia', 'Ben'] },
  })

  it('shows both verdicts as text and checks the answers', () => {
    const { session } = sessionFor([distinguish], 'distinguish')
    render(<DistinguishPane level={distinguish} session={session} />)
    expect(screen.getByText('Mia sagt: Ja')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sie sagen immer dasselbe' }))
    expect(screen.getByRole('status')).toHaveTextContent('Es gibt ein Wort mit 1 Zeichen')
    fireEvent.click(screen.getByRole('button', { name: /Blüte/ }))
    expect(screen.getByText('Ben sagt: Nein')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Bei diesem Wort sagen sie Verschiedenes' }))
    expect(screen.getByRole('status')).toHaveTextContent('Richtig!')
  })
})

describe('StartBanner', () => {
  it('names the task and what may change', () => {
    const fix = level('fix', {
      start: { purpose: 'fix', automaton: walker },
      locks: { editable: ['actions'] },
    })
    const { session } = sessionFor([fix], 'fix')
    render(<StartBanner level={fix} session={session} onRestart={() => undefined} />)
    expect(screen.getByText('Finde den Fehler')).toBeInTheDocument()
    expect(screen.getByText('Ändern darfst du: Aktionen.')).toBeInTheDocument()
  })

  it('offers the example program in a „Baue weiter“ level', () => {
    const first = level('first', {})
    const next = level('next', { start: { purpose: 'continue', fromLevel: 'first', automaton: walker } })
    const { session } = sessionFor([first, next], 'next')
    render(<StartBanner level={next} session={session} onRestart={() => undefined} />)
    expect(
      screen.getByText('Dein Programm aus „first“ fehlt noch. Du startest mit einem Beispielprogramm.'),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mit dem Beispielprogramm neu beginnen' }))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })
})
