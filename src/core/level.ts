// Level validation and success criteria (level-and-project-model.md §2, PD-005, diagnostics §5).
import { normalizeAlphabet, wordKey, wordWorld, type AcceptorContext } from './acceptor'
import { NO_PROGRAM_RULES, type ProgramRules } from './automaton'
import { error, warning, type Diagnostic, type ValidationReport } from './diagnostics'
import { LIMITS } from './limits'
import {
  levelMode,
  type AcceptorSpec,
  type Level,
  type SuccessCriterion,
  type TestCase,
  type Word,
  type World,
} from './types'
import { containsCell, sameCell, validateWorld } from './world'

/** Evaluates one criterion on the final world. `haltedNormally` depends only on the run status. */
export function evaluateCriterion(
  criterion: SuccessCriterion,
  world: World,
  haltedNormally: boolean,
): boolean {
  switch (criterion.type) {
    case 'haltedNormally':
      return haltedNormally
    case 'noBlossomsRemaining':
      return !world.blossoms.some(
        (b) => criterion.kind === undefined || (b.kind ?? 'pink') === criterion.kind,
      )
    case 'pandaAt':
      return sameCell(world.panda, criterion)
    case 'pandaFacing':
      return world.panda.direction === criterion.direction
    case 'blossomAt':
      return world.blossoms.some(
        (b) =>
          sameCell(b, criterion) && (criterion.kind === undefined || (b.kind ?? 'pink') === criterion.kind),
      )
    case 'bonsaiAt':
      return containsCell(world.bonsais, criterion)
  }
}

function criterionKey(c: SuccessCriterion): string | undefined {
  if (c.type === 'pandaAt') return `pandaAt:${c.x},${c.y}`
  if (c.type === 'pandaFacing') return `pandaFacing:${c.direction}`
  return undefined
}

function testCaseDiagnostics(tc: TestCase): ValidationReport {
  const target = { kind: 'testCase', id: tc.id } as const
  const errors: Diagnostic[] = validateWorld(tc.world).map((d) => ({ ...d, target }))
  const warnings: Diagnostic[] = []
  const criteria = tc.successCriteria.all
  if (!criteria.some((c) => c.type === 'haltedNormally'))
    errors.push(error('MISSING_HALTED_NORMALLY', target))
  for (const [index, c] of criteria.entries()) {
    if ('x' in c && !(c.x >= 0 && c.y >= 0 && c.x < tc.world.width && c.y < tc.world.height)) {
      errors.push(error('CRITERION_OUT_OF_BOUNDS', target, { index, type: c.type, x: c.x, y: c.y }))
    }
  }
  if (
    !Number.isInteger(tc.maxSteps) ||
    tc.maxSteps < LIMITS.maxStepsMin ||
    tc.maxSteps > LIMITS.maxStepsMax
  ) {
    errors.push(
      error('LIMIT_EXCEEDED', target, { limit: 'maxSteps', actual: tc.maxSteps, max: LIMITS.maxStepsMax }),
    )
  }
  for (const type of ['pandaAt', 'pandaFacing'] as const) {
    const keys = new Set(criteria.filter((c) => c.type === type).map(criterionKey))
    if (keys.size > 1) warnings.push(warning('CONFLICTING_CRITERIA', target, { type }))
  }
  return { errors, warnings }
}

/** Step limit of a bed: one step per symbol, never reached (concept §3.3). */
export const BED_MAX_STEPS = LIMITS.wordLengthMax + 1

/** A word as a test world: its generated bed, judged by the verdict instead of criteria. */
export function wordTestCase(id: string, word: Word, main: boolean): TestCase {
  return {
    id,
    name: id,
    role: main ? 'main' : 'additional',
    required: true,
    visibility: 'visible',
    world: wordWorld(word),
    successCriteria: { all: [{ type: 'haltedNormally' }] },
    maxSteps: BED_MAX_STEPS,
  }
}

/**
 * The test worlds of a level. Acceptor levels have none in their file; their example words become
 * test worlds with generated beds, so selection, debugger and results work the same way.
 */
export function testCasesOf(level: Level): readonly TestCase[] {
  if (level.acceptor === undefined) return level.testCases
  return level.acceptor.words.map((w, i) => wordTestCase(w.id, w.word, i === 0))
}

/** Alphabet and help stage of an acceptor level; undefined for other levels. */
/** The rules a level sets for its programs (PD-011). */
export function programRulesOf(level: Pick<Level, 'maxActionsPerRule'>): ProgramRules {
  return level.maxActionsPerRule === undefined
    ? NO_PROGRAM_RULES
    : { maxActionsPerRule: level.maxActionsPerRule }
}

