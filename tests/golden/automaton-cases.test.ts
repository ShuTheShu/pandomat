// fixtures/golden/automaton-cases.json: validation and complete runs
// (diagnostics-and-run-status.md §3/§7, PD-005, PD-006).
import { describe, expect, it } from 'vitest'
import { validateAutomaton } from '../../src/core/automaton'
import { canonicalJson, canonicalWorld } from '../../src/core/canonical'
import { codesOf } from '../../src/core/diagnostics'
import { runToCompletion } from '../../src/simulation/headless'
import { createRun, stepForward, type Run } from '../../src/simulation/run'
import { automatonCases } from './fixtures'

const cases = automatonCases()
const validation = cases.filter((c) => c.category === 'validation')
const runs = cases.filter((c) => c.category === 'run')

describe('automaton golden cases – validation', () => {
  it.each(validation.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const report = validateAutomaton(c.automaton, undefined, c.rules)
    expect(codesOf(report.errors)).toEqual([...(c.expected.errors ?? [])].sort())
    expect(codesOf(report.warnings)).toEqual([...(c.expected.warnings ?? [])].sort())
  })
})

describe('automaton golden cases – runs', () => {
  it.each(runs.map((c) => [c.id, c] as const))('%s (headless)', (_id, c) => {
    if (c.world === undefined || c.maxSteps === undefined || c.expected.world === undefined) {
      throw new Error(`run case ${c.id} is incomplete`)
    }
    expect(validateAutomaton(c.automaton).errors).toEqual([])
    const result = runToCompletion(c.automaton, c.world, c.maxSteps)
    expect(result.status).toBe(c.expected.status)
    expect(result.steps).toBe(c.expected.steps)
    expect(result.stateId).toBe(c.expected.stateId)
    expect(canonicalJson(canonicalWorld(result.world))).toBe(canonicalJson(canonicalWorld(c.expected.world)))
    if (result.status === 'error') {
      expect(result.diagnostic.code).toBe(c.expected.errorCode)
      expect(result.diagnostic.params.step).toBe(c.expected.errorStep)
      if (c.expected.errorActionIndex !== undefined) {
        expect(result.diagnostic.params.actionIndex).toBe(c.expected.errorActionIndex)
      }
    }
  })

  it.each(runs.map((c) => [c.id, c] as const))('%s (interactive run reaches the same end)', (_id, c) => {
    if (c.world === undefined || c.maxSteps === undefined || c.expected.world === undefined) {
      throw new Error(`run case ${c.id} is incomplete`)
    }
    const created = createRun({ automaton: c.automaton, initialWorld: c.world, maxSteps: c.maxSteps })
    if (!created.ok) throw new Error(`createRun failed: ${JSON.stringify(created.errors)}`)
    let run: Run = created.run
    for (
      let i = 0;
      i <= c.maxSteps && !['haltedNormally', 'error', 'stepLimitExceeded'].includes(run.snapshot.status);
      i++
    ) {
      run = stepForward(run)
    }
    expect(run.snapshot.status).toBe(c.expected.status)
    expect(run.snapshot.step).toBe(c.expected.steps)
    expect(run.snapshot.stateId).toBe(c.expected.stateId)
    expect(canonicalJson(canonicalWorld(run.snapshot.world))).toBe(
      canonicalJson(canonicalWorld(c.expected.world)),
    )
    expect(run.snapshot.diagnostic?.code).toBe(c.expected.errorCode)
  })
})
