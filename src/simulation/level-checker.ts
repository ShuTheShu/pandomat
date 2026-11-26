// Checks one automaton against all test worlds of a level (PD-002, PD-003, PD-004, diagnostics §8).
import { wordsUpTo, wordWorld, type AcceptorContext } from '../core/acceptor'
import { isAcceptor, openCasesOf, validateAutomaton } from '../core/automaton'

export { openCasesOf }
import { error, type Diagnostic } from '../core/diagnostics'
import {
  acceptorContextOf,
  evaluateCriterion,
  levelRequirements,
  programRulesOf,
  validateLevel,
} from '../core/level'
import { LIMITS } from '../core/limits'
import {
  levelMode,
  type Automaton,
  type Level,
  type SuccessCriterion,
  type TestCase,
  type Verdict,
  type Word,
  type WordEntry,
  type World,
} from '../core/types'
import type { HaltReason } from './acceptor-run'
import { runToCompletion } from './headless'

export type TestCaseOutcome = 'pass' | 'fail' | 'error' | 'stepLimitExceeded' | 'cancelled'

export interface FailedCriterion {
  readonly index: number
  readonly type: SuccessCriterion['type']
}

export interface TestCaseResult {
  readonly testCaseId: string
  readonly required: boolean
  readonly outcome: TestCaseOutcome
  readonly steps: number
  readonly finalStateId: string
  readonly finalWorld: World
  readonly failedCriteria: readonly FailedCriterion[]
  readonly diagnostic?: Diagnostic
  /** Acceptor levels: expected and actual verdict of an example word (PD-012). */
  readonly expectedVerdict?: Verdict
  readonly verdict?: Verdict
  readonly haltReason?: HaltReason
}

export interface LevelCheckResult {
  readonly levelId: string
  readonly levelRevision: number
  readonly results: readonly TestCaseResult[]
  /**
   * True only if every required test world passed (PD-004); for acceptor levels in help stages 1-3
   * additionally no case may be open (`openCases`).
   */
  readonly completed: boolean
  /** Acceptors: missing rules and undecided ends of word that still block completion. */
  readonly openCases?: readonly Diagnostic[]
  /** Broken locks and too many states (PD-034): they block completion, not runs. */
  readonly openItems?: readonly Diagnostic[]
}

export interface CheckOptions {
  /** The learner's start snapshot of a „Baue weiter“ level (ADR-097); default: the level's own. */
  readonly start?: Automaton
}

export type LevelCheck =
  | { readonly ok: true; readonly check: LevelCheckResult }
  | { readonly ok: false; readonly errors: readonly Diagnostic[] }

/** Runs one test world on its own snapshot with the unchanged automaton. */
export function checkTestCase(automaton: Automaton, testCase: TestCase): TestCaseResult {
  const run = runToCompletion(automaton, testCase.world, testCase.maxSteps)
  const base = {
    testCaseId: testCase.id,
    required: testCase.required,
    steps: run.steps,
    finalStateId: run.stateId,
    finalWorld: run.world,
  }
  if (run.status === 'error')
    return { ...base, outcome: 'error', failedCriteria: [], diagnostic: run.diagnostic }
  if (run.status === 'stepLimitExceeded') return { ...base, outcome: 'stepLimitExceeded', failedCriteria: [] }
  const failedCriteria = testCase.successCriteria.all
    .map((criterion, index) => ({ criterion, index }))
    .filter(({ criterion }) => !evaluateCriterion(criterion, run.world, true))
    .map(({ criterion, index }) => ({ index, type: criterion.type }))
  return { ...base, outcome: failedCriteria.length === 0 ? 'pass' : 'fail', failedCriteria }
}

/**
 * Result of a direct-control attempt (ADR-035): the learner steered the panda and pressed "Fertig",
 * which counts as a normal halt; the criteria are evaluated on the steered world.
 */
