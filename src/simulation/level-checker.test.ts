import { describe, expect, it } from 'vitest'
import { codesOf } from '../core/diagnostics'
import type { Automaton, Level, TestCase, World } from '../core/types'
import { checkDirectAttempt, checkLevel, checkTestCase } from './level-checker'

const world: World = {
  width: 5,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [{ x: 3, y: 1 }],
  bonsais: [],
  blossoms: [],
}

const walker: Automaton = {
  startStateId: 'S0',
  states: [{ id: 'S0', name: 'Gehen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 'go', from: 'S0', to: 'S0', conditions: { rockFront: false }, actions: ['move'] },
    { id: 'halt', from: 'S0', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}

const tc = (id: string, overrides: Partial<TestCase> = {}): TestCase => ({
  id,
  name: id,
  role: 'additional',
  required: true,
  visibility: 'visible',
  world,
  successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: 2, y: 1 }] },
  maxSteps: 20,
  ...overrides,
})

const level = (testCases: TestCase[]): Level => ({
  format: 'pandomat-level',
  schemaVersion: 1,
  id: 'custom-checker',
  revision: 3,
  metadata: { title: 'Prüfung', description: '', difficulty: 1 },
  testCases,
})

describe('level checker', () => {
  it('reports failed criteria by index and type', () => {
    const result = checkTestCase(
      walker,
      tc('w', {
        successCriteria: {
          all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: 4, y: 1 }, { type: 'noBlossomsRemaining' }],
        },
      }),
    )
    expect(result).toMatchObject({
      outcome: 'fail',
      steps: 3,
      finalStateId: 'STOP',
      failedCriteria: [{ index: 1, type: 'pandaAt' }],
    })
  })

  it('maps runtime errors and step limits to their own outcomes', () => {
    expect(checkTestCase(walker, tc('w', { maxSteps: 2 })).outcome).toBe('stepLimitExceeded')
    const blind: Automaton = {
      ...walker,
      transitions: [{ id: 'go', from: 'S0', to: 'S0', conditions: { rockFront: 'any' }, actions: ['move'] }],
    }
    expect(checkTestCase(blind, tc('w'))).toMatchObject({
      outcome: 'error',
      diagnostic: { code: 'BLOCKED_BY_ROCK' },
    })
  })

  it('completed requires every required world to pass; optional worlds do not block (PD-004)', () => {
    const optionalFailing = tc('optional', {
      required: false,
      successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: 0, y: 0 }] },
    })
    const result = checkLevel(level([tc('main', { role: 'main' }), optionalFailing]), walker)
    if (!result.ok) throw new Error('unexpected validation errors')
    expect(result.check).toMatchObject({ levelId: 'custom-checker', levelRevision: 3, completed: true })
    expect(result.check.results.map((r) => r.outcome)).toEqual(['pass', 'fail'])

    const requiredFailing = checkLevel(
      level([tc('main', { role: 'main' }), { ...optionalFailing, required: true }]),
      walker,
    )
    expect(requiredFailing.ok && requiredFailing.check.completed).toBe(false)
  })

  it('EDIT-04 runs every test world on its own copy: worlds unchanged, order does not matter (PD-002)', () => {
    // A gardener that changes its world: picks the blossom up and plants one on every free cell.
    const gardener: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'Gärtnern', selectedSensors: ['onBlossom', 'rockFront'] }],
      transitions: [
        {
          id: 'pick',
          from: 'S0',
          to: 'S0',
          conditions: { onBlossom: true, rockFront: 'any' },
          actions: ['pickBlossom', 'move'],
        },
        {
          id: 'plant',
          from: 'S0',
          to: 'S0',
          conditions: { onBlossom: false, rockFront: false },
          actions: ['placeBlossom', 'move'],
        },
        { id: 'end', from: 'S0', to: 'STOP', conditions: { onBlossom: false, rockFront: true }, actions: [] },
      ],
    }
    const withBlossom: World = { ...world, blossoms: [{ x: 1, y: 1 }] }
    const cases = [
      tc('main', { role: 'main', successCriteria: { all: [{ type: 'haltedNormally' }] } }),
      tc('blossom', {
        world: withBlossom,
        successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'blossomAt', x: 0, y: 1 }] },
      }),
      // Shares the world object with "main": a run must not leave anything behind in it.
      tc('again', {
        successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'noBlossomsRemaining' }] },
      }),
    ]
    const before = JSON.stringify(cases)
    const forward = checkLevel(level(cases), gardener)
    const backward = checkLevel(level([cases[0]!, ...cases.slice(1).reverse()]), gardener)
    if (!forward.ok || !backward.ok) throw new Error('unexpected validation errors')
    expect(JSON.stringify(cases)).toBe(before)
    const byId = (check: typeof forward.check) =>
      Object.fromEntries(check.results.map((r) => [r.testCaseId, [r.outcome, r.steps, r.finalWorld]]))
    expect(byId(backward.check)).toEqual(byId(forward.check))
    expect(forward.check.results.map((r) => r.outcome)).toEqual(['pass', 'pass', 'fail'])
  })

  it('does not run invalid levels or automata', () => {
    const result = checkLevel(level([tc('extra')]), { ...walker, startStateId: 'nope' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(codesOf(result.errors)).toEqual(['NO_MAIN_TEST_CASE', 'START_STATE_UNKNOWN'])
  })
})

describe('direct-control attempt (ADR-035)', () => {
  const steered = (x: number): World => ({ ...world, panda: { ...world.panda, x } })

  it('counts „Fertig“ as a normal halt and checks the criteria on the steered world', () => {
    expect(checkDirectAttempt(tc('w'), steered(2), 2)).toEqual({
      testCaseId: 'w',
      required: true,
      outcome: 'pass',
      steps: 2,
      finalStateId: 'STOP',
      finalWorld: steered(2),
      failedCriteria: [],
    })
  })

  it('reports the criteria the steered world misses, by index and type', () => {
    const result = checkDirectAttempt(
      tc('w', {
        required: false,
        successCriteria: { all: [{ type: 'noBlossomsRemaining' }, { type: 'pandaAt', x: 2, y: 1 }] },
      }),
      steered(1),
      1,
    )
    expect(result).toMatchObject({
      outcome: 'fail',
      required: false,
      steps: 1,
      failedCriteria: [{ index: 1, type: 'pandaAt' }],
    })
  })
})
