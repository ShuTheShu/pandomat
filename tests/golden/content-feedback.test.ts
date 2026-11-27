// Content rules from tester feedback (round of 2026-11-26, items #14 to #26): every new concept is
// needed by the task that introduces it, a level cannot be solved by copying an easier solution,
// and turning comes back between „Kehrtwende“ and „Um den Felsen herum“. Each check replays a
// program a learner could plausibly try with the real engine.
import { describe, expect, it } from 'vitest'
import { pathEntries } from '../../src/content/learn-path'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import { testCasesOf } from '../../src/core/level'
import { setRuleCondition } from '../../src/core/rule-cases'
import { readSensors } from '../../src/core/sensors'
import { SENSORS, type Automaton, type Level } from '../../src/core/types'
import { checkLevel } from '../../src/simulation/level-checker'
import { sensorsAvailableAt } from '../../src/state/learn-path'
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

describe('#19 „Bis zum Bambus schieben“ is no longer a copy of „Einen Bambus ernten“', () => {
  it('walking to the blossom is not enough; the reference turns around with two sensors', () => {
    expect(solves('L19-bis-zur-bluete-schieben', walkToBlossom)).toBe(false)
    const ref = reference('L19-bis-zur-bluete-schieben')
    expect(ref.states.flatMap((s) => s.selectedSensors).sort()).toEqual(['onBlossom', 'rockFront'])
    expect(ref.transitions.flatMap((t) => t.actions)).toContain('turnLeft')
    expect(level('L19-bis-zur-bluete-schieben').metadata.difficulty).toBe(2)
  })
})

describe('#20 „Der versteckte Bambus“ needs „Bonsai vorne“', () => {
  it('the solution with „Auf Bambus“ does not even start', () => {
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

describe('#14 several test worlds only after „Testgarten“ is introduced', () => {
  const order = pathEntries()
  const intro = order.findIndex((e) => e.concepts?.includes('testgarten'))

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

describe('#24 „egal“ and the debugger are needed in „Der Bambus am Felsen“', () => {
  const id = 'L03-zwei-blueten'

  it('the given program passes the main world but stops on the blossom before the rock without picking it', () => {
    const start = level(id).start
    expect(start?.purpose).toBe('fix')
    if (start === undefined) throw new Error('no start program')
    const result = checkLevel(level(id), start.automaton)
    if (!result.ok) throw new Error('the start program must run')
    const byWorld = new Map(result.check.results.map((r) => [r.testCaseId, r]))
    expect(byWorld.get('main')?.outcome).toBe('pass')
    const failing = result.check.results.find((r) => r.outcome !== 'pass')
    expect(failing?.testCaseId).toBe('variant-1')
    // Every case has its rule (PD-046): rule 4 stops in front of the rock and leaves the blossom.
    expect(failing?.outcome).toBe('fail')
    expect(failing?.finalStateId).toBe('STOP')
    expect(failing?.failedCriteria.length).toBeGreaterThan(0)
  })

  it('setting one condition to „egal“ repairs it; the reference does exactly that', () => {
    const start = level(id).start?.automaton
    if (start === undefined) throw new Error('no start program')
    // As in the editor: „egal“ on rule 1 takes over the case of rule 4, which disappears.
    const edit = setRuleCondition(start, 't1', 'rockFront', 'any', () => 'new')
    if (!edit.ok) throw new Error('the edit must work')
    expect(edit.automaton.transitions.map((t) => t.id)).toEqual(['t1', 't2', 't3'])
    expect(solves(id, edit.automaton)).toBe(true)
    expect(reference(id).transitions.some((t) => Object.values(t.conditions).includes('any'))).toBe(true)
  })
})

describe('#22 „Anleitung: Der zweite Bambus“ needs its second state', () => {
  const id = 'L49-anleitung-erst-bluete-dann-felsen'

  it('the panda senses the same on both blossoms, so one state cannot move on the first and stop on the second', () => {
    const offered = sensorsAvailableAt(id) ?? SENSORS
    for (const tc of level(id).testCases) {
      const [first, second] = [...tc.world.blossoms].sort((a, b) => a.x - b.x)
      if (first === undefined || second === undefined) throw new Error(`${tc.id}: two blossoms expected`)
      const at = (cell: { x: number; y: number }) =>
        readSensors({ ...tc.world, panda: { ...tc.world.panda, ...cell } }, offered)
      expect(at(first), tc.id).toEqual(at(second))
      expect(tc.successCriteria.all).toContainEqual({ type: 'pandaAt', x: second.x, y: second.y })
    }
    expect(reference(id).states).toHaveLength(2)
  })

  it('the task text says why: „Auf Bambus“ says „ja“ on both bamboos', () => {
    expect(level(id).metadata.description).toContain('„Auf Bambus“ sagt bei beiden Bambussen „ja“')
    expect(
      level(id)
        .guide?.steps.map((s) => s.text)
        .join(' '),
    ).toContain('bei beiden Bambussen „ja“')
  })
})

describe('#25 „Ergänze …“ and „Bambus zum Bonsai bringen“ are different problems', () => {
  const complete = 'L57-ergaenze-bonsai'
  const build = 'L08-bluete-zum-bonsai'

  it('neither reference solves the other level', () => {
    expect(solves(complete, reference(build))).toBe(false)
    expect(solves(build, reference(complete))).toBe(false)
  })

  it('the completed program needs its second state: the panda stands on the blossom at start and end', () => {
    for (const tc of level(complete).testCases) {
      const { panda } = tc.world
      expect(tc.world.blossoms).toContainEqual({ x: panda.x, y: panda.y })
      expect(tc.successCriteria.all).toContainEqual({ type: 'pandaAt', x: panda.x, y: panda.y })
    }
  })

  it('carrying the blossom is checked: walking to the bonsai and putting one down is not enough', () => {
    const putDown: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'Zum Bonsai', selectedSensors: ['bonsaiFront'] }],
      transitions: [
        { id: 't1', from: 'S0', to: 'S0', conditions: { bonsaiFront: false }, actions: ['move'] },
        { id: 't2', from: 'S0', to: 'STOP', conditions: { bonsaiFront: true }, actions: ['placeBlossom'] },
      ],
    }
    expect(solves(build, putDown)).toBe(false)
    expect(solves(build, reference(build))).toBe(true)
  })
})

describe('#26 turning comes back between „Kehrtwende“ and „Um den Felsen herum“', () => {
  it('at least two main build levels in between turn the panda in their reference', () => {
    const order = pathEntries().map((e) => e.levelId)
    const between = order.slice(order.indexOf('L16-kehrtwende') + 1, order.indexOf('L21-um-den-felsen'))
    const turning = between.filter((lid) => {
      const l = level(lid)
      if (l.task !== undefined || pathEntries().find((e) => e.levelId === lid)?.optional === true)
        return false
      return reference(lid).transitions.some((t) =>
        t.actions.some((a) => a === 'turnLeft' || a === 'turnRight'),
      )
    })
    expect(turning).toEqual(expect.arrayContaining(['L19-bis-zur-bluete-schieben', 'L57-ergaenze-bonsai']))
  })
})
