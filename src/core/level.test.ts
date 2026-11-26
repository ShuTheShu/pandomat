import { describe, expect, it } from 'vitest'
import { codesOf } from './diagnostics'
import { acceptorContextOf, evaluateCriterion, testCasesOf, validateLevel } from './level'
import { wordsUpTo } from './acceptor'
import type { Level, TestCase, WordEntry, World } from './types'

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
  name: 'Hauptgarten',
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

describe('acceptor levels and blossom kinds (PD-012)', () => {
  const acceptorLevel = (words: readonly WordEntry[]): Level => ({
    format: 'panda-garden-level',
    schemaVersion: 1,
    id: 'acc',
    revision: 1,
    mode: 'acceptor',
    metadata: { title: 'A', description: '', difficulty: 3 },
    testCases: [],
    acceptor: { alphabet: ['none', 'pink'], stage: 'explicit', words },
  })
  const codes = (level: Level) => {
    const r = validateLevel(level)
    return [...r.errors, ...r.warnings].map((d) => d.code).sort()
  }

  it('checks example words', () => {
    expect(codes(acceptorLevel([{ id: 'w1', word: [], expected: 'accept' }]))).toEqual([
      'NO_NEGATIVE_EXAMPLE',
    ])
    expect(codes(acceptorLevel([{ id: 'w1', word: [], expected: 'reject' }]))).toEqual([
      'NO_POSITIVE_EXAMPLE',
    ])
    expect(codes(acceptorLevel([]))).toEqual(['NO_MAIN_TEST_CASE'])
    expect(
      codes(
        acceptorLevel([
          { id: 'w1', word: ['white'], expected: 'accept' },
          { id: 'w1', word: ['white'], expected: 'reject' },
          { id: 'w3', word: Array<'none'>(41).fill('none'), expected: 'reject' },
        ]),
      ),
    ).toEqual([
      'DUPLICATE_TEST_CASE_ID',
      'DUPLICATE_WORD',
      'LIMIT_EXCEEDED',
      'WORD_SYMBOL_NOT_IN_ALPHABET',
      'WORD_SYMBOL_NOT_IN_ALPHABET',
    ])
    const many = wordsUpTo(['none', 'pink'], 6)
      .slice(0, 64)
      .map((word, i) => ({
        id: `w${String(i)}`,
        word,
        expected: i % 2 === 0 ? ('accept' as const) : ('reject' as const),
      }))
    expect(codes(acceptorLevel(many))).toEqual(['LIMIT_EXCEEDED'])
  })

  it('needs mode and specification together and a valid alphabet', () => {
    const level = acceptorLevel([
      { id: 'w1', word: [], expected: 'accept' },
      { id: 'w2', word: ['pink'], expected: 'reject' },
    ])
    expect(codes({ ...level, mode: 'program' })).toEqual(['ACCEPTOR_SPEC_MISMATCH'])
    const spec = level.acceptor
    if (spec === undefined) throw new Error('no spec')
    expect(codes({ ...level, acceptor: { ...spec, alphabet: ['pink'] } })).toContain('ACCEPTOR_SPEC_MISMATCH')
    expect(acceptorContextOf(level)).toEqual({ alphabet: ['none', 'pink'], stage: 'explicit' })
    expect(acceptorContextOf({})).toBeUndefined()
    const tcs = testCasesOf(level)
    expect(tcs.map((tc) => [tc.id, tc.role, tc.world.width])).toEqual([
      ['w1', 'main', 3],
      ['w2', 'additional', 3],
    ])
  })

  it('evaluates blossom criteria with and without a kind', () => {
    const w = {
      ...world,
      blossoms: [
        { x: 1, y: 1 },
        { x: 2, y: 1, kind: 'white' as const },
      ],
    }
    expect(evaluateCriterion({ type: 'blossomAt', x: 2, y: 1, kind: 'white' }, w, true)).toBe(true)
    expect(evaluateCriterion({ type: 'blossomAt', x: 2, y: 1, kind: 'pink' }, w, true)).toBe(false)
    expect(evaluateCriterion({ type: 'blossomAt', x: 1, y: 1 }, w, true)).toBe(true)
    expect(evaluateCriterion({ type: 'noBlossomsRemaining', kind: 'white' }, w, true)).toBe(false)
    expect(
      evaluateCriterion(
        { type: 'noBlossomsRemaining', kind: 'white' },
        { ...w, blossoms: [{ x: 1, y: 1 }] },
        true,
      ),
    ).toBe(true)
    expect(
      evaluateCriterion({ type: 'noBlossomsRemaining' }, { ...w, blossoms: [{ x: 1, y: 1 }] }, true),
    ).toBe(false)
  })
})