export function acceptorContextOf(level: Pick<Level, 'acceptor'>): AcceptorContext | undefined {
  const spec = level.acceptor
  return spec === undefined ? undefined : { alphabet: spec.alphabet, stage: spec.stage }
}

/** Example words of an acceptor level (PD-012, concept §4.1). */
function acceptorLevelDiagnostics(level: Level, spec: AcceptorSpec): ValidationReport {
  const levelTarget = { kind: 'level', id: level.id } as const
  const errors: Diagnostic[] = []
  const warnings: Diagnostic[] = []
  const alphabet = normalizeAlphabet(spec.alphabet)
  if (
    level.testCases.length > 0 ||
    !alphabet.includes('none') ||
    alphabet.length < 2 ||
    alphabet.length !== spec.alphabet.length
  ) {
    errors.push(error('ACCEPTOR_SPEC_MISMATCH', levelTarget))
  }
  if (spec.words.length > LIMITS.wordsMax) {
    errors.push(
      error('LIMIT_EXCEEDED', levelTarget, {
        limit: 'wordsMax',
        actual: spec.words.length,
        max: LIMITS.wordsMax,
      }),
    )
  }
  if (spec.words.length === 0) errors.push(error('NO_MAIN_TEST_CASE', levelTarget))
  const ids = new Set<string>()
  const words = new Set<string>()
  for (const entry of spec.words) {
    const target = { kind: 'word', id: entry.id } as const
    if (ids.has(entry.id)) errors.push(error('DUPLICATE_TEST_CASE_ID', target))
    ids.add(entry.id)
    const key = wordKey(entry.word)
    if (words.has(key)) errors.push(error('DUPLICATE_WORD', target))
    words.add(key)
    if (entry.word.length > LIMITS.wordLengthMax) {
      errors.push(
        error('LIMIT_EXCEEDED', target, {
          limit: 'wordLengthMax',
          actual: entry.word.length,
          max: LIMITS.wordLengthMax,
        }),
      )
    }
    if (entry.word.some((s) => !alphabet.includes(s)))
      errors.push(error('WORD_SYMBOL_NOT_IN_ALPHABET', target))
  }
  if (spec.words.length > 0 && !spec.words.some((w) => w.expected === 'accept'))
    warnings.push(warning('NO_POSITIVE_EXAMPLE', levelTarget))
  if (spec.words.length > 0 && !spec.words.some((w) => w.expected === 'reject'))
    warnings.push(warning('NO_NEGATIVE_EXAMPLE', levelTarget))
  return { errors, warnings }
}

export function validateLevel(level: Level): ValidationReport {
  const levelTarget = { kind: 'level', id: level.id } as const
  const acceptor = levelMode(level) === 'acceptor'
  if (acceptor !== (level.acceptor !== undefined)) {
    return { errors: [error('ACCEPTOR_SPEC_MISMATCH', levelTarget)], warnings: [] }
  }
  if (level.acceptor !== undefined) return acceptorLevelDiagnostics(level, level.acceptor)
  const errors: Diagnostic[] = []
  const warnings: Diagnostic[] = []
  const tcs = level.testCases
  if (tcs.length > LIMITS.testCasesMax) {
    errors.push(
      error('LIMIT_EXCEEDED', levelTarget, {
        limit: 'testCasesMax',
        actual: tcs.length,
        max: LIMITS.testCasesMax,
      }),
    )
  }
  const mains = tcs.filter((tc) => tc.role === 'main')
  if (mains.length === 0) errors.push(error('NO_MAIN_TEST_CASE', levelTarget))
  if (mains.length > 1) errors.push(error('MULTIPLE_MAIN_TEST_CASES', levelTarget, { count: mains.length }))
  for (const main of mains) {
    if (!main.required) errors.push(error('MAIN_TEST_CASE_NOT_REQUIRED', { kind: 'testCase', id: main.id }))
  }
  const ids = new Set<string>()
  for (const tc of tcs) {
    if (ids.has(tc.id)) errors.push(error('DUPLICATE_TEST_CASE_ID', { kind: 'testCase', id: tc.id }))
    ids.add(tc.id)
    const report = testCaseDiagnostics(tc)
    errors.push(...report.errors)
    warnings.push(...report.warnings)
  }
  return { errors, warnings }
}
