import { act, fireEvent, render, screen } from '@testing-library/react'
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
  format: 'pandomat-level',
  schemaVersion: 1,
  id,
  revision: 1,
  metadata: { title: id, description: '', difficulty: 1 },
  testCases: [tc('main', 'Hauptgarten')],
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

  const card = (
    session: ReturnType<typeof sessionFor>['session'],
    program: ReturnType<typeof sessionFor>['program'],
  ) => {
    const chosen: string[] = []
    render(
      <QuestionCard
        level={predict}
        session={session}
        program={program}
        onDebug={() => undefined}
        onChooseCell={() => chosen.push('world')}
      />,
    )
    return chosen
  }

  it('PD-036 shows every question on one card and enables „Prüfen“ only when all are answered', () => {
    const { session, program } = sessionFor([predict], 'predict')
    card(session, program)
    expect(screen.getByRole('heading', { name: 'Deine Vorhersage' })).toBeInTheDocument()
    expect(
      screen.getByRole('group', { name: 'Auf welchem Feld steht der Panda am Ende in „Hauptgarten“?' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Wie endet der Lauf in „Hauptgarten“?' })).toBeInTheDocument()
    const check = screen.getByRole('button', { name: 'Prüfen' })
    expect(check).toBeDisabled()
    expect(screen.getByText('Noch 2 Fragen ohne Antwort.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Er hält an.' }))
    expect(check).toBeDisabled()
    // The cell comes from a tap on the world (LevelStage); here the session gets it directly.
    act(() => {
      session.getState().setAnswer('q1', '2,1')
    })
    expect(screen.getByText('Gewählt. Das Feld ist im Garten markiert.')).toBeInTheDocument()
    expect(check).toBeEnabled()
    fireEvent.click(check)
    expect(screen.getByRole('status')).toHaveTextContent('1 von 2 Antworten richtig.')
    expect(screen.getByText('Noch nicht richtig.')).toBeInTheDocument()
    expect(screen.getByText('Richtig!')).toBeInTheDocument()
    // The card never names the right cell: the run shows it.
    expect(screen.queryByText(/Richtig ist/)).toBeNull()
    act(() => {
      session.getState().setAnswer('q1', '3,1')
    })
    fireEvent.click(check)
    expect(screen.getByRole('status')).toHaveTextContent('Alles richtig!')
  })

  it('PD-036 has no column and row selects; the cell button leads to the world', () => {
    const { session, program } = sessionFor([predict], 'predict')
    const chosen = card(session, program)
    expect(screen.queryByRole('combobox', { name: 'Spalte' })).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'Zeile' })).toBeNull()
    expect(screen.getByText('Tippe im Garten auf das Feld.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Feld im Garten wählen' }))
    expect(chosen).toEqual(['world'])
    expect(session.getState().questionId).toBe('q1')
  })

  it('offers „zeig es mir“ only while the run is still hidden', () => {
    const { session, program } = sessionFor([predict], 'predict')
    card(session, program)
    fireEvent.click(screen.getByRole('button', { name: 'Ich weiß es nicht – zeig es mir' }))
    expect(screen.getByRole('status')).toHaveTextContent('Schau dem Panda zu. Dann gib deine Antworten.')
    expect(screen.queryByRole('button', { name: 'Ich weiß es nicht – zeig es mir' })).toBeNull()
  })

  it('PD-036 offers screen directions with arrows for the facing', () => {
    const facing = level('facing', {
      task: {
        type: 'predict',
        program: walker,
        questions: [{ id: 'f', kind: 'endFacing', testCaseId: 'main' }],
      },
    })
    const { session, program } = sessionFor([facing], 'facing')
    render(
      <QuestionCard
        level={facing}
        session={session}
        program={program}
        onDebug={() => undefined}
        onChooseCell={() => undefined}
      />,
    )
    for (const name of ['nach oben', 'nach rechts', 'nach unten', 'nach links'])
      expect(screen.getByRole('radio', { name })).toBeInTheDocument()
    expect(screen.queryByText(/Norden|Osten|Süden|Westen/)).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'nach rechts' }))
    fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }))
    expect(screen.getByRole('status')).toHaveTextContent('Alles richtig!')
  })

  it('names the numbered garden before the first question about it (tester feedback #8)', () => {
    const twoGardens = level('two', {
      testCases: [tc('main', 'Hauptgarten'), tc('rock', 'Felsen im Weg')],
      task: {
        type: 'predict',
        program: walker,
        questions: [
          { id: 'q1', kind: 'endCell', testCaseId: 'main' },
          { id: 'q2', kind: 'endFacing', testCaseId: 'main' },
          { id: 'q3', kind: 'outcome', testCaseId: 'rock' },
        ],
      },
    })
    const { session, program } = sessionFor([twoGardens], 'two')
    render(
      <QuestionCard
        level={twoGardens}
        session={session}
        program={program}
        onDebug={() => undefined}
        onChooseCell={() => undefined}
      />,
    )
    const lines = [...document.querySelectorAll('.question-garden')].map((p) => p.textContent)
    expect(lines).toEqual(['Garten 1: „Hauptgarten“', 'Garten 2: „Felsen im Weg“'])
    // One garden only: no extra line.
    render(
      <QuestionCard
        level={predict}
        session={sessionFor([predict], 'predict').session}
        program={program}
        onDebug={() => undefined}
        onChooseCell={() => undefined}
      />,
    )
    expect(document.querySelectorAll('.question-garden')).toHaveLength(2)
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
    fireEvent.click(screen.getByRole('button', { name: /Bambus/ }))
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
