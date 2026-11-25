import { describe, expect, it } from 'vitest'
import { codesOf } from './diagnostics'
import { evaluateCriterion, validateLevel } from './level'
import type { Level, TestCase, World } from './types'

const world: World = {
  width: 5,
  height: 3,
  topology: 'torus',
  panda: { x: 1, y: 1, direction: 'east' },
  rocks: [],
  bonsais: [{ x: 3, y: 1 }],
  blossoms: [{ x: 0, y: 0 }],
}

const testCase = (overrides: Partial<TestCase> = {}): TestCase => ({
  id: 'main',
  name: 'Hauptwelt',
  role: 'main',
  required: true,
  visibility: 'visible',
  world,
  successCriteria: { all: [{ type: 'haltedNormally' }] },
  maxSteps: 50,
  ...overrides,
})

const level = (testCases: TestCase[]): Level => ({
  format: 'panda-garden-level',
  schemaVersion: 1,
  id: 'custom-test',
  revision: 1,
  metadata: { title: 'Test', description: '', difficulty: 1 },
  testCases,
})

describe('evaluateCriterion', () => {
  it('evaluates every criterion type on the final world', () => {
    expect(evaluateCriterion({ type: 'haltedNormally' }, world, true)).toBe(true)
    expect(evaluateCriterion({ type: 'haltedNormally' }, world, false)).toBe(false)
    expect(evaluateCriterion({ type: 'noBlossomsRemaining' }, world, true)).toBe(false)
    expect(evaluateCriterion({ type: 'noBlossomsRemaining' }, { ...world, blossoms: [] }, true)).toBe(true)
    expect(evaluateCriterion({ type: 'pandaAt', x: 1, y: 1 }, world, true)).toBe(true)
    expect(evaluateCriterion({ type: 'pandaAt', x: 2, y: 1 }, world, true)).toBe(false)
    expect(evaluateCriterion({ type: 'pandaFacing', direction: 'east' }, world, true)).toBe(true)
    expect(evaluateCriterion({ type: 'blossomAt', x: 0, y: 0 }, world, true)).toBe(true)
    expect(evaluateCriterion({ type: 'bonsaiAt', x: 3, y: 1 }, world, true)).toBe(true)
    expect(evaluateCriterion({ type: 'bonsaiAt', x: 4, y: 1 }, world, true)).toBe(false)
  })
})

describe('validateLevel (diagnostics §5)', () => {
  it('accepts a minimal valid level', () => {
    expect(validateLevel(level([testCase()]))).toEqual({ errors: [], warnings: [] })
  })

  it('requires exactly one required main test world with unique ids', () => {
    expect(codesOf(validateLevel(level([testCase({ role: 'additional' })])).errors)).toEqual([
      'NO_MAIN_TEST_CASE',
    ])
    expect(codesOf(validateLevel(level([testCase(), testCase({ id: 'b' })])).errors)).toEqual([
      'MULTIPLE_MAIN_TEST_CASES',
    ])
    expect(codesOf(validateLevel(level([testCase({ required: false })])).errors)).toEqual([
      'MAIN_TEST_CASE_NOT_REQUIRED',
    ])
    const duplicate = testCase({ role: 'additional' })
    expect(codesOf(validateLevel(level([testCase(), duplicate])).errors)).toEqual(['DUPLICATE_TEST_CASE_ID'])
  })

  it('checks criteria, step limit and the world of every test case', () => {
    const tc = testCase({
      successCriteria: { all: [{ type: 'pandaAt', x: 7, y: 0 }] },
      maxSteps: 0,
      world: { ...world, rocks: [{ x: 1, y: 1 }] },
    })
    const { errors } = validateLevel(level([tc]))
    expect(codesOf(errors)).toEqual([
      'CRITERION_OUT_OF_BOUNDS',
      'LIMIT_EXCEEDED',
      'MISSING_HALTED_NORMALLY',
      'OVERLAP_PANDA_ROCK',
    ])
    expect(errors.every((e) => e.target.kind === 'testCase' && e.target.id === 'main')).toBe(true)
  })

  it('warns about contradictory panda criteria', () => {
    const tc = testCase({
      successCriteria: {
        all: [
          { type: 'haltedNormally' },
          { type: 'pandaAt', x: 1, y: 1 },
          { type: 'pandaAt', x: 2, y: 1 },
          { type: 'pandaFacing', direction: 'east' },
        ],
      },
    })
    const report = validateLevel(level([tc]))
    expect(report.errors).toEqual([])
    expect(report.warnings.map((w) => [w.code, w.params.type])).toEqual([['CONFLICTING_CRITERIA', 'pandaAt']])
  })

  it('limits the number of test worlds (PD-007)', () => {
    const many = [
      testCase(),
      ...Array.from({ length: 10 }, (_, i) => testCase({ id: `extra-${i}`, role: 'additional' })),
    ]
    expect(codesOf(validateLevel(level(many)).errors)).toEqual(['LIMIT_EXCEEDED'])
  })
})
