// Checks one automaton against all test worlds of a level (PD-002, PD-003, PD-004, diagnostics §8).
import { validateAutomaton } from '../core/automaton'
import type { Diagnostic } from '../core/diagnostics'
import { evaluateCriterion, validateLevel } from '../core/level'
import type { Automaton, Level, SuccessCriterion, TestCase, World } from '../core/types'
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
}

export interface LevelCheckResult {
  readonly levelId: string
  readonly levelRevision: number
  readonly results: readonly TestCaseResult[]
  /** True only if every required test world passed (PD-004). */
  readonly completed: boolean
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

/** Validates level and automaton, then checks all test worlds in their defined order. */
export function checkLevel(level: Level, automaton: Automaton): LevelCheck {
  const errors = [...validateLevel(level).errors, ...validateAutomaton(automaton).errors]
  if (errors.length > 0) return { ok: false, errors }
  const results = level.testCases.map((tc) => checkTestCase(automaton, tc))
  return {
    ok: true,
    check: {
      levelId: level.id,
      levelRevision: level.revision,
      results,
      completed: results.every((r) => !r.required || r.outcome === 'pass'),
    },
  }
}
