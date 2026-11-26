import { describe, expect, it } from 'vitest'
import { codesOf } from '../core/diagnostics'
import { validateLevel } from '../core/level'
import type { Automaton, Level, Question, TestCase, World } from '../core/types'
import { runToCompletion } from './headless'
import { checkPrediction, expectedAnswer, normalizeAnswer, undefinedQuestions } from './prediction'

const row = (overrides: Partial<World> = {}): World => ({
  width: 5,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [],
  bonsais: [],
  blossoms: [],
  ...overrides,
})

/** Walks until a rock is in front, then stops (L01). Without a rock it circles the torus row forever. */
const walk: Automaton = {
  startStateId: 'S0',
  states: [{ id: 'S0', name: 'Laufen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 'S0', to: 'S0', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 'S0', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}

const testCase = (id: string, world: World, main = false, maxSteps = 50): TestCase => ({
  id,
  name: id,
  role: main ? 'main' : 'additional',
  required: true,
  visibility: 'visible',
  world,
  successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: 3, y: 1 }] },
  maxSteps,
})

const predictLevel = (questions: Question[], testCases?: TestCase[], program: Automaton = walk): Level => ({
  format: 'panda-garden-level',
  schemaVersion: 1,
  id: 'predict',
  revision: 1,
  metadata: { title: 'Was passiert?', description: '', difficulty: 1 },
  testCases: testCases ?? [
    testCase('main', row({ rocks: [{ x: 4, y: 1 }] }), true),
    testCase('ohne-felsen', row()),
  ],
  task: { type: 'predict', program, questions },
})

const answer = (level: Level, q: Question) => {
  const result = expectedAnswer(level, q)
  return result.ok ? result.answer : result.diagnostic.params.reason
}

describe('expectedAnswer', () => {
  const q = (kind: Question['kind'], testCaseId?: string, step?: number): Question => ({
    id: `${kind}-${testCaseId ?? ''}`,
    kind,
    ...(testCaseId === undefined ? {} : { testCaseId }),
    ...(step === undefined ? {} : { step }),
  })
  const level = predictLevel([q('endCell', 'main')])

  it('computes every Mealy answer from a run of the given program', () => {
    expect(answer(level, q('endCell', 'main'))).toBe('3,1')
    expect(answer(level, q('endFacing', 'main'))).toBe('east')
    expect(answer(level, q('outcome', 'main'))).toBe('halts')
    expect(answer(level, q('endState', 'main'))).toBe('STOP')
    expect(answer(level, q('steps', 'main'))).toBe('4')
    expect(answer(level, q('stateAfter', 'main', 2))).toBe('S0')
    expect(answer(level, q('stateAfter', 'main', 4))).toBe('STOP')
    expect(answer(level, q('blossomsLeft', 'main'))).toBe('0')
    expect(answer(level, q('failingWorld'))).toBe('ohne-felsen')
  })

  it('asks about no step after the step limit of the world', () => {
    const short = predictLevel(
      [q('stateAfter', 'loop', 12)],
      [testCase('main', row({ rocks: [{ x: 4, y: 1 }] }), true), testCase('loop', row(), false, 10)],
    )
    expect(answer(short, q('stateAfter', 'loop', 12))).toBe('stepLimit')
    expect(answer(short, q('stateAfter', 'loop', 10))).toBe('S0')
  })

  it('says „hört nie auf“ only for a proven cycle', () => {
    expect(answer(level, q('outcome', 'ohne-felsen'))).toBe('neverStops')
    expect(answer(level, q('steps', 'ohne-felsen'))).toBe('notHalting')
    expect(answer(level, q('stateAfter', 'main', 5))).toBe('tooShort')
  })

  it('leaves the outcome undefined when the step limit comes before a repetition', () => {
    // Flips the blossoms of a row while walking around the torus: the row repeats after two rounds.
    const blossoms = Array.from({ length: 10 }, (_, i) => ({ x: i, y: 0 }))
    const world = row({ width: 10, height: 10, panda: { x: 0, y: 0, direction: 'east' }, blossoms })
    const picker: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'S0', selectedSensors: ['onBlossom'] }],
      transitions: [
        { id: 'a', from: 'S0', to: 'S0', conditions: { onBlossom: true }, actions: ['pickBlossom', 'move'] },
        {
          id: 'b',
          from: 'S0',
          to: 'S0',
          conditions: { onBlossom: false },
          actions: ['placeBlossom', 'move'],
        },
      ],
    }
    const run = runToCompletion(picker, world, 500, undefined, { detectCycles: true })
    expect(run.status).toBe('stepLimitExceeded')
    expect(run.status === 'stepLimitExceeded' && run.cycle).toEqual({ from: 0, length: 20 })
    // A chain of 50 states halts after 50 steps; with a limit of 20 nothing repeats before the limit.
    const long: Automaton = {
      startStateId: 'S0',
      states: Array.from({ length: 50 }, (_, i) => ({
        id: `S${String(i)}`,
        name: `S${String(i)}`,
        selectedSensors: [],
      })),
      transitions: Array.from({ length: 50 }, (_, i) => ({
        id: `t${String(i)}`,
        from: `S${String(i)}`,
        to: i === 49 ? 'STOP' : `S${String(i + 1)}`,
        conditions: {},
        actions: [],
      })),
    }
    const lvl = predictLevel(
      [q('outcome', 'main')],
      [testCase('main', row({ rocks: [{ x: 4, y: 1 }] }), true, 20)],
      long,
    )
    expect(answer(lvl, q('outcome', 'main'))).toBe('stepLimit')
    expect(codesOf(undefinedQuestions(lvl))).toEqual(['QUESTION_UNDEFINED'])
  })
})

describe('checkPrediction', () => {
  const questions: Question[] = [
    { id: 'q1', kind: 'endCell', testCaseId: 'main' },
    { id: 'q2', kind: 'outcome', testCaseId: 'ohne-felsen' },
  ]
  const level = predictLevel(questions)

  it('completes only when every answer is right', () => {
    expect(checkPrediction(level, { q1: '3,1' }).completed).toBe(false)
    expect(checkPrediction(level, { q1: '3,1', q2: 'halts' }).completed).toBe(false)
    const check = checkPrediction(level, { q1: '3,1', q2: 'neverStops' })
    expect(check.completed).toBe(true)
    expect(check.results.map((r) => r.correct)).toEqual([true, true])
  })

  it('normalizes numbers and sets of worlds', () => {
    expect(normalizeAnswer(level, { id: 'x', kind: 'steps', testCaseId: 'main' }, ' 04 ')).toBe('4')
    expect(normalizeAnswer(level, { id: 'x', kind: 'failingWorld' }, 'ohne-felsen,main')).toBe(
      'main,ohne-felsen',
    )
  })
})

describe('validateLevel for predict levels', () => {
  it('accepts a well-formed level and rejects broken questions', () => {
    expect(validateLevel(predictLevel([{ id: 'q', kind: 'steps', testCaseId: 'main' }])).errors).toEqual([])
    const broken = predictLevel([
      { id: 'q', kind: 'steps', testCaseId: 'nowhere' },
      { id: 'r', kind: 'stateAfter', testCaseId: 'main' },
      { id: 's', kind: 'verdict', testCaseId: 'main' },
    ])
    expect(codesOf(validateLevel(broken).errors)).toEqual(['QUESTION_TARGET_MISSING', 'TASK_SPEC_MISMATCH'])
  })
})
