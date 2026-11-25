import { describe, expect, it } from 'vitest'
import { codesOf } from '../core/diagnostics'
import type { Automaton, Level, TestCase, World } from '../core/types'
import { checkLevel, checkTestCase } from './level-checker'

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
  format: 'panda-garden-level',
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

  it('does not run invalid levels or automata', () => {
    const result = checkLevel(level([tc('extra')]), { ...walker, startStateId: 'nope' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(codesOf(result.errors)).toEqual(['NO_MAIN_TEST_CASE', 'START_STATE_UNKNOWN'])
  })
})
