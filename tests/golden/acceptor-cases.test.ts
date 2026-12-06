// fixtures/golden/acceptor-cases.json: acceptor runs per level rule and acceptor validation
// (PD-012, PD-076); the stored `stage` is read with `trapOfStage` (ADR-133).
// tools/validate_bundle.py checks the same cases with its own implementation.
import { describe, expect, it } from 'vitest'
import { trapOfStage, wordWorld } from '../../src/core/acceptor'
import { validateAutomaton } from '../../src/core/automaton'
import { codesOf } from '../../src/core/diagnostics'
import { runToCompletion } from '../../src/simulation/headless'
import { ACCEPTOR_MAX_STEPS } from '../../src/simulation/level-checker'
import { acceptorCases } from './fixtures'

const cases = acceptorCases()

describe('acceptor golden cases', () => {
  it.each(cases.filter((c) => c.category === 'validation').map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const report = validateAutomaton(c.automaton, { alphabet: c.alphabet, trap: trapOfStage(c.stage) })
    expect(codesOf(report.errors)).toEqual([...(c.expected.errors ?? [])].sort())
    expect(codesOf(report.warnings)).toEqual([...(c.expected.warnings ?? [])].sort())
  })

  it.each(cases.filter((c) => c.category === 'run').map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const context = { alphabet: c.alphabet, trap: trapOfStage(c.stage) }
    expect(validateAutomaton(c.automaton, context).errors).toEqual([])
    const result = runToCompletion(c.automaton, wordWorld(c.word ?? []), ACCEPTOR_MAX_STEPS, context)
    expect(result.steps).toBe(c.expected.steps)
    if (c.expected.errorCode !== undefined) {
      expect(result.status).toBe('error')
      if (result.status === 'error') expect(result.diagnostic.code).toBe(c.expected.errorCode)
    } else {
      expect(result).toMatchObject({
        status: 'haltedNormally',
        verdict: c.expected.verdict,
        haltReason: c.expected.haltReason,
      })
    }
  })
})