export function checkDirectAttempt(testCase: TestCase, world: World, steps: number): TestCaseResult {
  const failedCriteria = testCase.successCriteria.all
    .map((criterion, index) => ({ criterion, index }))
    .filter(({ criterion }) => !evaluateCriterion(criterion, world, true))
    .map(({ criterion, index }) => ({ index, type: criterion.type }))
  return {
    testCaseId: testCase.id,
    required: testCase.required,
    outcome: failedCriteria.length === 0 ? 'pass' : 'fail',
    steps,
    finalStateId: 'STOP',
    finalWorld: world,
    failedCriteria,
  }
}

/** Highest step count of an acceptor run: one step per symbol. */
export const ACCEPTOR_MAX_STEPS = LIMITS.wordLengthMax + 1

/** Runs one example word on its generated bed and compares the verdict (concept §4.1). */
export function checkWord(automaton: Automaton, entry: WordEntry, context: AcceptorContext): TestCaseResult {
  const run = runToCompletion(automaton, wordWorld(entry.word), ACCEPTOR_MAX_STEPS, context)
  const base = {
    testCaseId: entry.id,
    required: true,
    steps: run.steps,
    finalStateId: run.stateId,
    finalWorld: run.world,
    failedCriteria: [],
    expectedVerdict: entry.expected,
  }
  if (run.status === 'error') return { ...base, outcome: 'error', diagnostic: run.diagnostic }
  if (run.status === 'stepLimitExceeded' || run.verdict === undefined) {
    return { ...base, outcome: 'stepLimitExceeded' }
  }
  return {
    ...base,
    outcome: run.verdict === entry.expected ? 'pass' : 'fail',
    verdict: run.verdict,
    ...(run.haltReason === undefined ? {} : { haltReason: run.haltReason }),
  }
}

/** Verdict of the automaton for every short word ("Was dein Automat sagt", concept §4.3). */
export function languageSample(
  automaton: Automaton,
  context: AcceptorContext,
  maxLength: number,
): { readonly word: Word; readonly verdict?: Verdict }[] {
  return wordsUpTo(context.alphabet, maxLength).map((word) => {
    const run = runToCompletion(automaton, wordWorld(word), ACCEPTOR_MAX_STEPS, context)
    return run.status === 'haltedNormally' && run.verdict !== undefined
      ? { word, verdict: run.verdict }
      : { word }
  })
}

/**
 * Validates level and automaton, then checks all test worlds in their defined order. Build levels
 * only: predict and distinguish levels are checked by `checkPrediction` and `checkDistinguish`.
 */
export function checkLevel(level: Level, automaton: Automaton, options: CheckOptions = {}): LevelCheck {
  const context = acceptorContextOf(level)
  const kindMismatch = (levelMode(level) === 'acceptor') !== isAcceptor(automaton)
  const errors = [
    ...validateLevel(level).errors,
    ...(kindMismatch ? [error('AUTOMATON_KIND_MISMATCH', { kind: 'automaton' })] : []),
    ...validateAutomaton(automaton, context, programRulesOf(level)).errors,
  ]
  if (errors.length > 0) return { ok: false, errors }
  const openItems = levelRequirements(level, automaton, options.start)
  const requirements = openItems.length === 0 ? {} : { openItems }
  if (context !== undefined && level.acceptor !== undefined) {
    const results = level.acceptor.words.map((w) => checkWord(automaton, w, context))
    const openCases = openCasesOf(automaton, context)
    return {
      ok: true,
      check: {
        levelId: level.id,
        levelRevision: level.revision,
        results,
        completed:
          results.every((r) => r.outcome === 'pass') && openCases.length === 0 && openItems.length === 0,
        openCases,
        ...requirements,
      },
    }
  }
  const results = level.testCases.map((tc) => checkTestCase(automaton, tc))
  return {
    ok: true,
    check: {
      levelId: level.id,
      levelRevision: level.revision,
      results,
      completed: results.every((r) => !r.required || r.outcome === 'pass') && openItems.length === 0,
      ...requirements,
    },
  }
}
