import { describe, expect, it } from 'vitest'
import { codesOf } from './diagnostics'
import {
  acceptorContextOf,
  evaluateCriterion,
  levelRequirements,
  programRulesOf,
  QUESTIONS_MAX,
  testCasesOf,
  validateLevel,
} from './level'
import { wordsUpTo } from './acceptor'
import { parsePatternText, patternAutomaton } from './pattern'
import type { Automaton, Level, TestCase, WordEntry, World } from './types'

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
  format: 'pandomat-level',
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
    expect(evaluateCriterion({ type: 'noBlossomAt', x: 0, y: 0 }, world, true)).toBe(false)
    expect(evaluateCriterion({ type: 'noBlossomAt', x: 1, y: 0 }, world, true)).toBe(true)
  })

  it('„noBlossomAt“ forbids bamboo of every kind on its square (ADR-149)', () => {
    const golden: World = { ...world, blossoms: [{ x: 2, y: 0, kind: 'white' }] }
    expect(evaluateCriterion({ type: 'noBlossomAt', x: 2, y: 0 }, golden, true)).toBe(false)
    expect(evaluateCriterion({ type: 'noBlossomAt', x: 0, y: 0 }, golden, true)).toBe(true)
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

  it('warns when one square should have bamboo and no bamboo (ADR-149)', () => {
    const goals = (x: number) =>
      testCase({
        successCriteria: {
          all: [
            { type: 'haltedNormally' },
            { type: 'blossomAt', x: 1, y: 1 },
            { type: 'noBlossomAt', x, y: 1 },
          ],
        },
      })
    expect(validateLevel(level([goals(2)])).warnings).toEqual([])
    const report = validateLevel(level([goals(1)]))
    expect(report.errors).toEqual([])
    expect(report.warnings.map((w) => [w.code, w.params.type])).toEqual([
      ['CONFLICTING_CRITERIA', 'noBlossomAt'],
    ])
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
    format: 'pandomat-level',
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
    expect(acceptorContextOf(level)).toEqual({ alphabet: ['none', 'pink'], trap: 'required' })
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

  it('counts a blossom without a kind as pink at its cell', () => {
    const w = { ...world, blossoms: [{ x: 1, y: 1 }] }
    expect(evaluateCriterion({ type: 'blossomAt', x: 1, y: 1, kind: 'pink' }, w, true)).toBe(true)
    expect(evaluateCriterion({ type: 'blossomAt', x: 1, y: 1, kind: 'white' }, w, true)).toBe(false)
  })
})

describe('rules and requirements of further task types (PD-011, PD-034, ADR-101)', () => {
  const program: Automaton = {
    startStateId: 'S0',
    states: [
      { id: 'S0', name: 'A', selectedSensors: [] },
      { id: 'S1', name: 'B', selectedSensors: [] },
    ],
    transitions: [
      { id: 't1', from: 'S0', to: 'S1', conditions: {}, actions: ['move'] },
      { id: 't2', from: 'S1', to: 'STOP', conditions: {}, actions: [] },
    ],
  }
  const parts = (l: Level) =>
    validateLevel(l)
      .errors.filter((d) => d.code === 'TASK_SPEC_MISMATCH')
      .map((d) => d.params.part)

  it('passes only the program rules a level sets', () => {
    expect(programRulesOf({})).toEqual({})
    expect(programRulesOf({ maxActionsPerRule: 1 })).toEqual({ maxActionsPerRule: 1 })
    expect(programRulesOf({ allowedSensors: ['rockFront'] })).toEqual({ sensors: ['rockFront'] })
    expect(programRulesOf({ maxActionsPerRule: 2, allowedSensors: [] })).toEqual({
      maxActionsPerRule: 2,
      sensors: [],
    })
  })

  it('needs 1 to 10 questions in a predict level', () => {
    const question = (i: number) => ({ id: `q${String(i)}`, kind: 'steps' as const, testCaseId: 'main' })
    const predict = (count: number): Level => ({
      ...level([testCase()]),
      task: { type: 'predict', program, questions: Array.from({ length: count }, (_, i) => question(i)) },
    })
    expect(parts(predict(1))).toEqual([])
    expect(parts(predict(QUESTIONS_MAX))).toEqual([])
    expect(parts(predict(0))).toEqual(['questions'])
    expect(parts(predict(QUESTIONS_MAX + 1))).toEqual(['questions'])
  })

  it('rejects a state limit outside 1 to 50 in a level file', () => {
    const fix = (maxStates: number): Level => ({
      ...level([testCase()]),
      start: { purpose: 'fix', automaton: program },
      maxStates,
    })
    expect(parts(fix(1))).toEqual([])
    expect(parts(fix(50))).toEqual([])
    expect(parts(fix(0))).toEqual(['maxStates'])
    expect(parts(fix(51))).toEqual(['maxStates'])
    expect(parts(fix(1.5))).toEqual(['maxStates'])
  })

  it('reports an acceptor-mode level without its specification once, not again as a task mismatch', () => {
    const acceptor: Automaton = {
      kind: 'acceptor',
      startStateId: 's',
      states: [{ id: 's', name: 's', selectedSensors: ['blossomKind'], accepting: true }],
      transitions: [{ id: 't', from: 's', to: 's', conditions: { blossomKind: 'any' }, actions: ['move'] }],
    }
    const broken: Level = {
      ...level([]),
      mode: 'acceptor',
      task: { type: 'distinguish', programs: [acceptor, acceptor], names: ['A', 'B'] },
    }
    expect(codesOf(validateLevel(broken).errors)).toEqual(['ACCEPTOR_SPEC_MISMATCH'])
  })

  it('blocks completion with more states than allowed, not with exactly the limit', () => {
    const limited: Level = { ...level([testCase()]), maxStates: 2 }
    expect(levelRequirements(limited, program)).toEqual([])
    const three: Automaton = {
      ...program,
      states: [...program.states, { id: 'S2', name: 'C', selectedSensors: [] }],
    }
    expect(levelRequirements(limited, three)).toEqual([
      {
        code: 'TOO_MANY_STATES',
        severity: 'error',
        target: { kind: 'automaton' },
        params: { actual: 3, max: 2 },
      },
    ])
    expect(levelRequirements(level([testCase()]), three)).toEqual([])
  })

  it("checks locks against the learner's start snapshot if given, else against the level's start", () => {
    const fix: Level = {
      ...level([testCase()]),
      start: { purpose: 'fix', automaton: program },
      locks: { lockedRules: ['t1'] },
    }
    const changed: Automaton = {
      ...program,
      transitions: [{ ...program.transitions[0]!, actions: ['turnLeft'] }, program.transitions[1]!],
    }
    expect(codesOf(levelRequirements(fix, changed))).toEqual(['LOCKED_PART_CHANGED'])
    // A „Baue weiter“ learner starts from their own earlier program: that one counts.
    expect(levelRequirements(fix, changed, changed)).toEqual([])
    // Without a start program there is nothing to lock against.
    expect(levelRequirements({ ...level([testCase()]), locks: { lockedRules: ['t1'] } }, changed)).toEqual([])
  })
})

describe('pattern levels (PD-081)', () => {
  const words: readonly WordEntry[] = [
    { id: 'w1', word: ['pink', 'none'], expected: 'accept' },
    { id: 'w2', word: ['pink'], expected: 'reject' },
  ]
  const base = (acceptor: Partial<NonNullable<Level['acceptor']>>, task?: Level['task']): Level => ({
    format: 'pandomat-level',
    schemaVersion: 1,
    id: 'pat',
    revision: 1,
    mode: 'acceptor',
    metadata: { title: 'P', description: '', difficulty: 3 },
    testCases: [],
    acceptor: {
      alphabet: ['none', 'pink'],
      stage: 'classic',
      nondeterminism: 'nextStates',
      words,
      ...acceptor,
    },
    ...(task === undefined ? {} : { task }),
  })
  const parts = (level: Level) =>
    validateLevel(level).errors.map((d) => `${d.code}:${String(d.params.part ?? '')}`)
  const program = (text: string): Automaton => {
    const parsed = parsePatternText(text)
    if (!parsed.ok) throw new Error(text)
    return patternAutomaton(parsed.node)
  }

  it('„Muster schreiben“: the reference parses, says what the words say and needs several next states', () => {
    expect(parts(base({ writePattern: '(BL)*' }))).toEqual([])
    expect(parts(base({ writePattern: 'B|' }))).toEqual(['TASK_SPEC_MISMATCH:writePattern'])
    expect(parts(base({ writePattern: 'B*' }))).toEqual(['TASK_SPEC_MISMATCH:writePattern.words'])
    expect(parts(base({ writePattern: '(BL)*', nondeterminism: 'jumps' }))).toEqual([
      'TASK_SPEC_MISMATCH:writePattern.rules',
    ])
    expect(parts(base({ writePattern: 'BW' }))).toEqual(['TASK_SPEC_MISMATCH:writePattern'])
  })

  it('a pattern beside the task: the words say what it says, only in build levels', () => {
    expect(parts(base({ givenPattern: 'BL' }))).toEqual([])
    expect(parts(base({ givenPattern: 'B' }))).toEqual(['TASK_SPEC_MISMATCH:givenPattern.words'])
    const predict = base(
      { givenPattern: 'BL' },
      {
        type: 'predict',
        program: program('BL'),
        questions: [{ id: 'q', kind: 'verdict', testCaseId: 'w1' }],
      },
    )
    expect(parts(predict)).toContain('TASK_SPEC_MISMATCH:givenPattern')
  })

  it('„Passt das Wort?“: the program is exactly the position automaton of the pattern', () => {
    const question = [{ id: 'q', kind: 'verdict', testCaseId: 'w1' }] as const
    expect(
      parts(base({}, { type: 'predict', pattern: 'BL', program: program('BL'), questions: question })),
    ).toEqual([])
    // State names may be translated.
    const named = {
      ...program('BL'),
      states: program('BL').states.map((s) => ({ ...s, name: `x${s.name}` })),
    }
    expect(parts(base({}, { type: 'predict', pattern: 'BL', program: named, questions: question }))).toEqual(
      [],
    )
    expect(
      parts(base({}, { type: 'predict', pattern: 'BL', program: program('BL*'), questions: question })),
    ).toEqual(['TASK_SPEC_MISMATCH:pattern'])
  })

  it('„Gleich oder verschieden?“ with two patterns: each program is its pattern', () => {
    const task = (second: string): Level['task'] => ({
      type: 'distinguish',
      programs: [program('(B|L)*'), program(second)],
      names: ['Mia', 'Ben'],
      patterns: ['(B|L)*', '(B*L*)*'],
    })
    expect(parts(base({ words: [] }, task('(B*L*)*')))).toEqual([])
    expect(parts(base({ words: [] }, task('B*')))).toEqual(['TASK_SPEC_MISMATCH:patterns'])
  })
})
