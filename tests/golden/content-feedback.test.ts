// Content rules from tester feedback (round of 2026-11-26, items #14 to #26): every new concept is
// needed by the task that introduces it, a level cannot be solved by copying an easier solution,
// and turning comes back between „Kehrtwende“ and „Um den Felsen herum“. Each check replays a
// program a learner could plausibly try with the real engine.
import { describe, expect, it } from 'vitest'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import type { Automaton, Level } from '../../src/core/types'
import { checkLevel } from '../../src/simulation/level-checker'
import { referenceSolutions } from './fixtures'

function level(id: string): Level {
  const found = BUILTIN_LEVELS.find((l) => l.id === id)
  if (found === undefined) throw new Error(`missing ${id}`)
  return found
}

function reference(id: string): Automaton {
  const l = level(id)
  const found = referenceSolutions().find((s) => s.levelId === id && s.revision === l.revision)
  if (found === undefined) throw new Error(`no reference for ${id}`)
  return found.automaton
}

/** True when the program completes the level (runs, passes every required world, no open item). */
function solves(id: string, automaton: Automaton): boolean {
  const result = checkLevel(level(id), automaton)
  return result.ok && result.check.completed
}

/** The diagnostic codes that stop the program from running in the level, if any. */
function startErrors(id: string, automaton: Automaton): string[] {
  const result = checkLevel(level(id), automaton)
  return result.ok ? [] : result.errors.map((e) => e.code)
}

/** One state that walks until it stands on a blossom (the old L19 solution). */
const walkToBlossom: Automaton = {
  startStateId: 'S0',
  states: [{ id: 'S0', name: 'Schieben', selectedSensors: ['onBlossom'] }],
  transitions: [
    { id: 't1', from: 'S0', to: 'S0', conditions: { onBlossom: false }, actions: ['move'] },
    { id: 't2', from: 'S0', to: 'STOP', conditions: { onBlossom: true }, actions: [] },
  ],
}

describe('#19 „Bis zur Blüte schieben“ is no longer a copy of „Eine Blüte aufnehmen“', () => {
  it('walking to the blossom is not enough; the reference turns around with two sensors', () => {
    expect(solves('L19-bis-zur-bluete-schieben', walkToBlossom)).toBe(false)
    const ref = reference('L19-bis-zur-bluete-schieben')
    expect(ref.states.flatMap((s) => s.selectedSensors).sort()).toEqual(['onBlossom', 'rockFront'])
    expect(ref.transitions.flatMap((t) => t.actions)).toContain('turnLeft')
    expect(level('L19-bis-zur-bluete-schieben').metadata.difficulty).toBe(2)
  })
})

describe('#20 „Die versteckte Blüte“ needs „Bonsai vorne“', () => {
  it('the solution with „Auf Blüte“ does not even start', () => {
    const copy: Automaton = {
      ...walkToBlossom,
      transitions: walkToBlossom.transitions.map((t) =>
        t.id === 't2' ? { ...t, actions: ['pickBlossom'] } : t,
      ),
    }
    expect(startErrors('L20-versteckte-bluete', copy)).toEqual(['SENSOR_NOT_AVAILABLE'])
    expect(solves('L20-versteckte-bluete', reference('L20-versteckte-bluete'))).toBe(true)
  })
})
