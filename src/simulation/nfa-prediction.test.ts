// Levels with several runs (PD-079): the questions „In welchen Zuständen?“ and „Wie viele Läufe?“, the
// task „Lauf finden“ and the checks of the level format.
import { describe, expect, it } from 'vitest'
import { NO_STATE } from '../core/answers'
import { codesOf } from '../core/diagnostics'
import { validateLevel } from '../core/level'
import { setTaskChoice } from '../core/level-commands'
import type { AcceptorSpec, Automaton, Level, Question, Transition, WordSymbol } from '../core/types'
import { checkQuestion, expectedAnswer, normalizeAnswer } from './prediction'

const L: WordSymbol = 'none'
const B: WordSymbol = 'pink'
const rule = (id: string, from: string, to: string, symbol: WordSymbol): Transition => ({
  id,
  from,
  to,
  conditions: { blossomKind: symbol },
  actions: ['move'],
})
/** „Das vorletzte Zeichen ist ein Bambus“ (concept §3). */
const SECOND_LAST: Automaton = {
  kind: 'acceptor',
  startStateId: 'A',
  states: ['A', 'B', 'C'].map((id) => ({
    id,
    name: id,
    selectedSensors: ['blossomKind'],
    accepting: id === 'C',
  })),
  transitions: [
    rule('aL', 'A', 'A', L),
    rule('aB', 'A', 'A', B),
    rule('aBb', 'A', 'B', B),
    rule('bL', 'B', 'C', L),
    rule('bB', 'B', 'C', B),
  ],
}

const spec = (overrides: Partial<AcceptorSpec> = {}): AcceptorSpec => ({
  alphabet: ['none', 'pink'],
  stage: 'classic',
  nondeterminism: 'nextStates',
  words: [
    { id: 'w1', word: [B, B, L], expected: 'accept' },
    { id: 'w2', word: [B, L, L], expected: 'reject' },
  ],
  ...overrides,
})

/** The same spec with one next state per symbol only. */
function deterministic(s: AcceptorSpec): AcceptorSpec {
  const copy: { -readonly [K in keyof AcceptorSpec]: AcceptorSpec[K] } = { ...s }
  delete copy.nondeterminism
  return copy
}

const predictLevel = (questions: Question[], acceptor: AcceptorSpec = spec()): Level => ({
  format: 'pandomat-level',
  schemaVersion: 1,
  id: 'nfa-predict',
  revision: 1,
  metadata: { title: 'Mehrere Läufe', description: '', difficulty: 1 },
  mode: 'acceptor',
  testCases: [],
  acceptor,
  task: { type: 'predict', program: SECOND_LAST, questions },
})

const errorsOf = (level: Level) => codesOf(validateLevel(level).errors)

describe('„In welchen Zuständen?“ and „Wie viele Läufe?“', () => {
  const level = predictLevel([
    { id: 'q0', kind: 'statesAfter', testCaseId: 'w1', step: 0 },
    { id: 'q1', kind: 'statesAfter', testCaseId: 'w1', step: 2 },
    { id: 'q2', kind: 'statesAfter', testCaseId: 'w2', step: 3 },
    { id: 'q3', kind: 'runCount', testCaseId: 'w1' },
    { id: 'q4', kind: 'verdict', testCaseId: 'w1' },
  ])
  const answer = (id: string) => {
    const q = level.task?.type === 'predict' ? level.task.questions.find((x) => x.id === id) : undefined
    if (q === undefined) throw new Error(id)
    return expectedAnswer(level, q)
  }

  it('is a valid level', () => {
    expect(errorsOf(level)).toEqual([])
  })

  it('answers with the set after some symbols, in program order', () => {
    expect(answer('q0')).toEqual({ ok: true, answer: 'A' })
    expect(answer('q1')).toEqual({ ok: true, answer: 'A,B,C' })
    expect(answer('q2')).toEqual({ ok: true, answer: 'A' })
  })

  it('counts every run, also those that are over early', () => {
    // „Bambus, Bambus, Lücke“: A A A, A A B→C, A B C (over in C), so three runs.
    expect(answer('q3')).toEqual({ ok: true, answer: '3' })
  })

  it('answers the verdict with all runs at once', () => {
    expect(answer('q4')).toEqual({ ok: true, answer: 'accept' })
  })

  it('ignores the order of the states and knows the empty set', () => {
    const q = { id: 'q1', kind: 'statesAfter', testCaseId: 'w1', step: 2 } as const
    expect(normalizeAnswer(level, q, ' C,A , B')).toBe('A,B,C')
    expect(checkQuestion(level, q, 'C,B,A').correct).toBe(true)
    expect(normalizeAnswer(level, q, NO_STATE)).toBe(NO_STATE)
    expect(normalizeAnswer(level, q, 'A,Z')).toBe('A,Z')
  })

  it('gives the empty set as „Kein Zustand“', () => {
    const dead: Automaton = { ...SECOND_LAST, transitions: [rule('aB', 'A', 'B', B)] }
    const deadLevel: Level = {
      ...predictLevel([{ id: 'q', kind: 'statesAfter', testCaseId: 'w2', step: 2 }]),
      task: {
        type: 'predict',
        program: dead,
        questions: [{ id: 'q', kind: 'statesAfter', testCaseId: 'w2', step: 2 }],
      },
    }
    const q = deadLevel.task?.type === 'predict' ? deadLevel.task.questions[0] : undefined
    if (q === undefined) throw new Error('question')
    expect(expectedAnswer(deadLevel, q)).toEqual({ ok: true, answer: NO_STATE })
  })
})

