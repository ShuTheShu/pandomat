// „Was passiert?“ (PD-034, PD-036, ADR-098, ADR-104): the input that fits each kind of question,
// the result of „Prüfen“ with the way to the debugger, and the answers in words.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Automaton, Level, Question, TestCase, World } from '../../core/types'
import { levelLibrary, levelSession, progress, projectLibrary, workspace } from '../../state/hooks'
import { answerText, QuestionCard, questionText } from './QuestionCard'

const world = (rockX: number): World => ({
  width: 6,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [{ x: rockX, y: 1 }],
  bonsais: [],
  blossoms: [],
})
const garden = (id: string, name: string, rockX: number, goalX: number): TestCase => ({
  id,
  name,
  role: id === 'main' ? 'main' : 'additional',
  required: true,
  visibility: 'visible',
  world: world(rockX),
  successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: goalX, y: 1 }] },
  maxSteps: 20,
})

/** Walks to the rock in state „Laufen“, then stops. */
const walker: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Laufen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}

let counter = 0
function predictLevel(questions: readonly Question[], fields: Partial<Level> = {}): Level {
  counter += 1
  return {
    format: 'pandomat-level',
    schemaVersion: 1,
    id: `question-test-${String(counter)}`,
    revision: 1,
    metadata: { title: 'Vorhersage', description: 'Was tut der Panda?', difficulty: 1 },
    // The panda reaches „Hauptgarten“'s goal, but stops short of the one in „Kurzer Weg“.
    testCases: [garden('main', 'Hauptgarten', 4, 3), garden('short', 'Kurzer Weg', 2, 3)],
    task: { type: 'predict', program: walker, questions },
    ...fields,
  }
}

function renderCard(level: Level) {
  levelLibrary().getState().putCustom(level)
  const s = levelSession(level.id)
  const onDebug = vi.fn()
  render(
    <QuestionCard
      level={level}
      session={s.session}
      program={s.program}
      onDebug={onDebug}
      onChooseCell={() => undefined}
    />,
  )
  return { s, onDebug }
}

const check = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }))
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

describe('inputs by kind of question (PD-036)', () => {
  it('asks for a state with a list of the states and „Stopp“', () => {
    const level = predictLevel([
      { id: 'q1', kind: 'endState', testCaseId: 'main' },
      { id: 'q2', kind: 'stateAfter', testCaseId: 'main', step: 2 },
    ])
    const { s } = renderCard(level)
    const end = screen.getByRole('combobox', { name: 'In welchem Zustand endet der Lauf in „Hauptgarten“?' })
    expect(
      within(end)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['– wählen –', 'Laufen', 'Stopp'])
    fireEvent.change(end, { target: { value: 'STOP' } })
    expect(s.session.getState().answers.q1).toBe('STOP')
    const after = screen.getByRole('combobox', {
      name: 'In welchem Zustand ist der Panda nach Schritt 2 in „Hauptgarten“?',
    })
    fireEvent.change(after, { target: { value: 's1' } })
    check()
    expect(screen.getByRole('status')).toHaveTextContent('Alles richtig!')
  })

  it('asks for a number of steps or bamboo with a number field', () => {
    const level = predictLevel([
      { id: 'q1', kind: 'steps', testCaseId: 'main' },
      { id: 'q2', kind: 'blossomsLeft', testCaseId: 'main' },
    ])
    const { s } = renderCard(level)
    fireEvent.change(
      screen.getByRole('spinbutton', {
        name: 'Wie viele Schritte braucht der Panda in „Hauptgarten“? Anzahl',
      }),
      {
        target: { value: '4' },
      },
    )
    fireEvent.change(screen.getByRole('spinbutton', { name: /Wie viele Bambusse stehen am Ende/ }), {
      target: { value: '0' },
    })
    expect(s.session.getState().answers).toEqual({ q1: '4', q2: '0' })
    check()
    expect(screen.getByRole('status')).toHaveTextContent('Alles richtig!')
  })

  it('asks for the failing gardens with one check box each, in the order of the level', () => {
    const level = predictLevel([{ id: 'q1', kind: 'failingWorld' }])
    const { s } = renderCard(level)
    const group = screen.getByRole('group', { name: 'In welchen Testgärten scheitert das Programm?' })
    fireEvent.click(within(group).getByRole('checkbox', { name: 'Kurzer Weg' }))
    fireEvent.click(within(group).getByRole('checkbox', { name: 'Hauptgarten' }))
    expect(s.session.getState().answers.q1).toBe('main,short')
    fireEvent.click(within(group).getByRole('checkbox', { name: 'Hauptgarten' }))
    expect(s.session.getState().answers.q1).toBe('short')
    check()
    expect(screen.getByRole('status')).toHaveTextContent('Alles richtig!')
  })

  it('a word question offers „Ja“ and „Nein“; without a program a wrong answer has no run to look at', () => {
    const level = predictLevel([{ id: 'q1', kind: 'belongs', testCaseId: 'w1' }], {
      mode: 'acceptor',
      testCases: [],
      acceptor: {
        alphabet: ['none', 'pink'],
        stage: 'classic',
        words: [{ id: 'w1', word: ['pink'], expected: 'accept' }],
      },
      task: { type: 'predict', questions: [{ id: 'q1', kind: 'belongs', testCaseId: 'w1' }] },
    })
    renderCard(level)
    const group = screen.getByRole('group', { name: 'Gehört das Wort „Bambus“ zur Sprache?' })
    // No run without a program: no „zeig es mir“.
    expect(screen.queryByRole('button', { name: 'Ich weiß es nicht – zeig es mir' })).toBeNull()
    fireEvent.click(within(group).getByRole('radio', { name: 'Nein' }))
    check()
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('0 von 1 Antworten richtig.')
    expect(status).toHaveTextContent('Ändere die anderen Antworten und prüfe noch einmal.')
    expect(within(status).queryByRole('button')).toBeNull()
  })
})

