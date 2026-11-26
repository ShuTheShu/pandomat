// Content rules from tester feedback (round of 2026-11-26, items #14 to #26): every new concept is
// needed by the task that introduces it, a level cannot be solved by copying an easier solution,
// and turning comes back between „Kehrtwende“ and „Um den Felsen herum“. Each check replays a
// program a learner could plausibly try with the real engine.
import { describe, expect, it } from 'vitest'
import { pathEntries } from '../../src/content/learn-path'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import { testCasesOf } from '../../src/core/level'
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

describe('#14 several test worlds only after „Testwelt“ is introduced', () => {
  const order = pathEntries()
  const intro = order.findIndex((e) => e.concepts?.includes('testwelt'))

  it('every level before the introduction shows one world; the introducing level needs several', () => {
    expect(intro).toBeGreaterThan(0)
    for (const entry of order.slice(0, intro))
      expect(testCasesOf(level(entry.levelId)), entry.levelId).toHaveLength(1)
    const introducing = level(order[intro]?.levelId ?? '')
    expect(introducing.testCases.length).toBeGreaterThan(1)
    expect(introducing.guide?.mode).toBe('tutorial')
  })

  it('the worlds of the introducing level differ where it matters: counting steps does not pass', () => {
    const id = order[intro]?.levelId ?? ''
    // Walk exactly as far as the main world needs, without a sensor.
    const counted = (moves: number): Automaton => ({
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'Zählen', selectedSensors: [] }],
      transitions: [{ id: 't1', from: 'S0', to: 'STOP', conditions: {}, actions: Array(moves).fill('move') }],
    })
    for (let moves = 0; moves <= 10; moves++)
      expect(solves(id, counted(moves)), `${String(moves)} moves`).toBe(false)
    expect(solves(id, reference(id))).toBe(true)
  })
})

describe('#24 „egal“ and the debugger are needed in „Die Blüte am Felsen“', () => {
  const id = 'L03-zwei-blueten'

  it('the given program passes the main world but finds no rule on the blossom before the rock', () => {
    const start = level(id).start
    expect(start?.purpose).toBe('fix')
    if (start === undefined) throw new Error('no start program')
    const result = checkLevel(level(id), start.automaton)
    if (!result.ok) throw new Error('the start program must run')
    const byWorld = new Map(result.check.results.map((r) => [r.testCaseId, r]))
    expect(byWorld.get('main')?.outcome).toBe('pass')
    const failing = result.check.results.find((r) => r.outcome !== 'pass')
    expect(failing?.testCaseId).toBe('variant-1')
    expect(failing?.diagnostic?.code).toBe('NO_MATCHING_TRANSITION')
  })

  it('setting one condition to „egal“ repairs it; the reference does exactly that', () => {
    const start = level(id).start?.automaton
    if (start === undefined) throw new Error('no start program')
    const fixed: Automaton = {
      ...start,
      transitions: start.transitions.map((t, i) =>
        i === 0 ? { ...t, conditions: { ...t.conditions, rockFront: 'any' } } : t,
      ),
    }
    expect(solves(id, fixed)).toBe(true)
    expect(reference(id).transitions.some((t) => Object.values(t.conditions).includes('any'))).toBe(true)
  })
})