describe('checks of the level format', () => {
  it('needs „Ohne Falle“ for several runs', () => {
    expect(
      errorsOf(predictLevel([{ id: 'q', kind: 'verdict', testCaseId: 'w1' }], spec({ stage: 'explicit' }))),
    ).toEqual(['ACCEPTOR_SPEC_MISMATCH'])
  })

  it('needs nondeterminism for a run view and for the questions about runs', () => {
    expect(
      errorsOf(
        predictLevel(
          [{ id: 'q', kind: 'verdict', testCaseId: 'w1' }],
          deterministic(spec({ runView: 'all' })),
        ),
      ),
    ).toContain('ACCEPTOR_SPEC_MISMATCH')
    expect(
      errorsOf(predictLevel([{ id: 'q', kind: 'runCount', testCaseId: 'w1' }], deterministic(spec()))),
    ).toContain('TASK_SPEC_MISMATCH')
  })

  it('lets the learner try the runs while answering only in „Was passiert?“ with several runs', () => {
    const verdict: Question[] = [{ id: 'q', kind: 'verdict', testCaseId: 'w1' }]
    expect(errorsOf(predictLevel(verdict, spec({ tryRuns: true })))).toEqual([])
    expect(errorsOf(predictLevel(verdict, deterministic(spec({ tryRuns: true }))))).toContain(
      'ACCEPTOR_SPEC_MISMATCH',
    )
    const finding: Level = {
      ...predictLevel(verdict, spec({ tryRuns: true })),
      task: { type: 'findRun', program: SECOND_LAST },
    }
    expect(errorsOf(finding)).toContain('ACCEPTOR_SPEC_MISMATCH')
  })

  it('asks for a set after 0 to all symbols of the word only', () => {
    expect(errorsOf(predictLevel([{ id: 'q', kind: 'statesAfter', testCaseId: 'w1', step: 4 }]))).toEqual([
      'QUESTION_TARGET_MISSING',
    ])
    expect(errorsOf(predictLevel([{ id: 'q', kind: 'statesAfter', testCaseId: 'w1' }]))).toEqual([
      'QUESTION_TARGET_MISSING',
    ])
  })

  it('checks a given automaton beside the task, jumps allowed', () => {
    const level = predictLevel([{ id: 'q', kind: 'verdict', testCaseId: 'w1' }], spec({ given: SECOND_LAST }))
    expect(errorsOf(level)).toEqual([])
    const broken: Automaton = { ...SECOND_LAST, startStateId: 'Z' }
    const report = validateLevel({ ...level, acceptor: spec({ given: broken }) })
    expect(report.errors).toContainEqual(
      expect.objectContaining({
        code: 'TASK_SPEC_MISMATCH',
        params: { part: 'given', code: 'START_STATE_UNKNOWN' },
      }),
    )
  })
})

describe('„Lauf finden“', () => {
  const findRun = (words: AcceptorSpec['words']): Level => ({
    ...predictLevel([]),
    acceptor: spec({ words }),
    task: { type: 'findRun', program: SECOND_LAST },
  })

  it('needs a run to Ja for every word', () => {
    expect(errorsOf(findRun([{ id: 'w1', word: [B, B, L], expected: 'accept' }]))).toEqual([])
    expect(errorsOf(findRun([{ id: 'w2', word: [B, L, L], expected: 'accept' }]))).toEqual([
      'TASK_SPEC_MISMATCH',
    ])
    expect(errorsOf(findRun([{ id: 'w2', word: [B, L, L], expected: 'reject' }]))).toEqual([
      'TASK_SPEC_MISMATCH',
    ])
  })

  it('needs a nondeterministic acceptor level', () => {
    const words = [{ id: 'w1', word: [B, L], expected: 'accept' }] as const
    expect(errorsOf({ ...findRun([]), acceptor: deterministic(spec({ words })) })).toContain(
      'TASK_SPEC_MISMATCH',
    )
  })

  it('is chosen in the level editor with „Ohne Falle“ and words that all expect Ja', () => {
    const level = setTaskChoice(
      predictLevel([], deterministic(spec({ stage: 'explicit' }))),
      'findRun',
      SECOND_LAST,
    )
    expect(level.task).toEqual({ type: 'findRun', program: SECOND_LAST })
    expect(level.acceptor).toMatchObject({ stage: 'classic', nondeterminism: 'nextStates' })
    expect(level.acceptor?.words.every((w) => w.expected === 'accept')).toBe(true)
  })
})
