// REF-01/REF-02/REF-04 (PD-003, ADR-017): every built-in level's reference automaton passes all
// required test worlds unchanged with the real core engine; a broken solution fails and names
// level and test world.
import { describe, expect, it } from 'vitest'
import type { Automaton, Level } from '../../src/core/types'
import { checkLevel } from '../../src/simulation/level-checker'
import { referenceSolutions, seedLevels } from './fixtures'

const levels = seedLevels()
const solutions = referenceSolutions()

function referenceFor(level: Level): Automaton {
  const solution = solutions.find((s) => s.levelId === level.id && s.revision === level.revision)
  if (solution === undefined) throw new Error(`no reference automaton for ${level.id} r${level.revision}`)
  return solution.automaton
}

/** Human-readable failures, e.g. "L01-vor-dem-felsen/main: fail". */
function failures(level: Level, automaton: Automaton): string[] {
  const result = checkLevel(level, automaton)
  if (!result.ok) return result.errors.map((e) => `${level.id}: ${e.code}`)
  return result.check.results
    .filter((r) => r.required && r.outcome !== 'pass')
    .map((r) => `${level.id}/${r.testCaseId}: ${r.outcome}`)
}

describe('REF-01 built-in levels are solvable by their reference automata', () => {
  it('provides at least six levels, each with a reference automaton for its revision', () => {
    expect(levels.length).toBeGreaterThanOrEqual(6)
    for (const level of levels) expect(() => referenceFor(level)).not.toThrow()
  })

  it.each(levels.map((l) => [l.id, l] as const))('%s passes all required test worlds', (_id, level) => {
    const result = checkLevel(level, referenceFor(level))
    expect(failures(level, referenceFor(level))).toEqual([])
    expect(result.ok && result.check.completed).toBe(true)
  })
})

describe('REF-02/REF-04 broken solutions fail and name level and test world', () => {
  it('a reference with removed transitions fails with a runtime error in a named world', () => {
    const level = levels[0]
    if (level === undefined) throw new Error('no seed levels')
    const broken: Automaton = {
      ...referenceFor(level),
      transitions: referenceFor(level).transitions.slice(1),
    }
    const messages = failures(level, broken)
    expect(messages.length).toBeGreaterThan(0)
    expect(messages.every((m) => m.startsWith(`${level.id}/`))).toBe(true)
    const result = checkLevel(level, broken)
    expect(result.ok && result.check.completed).toBe(false)
  })

  it('a solution that never stops ends at the step limit without success (REF-03)', () => {
    const level = levels[0]
    if (level === undefined) throw new Error('no seed levels')
    const spinning: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'Drehen', selectedSensors: [] }],
      transitions: [{ id: 't1', from: 'S0', to: 'S0', conditions: {}, actions: ['turnLeft'] }],
    }
    const result = checkLevel(level, spinning)
    if (!result.ok) throw new Error('unexpected validation failure')
    expect(result.check.results.map((r) => r.outcome)).toEqual(level.testCases.map(() => 'stepLimitExceeded'))
    expect(result.check.completed).toBe(false)
  })
})