describe('„Warum Ja oder Nein?“ (PD-089)', () => {
  const rule = (id: string, from: string, to: string, symbol: 'none' | 'pink') => ({
    id,
    from,
    to,
    conditions: { blossomKind: symbol },
    actions: ['move' as const],
  })
  /** „Das vorletzte Zeichen ist ein Bambus“: several runs per word. */
  const secondLast: Automaton = {
    kind: 'acceptor',
    startStateId: 'A',
    states: ['A', 'B', 'C'].map((id) => ({
      id,
      name: id,
      selectedSensors: ['blossomKind' as const],
      accepting: id === 'C',
    })),
    transitions: [
      rule('aL', 'A', 'A', 'none'),
      rule('aB', 'A', 'A', 'pink'),
      rule('aBb', 'A', 'B', 'pink'),
      rule('bL', 'B', 'C', 'none'),
      rule('bB', 'B', 'C', 'pink'),
    ],
  }

  it('offers the four reasons and accepts only „at least one run“ for a Ja', () => {
    const questions: Question[] = [{ id: 'y', kind: 'why', testCaseId: 'w1' }]
    const level = predictLevel(questions, {
      mode: 'acceptor',
      testCases: [],
      acceptor: {
        alphabet: ['none', 'pink'],
        stage: 'classic',
        nondeterminism: 'nextStates',
        words: [{ id: 'w1', word: ['pink', 'pink', 'none'], expected: 'accept' }],
      },
      task: { type: 'predict', program: secondLast, questions },
    })
    renderCard(level)
    const group = screen.getByRole('group', {
      name: 'Warum sagt der Automat bei „Bambus, Bambus, Lücke“ Ja oder Nein?',
    })
    expect(
      within(group)
        .getAllByRole('radio')
        .map((r) => r.closest('label')?.textContent),
    ).toEqual([
      'Ja: Mindestens ein Lauf endet in einem Ja-Zustand.',
      'Ja: Jeder Lauf endet in einem Ja-Zustand.',
      'Nein: Ein Lauf endet nicht in einem Ja-Zustand.',
      'Nein: Kein Lauf endet in einem Ja-Zustand.',
    ])
    fireEvent.click(within(group).getByRole('radio', { name: 'Ja: Jeder Lauf endet in einem Ja-Zustand.' }))
    check()
    expect(screen.getByRole('status')).toHaveTextContent('0 von 1 Antworten richtig.')
    fireEvent.click(
      within(group).getByRole('radio', { name: 'Ja: Mindestens ein Lauf endet in einem Ja-Zustand.' }),
    )
    check()
    expect(screen.getByRole('status')).toHaveTextContent('Alles richtig!')
    expect(answerText(level, secondLast, questions[0]!, 'noneYes')).toBe(
      'Nein: Kein Lauf endet in einem Ja-Zustand.',
    )
    expect(answerText(level, secondLast, questions[0]!, 'maybe')).toBe('maybe')
  })
})

