// Level validation and success criteria (level-and-project-model.md §2, PD-005, diagnostics §5).
import { error, warning, type Diagnostic, type ValidationReport } from './diagnostics'
import { LIMITS } from './limits'
import type { Level, SuccessCriterion, TestCase, World } from './types'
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
      return world.blossoms.length === 0
    case 'pandaAt':
      return sameCell(world.panda, criterion)
    case 'pandaFacing':
      return world.panda.direction === criterion.direction
    case 'blossomAt':
      return containsCell(world.blossoms, criterion)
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

export function validateLevel(level: Level): ValidationReport {
  const levelTarget = { kind: 'level', id: level.id } as const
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