describe('after „Prüfen“ (ADR-104)', () => {
  it('a wrong answer about the run leads to the debugger', () => {
    const level = predictLevel([{ id: 'q1', kind: 'outcome', testCaseId: 'main' }])
    const { onDebug } = renderCard(level)
    fireEvent.click(screen.getByRole('radio', { name: 'Er hört nie auf.' }))
    check()
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent(
      'Schau dir den Lauf an. Dann ändere die anderen Antworten und prüfe noch einmal.',
    )
    fireEvent.click(within(status).getByRole('button', { name: 'Im Debugger ansehen' }))
    expect(onDebug).toHaveBeenCalledTimes(1)
  })

  it('a wrong choice of failing gardens has no single run to debug', () => {
    const level = predictLevel([{ id: 'q1', kind: 'failingWorld' }])
    renderCard(level)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hauptgarten' }))
    check()
    expect(
      within(screen.getByRole('status')).queryByRole('button', { name: 'Im Debugger ansehen' }),
    ).toBeNull()
  })

  it('working on a question shows its garden', () => {
    const level = predictLevel([
      { id: 'q1', kind: 'outcome', testCaseId: 'main' },
      { id: 'q2', kind: 'outcome', testCaseId: 'short' },
    ])
    const { s } = renderCard(level)
    act(() => {
      screen
        .getByRole('group', { name: 'Wie endet der Lauf in „Kurzer Weg“?' })
        .querySelector('input')!
        .focus()
    })
    expect(s.session.getState().questionId).toBe('q2')
    expect(s.session.getState().selectedTestCaseId).toBe('short')
  })

  it('an answered word question moves on to the next open one and its bed (tester feedback)', () => {
    const words = ['w1', 'w2', 'w3']
    const questions = words.map((w, i) => ({
      id: `q${String(i + 1)}`,
      kind: 'belongs' as const,
      testCaseId: w,
    }))
    const level = predictLevel([], {
      mode: 'acceptor',
      testCases: [],
      acceptor: {
        alphabet: ['none', 'pink'],
        stage: 'explicit',
        words: [
          { id: 'w1', word: [], expected: 'reject' },
          { id: 'w2', word: ['pink'], expected: 'accept' },
          { id: 'w3', word: ['none'], expected: 'reject' },
        ],
      },
      task: { type: 'predict', questions },
    })
    const { s } = renderCard(level)
    const answer = (word: string, choice: 'Ja' | 'Nein') => {
      fireEvent.click(
        within(screen.getByRole('group', { name: `Gehört das Wort „${word}“ zur Sprache?` })).getByRole(
          'radio',
          { name: choice },
        ),
      )
    }
    answer('Bambus', 'Ja')
    expect(s.session.getState().questionId).toBe('q3')
    expect(s.session.getState().selectedTestCaseId).toBe('w3')
    answer('Lücke', 'Nein')
    // The only open question left is the first one.
    expect(s.session.getState().questionId).toBe('q1')
    expect(s.session.getState().selectedTestCaseId).toBe('w1')
    answer('leeres Wort', 'Nein')
    // Nothing open any more: the answered question stays the one worked on.
    expect(s.session.getState().questionId).toBe('q1')
  })
})

describe('questions and answers in words (results, help)', () => {
  const level = predictLevel([], {
    mode: 'acceptor',
    testCases: [garden('main', 'Hauptgarten', 4, 3), garden('short', 'Kurzer Weg', 2, 3)],
    acceptor: {
      alphabet: ['none', 'pink'],
      stage: 'classic',
      words: [{ id: 'w1', word: ['pink', 'none'], expected: 'accept' }],
    },
  })
  const q = (kind: Question['kind'], fields: Partial<Question> = {}): Question => ({
    id: 'q',
    kind,
    testCaseId: 'main',
    ...fields,
  })

  it('names the garden, the step or the word of a question', () => {
    expect(questionText(level, q('stateAfter', { step: 3 }))).toBe(
      'In welchem Zustand ist der Panda nach Schritt 3 in „Hauptgarten“?',
    )
    expect(questionText(level, q('verdict', { testCaseId: 'w1' }))).toBe(
      'Was sagt der Automat zum Wort „Bambus, Lücke“?',
    )
  })

  it('says every kind of answer in words, and leaves unknown answers as they are', () => {
    expect(answerText(level, walker, q('endCell'), '2,1')).toBe('Feld 3 von links in Reihe 2 von oben')
    expect(answerText(level, walker, q('endCell'), 'x')).toBe('x')
    expect(answerText(level, walker, q('endFacing'), 'south')).toBe('nach unten')
    expect(answerText(level, walker, q('endFacing'), 'up')).toBe('up')
    expect(answerText(level, walker, q('outcome'), 'error')).toBe('Er bleibt mit einem Fehler stehen.')
    expect(answerText(level, walker, q('outcome'), 'maybe')).toBe('maybe')
    expect(answerText(level, walker, q('endState'), 's1')).toBe('Laufen')
    expect(answerText(level, walker, q('stateAfter'), 'STOP')).toBe('Stopp')
    expect(answerText(level, walker, q('failingWorld'), 'main,short,gone')).toBe(
      'Hauptgarten, Kurzer Weg, gone',
    )
    expect(answerText(level, walker, q('verdict'), 'accept')).toBe('Ja')
    expect(answerText(level, walker, q('belongs'), 'reject')).toBe('Nein')
    expect(answerText(level, walker, q('belongs'), '?')).toBe('?')
    expect(answerText(level, walker, q('steps'), '7')).toBe('7')
    expect(answerText(level, walker, q('blossomsLeft'), '0')).toBe('0')
  })

  it('a level without questions shows no card', () => {
    const empty = predictLevel([])
    const { container } = render(
      <QuestionCard
        level={empty}
        session={(() => {
          levelLibrary().getState().putCustom(empty)
          return levelSession(empty.id).session
        })()}
        program={levelSession(empty.id).program}
        onDebug={() => undefined}
        onChooseCell={() => undefined}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
