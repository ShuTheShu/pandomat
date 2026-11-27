import { describe, expect, it } from 'vitest'
import { prng } from '../../tests/support/prng'
import { validateAutomaton } from './automaton'
import {
  addState,
  addTransition,
  createAutomaton,
  nextId,
  removeState,
  removeTransition,
  renameState,
  setAction,
  setActionAt,
  moveAction,
  setCondition,
  setSelectedSensors,
  setStartState,
  setTransitionTarget,
  splitActions,
  splitCount,
  suggestedConditions,
  toggleSensor,
  type AutomatonEdit,
} from './automaton-commands'
import { codesOf } from './diagnostics'
import { ACTIONS, SENSORS, type Automaton } from './types'

const take = (r: AutomatonEdit): Automaton => {
  if (!r.ok) throw new Error(r.diagnostic.code)
  return r.automaton
}

const base = createAutomaton('s1', 'Start')

describe('ids and states', () => {
  it('derives the smallest free id and never STOP', () => {
    expect(nextId('s', ['s1', 's3'])).toBe('s2')
    expect(nextId('S', ['S1', 'S2', 'S3'])).toBe('S4')
    expect(nextId('STO', [])).toBe('STO1')
  })

  it('adds, renames, removes states and moves the start when needed', () => {
    let a = take(addState(base, 's2', 'Zweiter'))
    a = take(renameState(a, 's2', '  Suchen  '))
    expect(a.states[1]?.name).toBe('Suchen')
    a = take(addTransition(a, 't1', 's1', 's2'))
    a = take(addTransition(a, 't2', 's2', 's1'))
    a = take(setStartState(a, 's2'))
    expect(take(setStartState(a, 's2'))).toBe(a)
    const removed = take(removeState(a, 's2'))
    expect(removed).toMatchObject({ startStateId: 's1', transitions: [] })
    expect(removeState(removed, 's1')).toMatchObject({
      ok: false,
      diagnostic: { code: 'CANNOT_REMOVE_LAST_STATE' },
    })
  })

  it('rejects empty or too long names and more than 50 states (PD-007)', () => {
    expect(renameState(base, 's1', '   ')).toMatchObject({
      ok: false,
      diagnostic: { code: 'LIMIT_EXCEEDED' },
    })
    expect(renameState(base, 's1', 'x'.repeat(41)).ok).toBe(false)
    let a = base
    for (let i = 2; i <= 50; i++) a = take(addState(a, `s${String(i)}`, `Z${String(i)}`))
    expect(addState(a, 's51', 'zu viel')).toMatchObject({
      ok: false,
      diagnostic: { params: { limit: 'statesMax' } },
    })
  })

  it('treats unknown or duplicate ids as programming errors', () => {
    expect(() => renameState(base, 'nope', 'x')).toThrow('unknown state')
    expect(() => addState(base, 's1', 'x')).toThrow('reserved or taken')
    expect(() => addState(base, 'STOP', 'x')).toThrow('reserved or taken')
    expect(() => removeTransition(base, 't9')).toThrow('unknown transition')
    expect(() => addTransition(base, 't1', 's1', 'nowhere')).toThrow('unknown state')
  })
})

describe('sensor selection (PD-006)', () => {
  it('adds new sensors as `any` to existing rules and drops removed ones', () => {
    let a = take(setSelectedSensors(base, 's1', ['rockFront']))
    a = take(addTransition(a, 't1', 's1', 'STOP'))
    a = take(setCondition(a, 't1', 'rockFront', true))
    a = take(toggleSensor(a, 's1', 'onBlossom'))
    expect(a.transitions[0]?.conditions).toEqual({ rockFront: true, onBlossom: 'any' })
    expect(a.states[0]?.selectedSensors).toEqual(['rockFront', 'onBlossom'])
    a = take(toggleSensor(a, 's1', 'rockFront'))
    expect(a.transitions[0]?.conditions).toEqual({ onBlossom: 'any' })
    expect(validateAutomaton(a).errors).toEqual([])
  })

  it('keeps canonical sensor order and reports overlaps created by deselecting', () => {
    let a = take(setSelectedSensors(base, 's1', ['onBlossom', 'rockFront']))
    expect(a.states[0]?.selectedSensors).toEqual(['rockFront', 'onBlossom'])
    a = take(addTransition(a, 't1', 's1', 'STOP'))
    a = take(addTransition(a, 't2', 's1', 's1'))
    expect(a.transitions.map((t) => t.conditions)).toEqual([
      { rockFront: true, onBlossom: true },
      { rockFront: true, onBlossom: false },
    ])
    a = take(toggleSensor(a, 's1', 'onBlossom'))
    expect(codesOf(validateAutomaton(a).errors)).toEqual(['OVERLAPPING_TRANSITIONS'])
    expect(() => setCondition(a, 't1', 'onBlossom', true)).toThrow('not selected')
  })

  it('never selects "Auf Blüte" and "Blüte?" together, so a state has at most five sensors', () => {
    const a = take(setSelectedSensors(base, 's1', ['onBlossom', 'rockFront']))
    const refused = toggleSensor(a, 's1', 'blossomKind')
    expect(refused.ok).toBe(false)
    if (!refused.ok) expect(refused.diagnostic.code).toBe('EXCLUSIVE_SENSORS')
    expect(setSelectedSensors(base, 's1', [...SENSORS]).ok).toBe(false)
    const swapped = take(toggleSensor(take(toggleSensor(a, 's1', 'onBlossom')), 's1', 'blossomKind'))
    expect(swapped.states[0]?.selectedSensors).toEqual(['rockFront', 'blossomKind'])
    const imported: Automaton = {
      ...base,
      states: [
        { id: 's1', name: 'Start', selectedSensors: ['onBlossom', 'blossomKind', 'rockFront', 'rockFront'] },
      ],
    }
    expect(codesOf(validateAutomaton(imported).errors)).toEqual(
      expect.arrayContaining(['EXCLUSIVE_SENSORS', 'DUPLICATE_SENSOR']),
    )
  })

  it('suggests the first uncovered assignment, or all `any` when everything is covered', () => {
    let a = take(setSelectedSensors(base, 's1', ['rockFront']))
    a = take(addTransition(a, 't1', 's1', 'STOP'))
    expect(suggestedConditions(a, 's1')).toEqual({ rockFront: false })
    a = take(addTransition(a, 't2', 's1', 's1'))
    expect(suggestedConditions(a, 's1')).toEqual({ rockFront: 'any' })
    expect(suggestedConditions(a, 'missing')).toEqual({})
  })
})

describe('transitions and their action sequence (PD-011)', () => {
  it('edits target and the single action', () => {
    let a = take(addTransition(base, 't1', 's1', 's1'))
    expect(a.transitions[0]?.actions).toEqual([])
    a = take(setTransitionTarget(a, 't1', 'STOP'))
    a = take(setAction(a, 't1', 'move'))
    a = take(setAction(a, 't1', 'turnLeft'))
    expect(a.transitions[0]).toMatchObject({ to: 'STOP', actions: ['turnLeft'] })
    a = take(setAction(a, 't1', undefined))
    expect(a.transitions[0]?.actions).toEqual([])
    a = take(removeTransition(a, 't1'))
    expect(a.transitions).toEqual([])
    expect(() => setTransitionTarget(base, 't1', 'STOP')).toThrow()
    expect(() => setAction(base, 't1', 'move')).toThrow()
  })

  it('moves one action of a sequence and keeps the others in order', () => {
    let a = take(addTransition(base, 't1', 's1', 'STOP'))
    for (const [i, action] of (['turnLeft', 'move', 'turnRight', 'move'] as const).entries())
      a = take(setActionAt(a, 't1', i, action))
    // The owner's case: an appended „Vorwärts“ moves up into the middle.
    a = take(moveAction(a, 't1', 3, 2))
    expect(a.transitions[0]?.actions).toEqual(['turnLeft', 'move', 'move', 'turnRight'])
    a = take(moveAction(a, 't1', 0, 3))
    expect(a.transitions[0]?.actions).toEqual(['move', 'move', 'turnRight', 'turnLeft'])
    expect(take(moveAction(a, 't1', 1, 1))).toBe(a)
    expect(() => moveAction(a, 't1', 0, 4)).toThrow()
  })

  it('edits a sequence of actions: set, append, remove, up to the format limit', () => {
    let a = take(addTransition(base, 't1', 's1', 'STOP'))
    a = take(setActionAt(a, 't1', 0, 'turnLeft'))
    a = take(setActionAt(a, 't1', 1, 'turnLeft'))
    a = take(setActionAt(a, 't1', 2, 'move'))
    expect(a.transitions[0]?.actions).toEqual(['turnLeft', 'turnLeft', 'move'])
    a = take(setActionAt(a, 't1', 1, 'pickBlossom'))
    a = take(setActionAt(a, 't1', 0, undefined))
    expect(a.transitions[0]?.actions).toEqual(['pickBlossom', 'move'])
    expect(take(setActionAt(a, 't1', 2, undefined))).toBe(a)
    expect(() => setActionAt(a, 't1', 3, 'move')).toThrow()
    expect(validateAutomaton(a).errors).toEqual([])
    expect(codesOf(validateAutomaton(a, undefined, { maxActionsPerRule: 1 }).errors)).toEqual([
      'MULTIPLE_ACTIONS',
    ])
    let full = a
    for (let i = 2; i < 20; i++) full = take(setActionAt(full, 't1', i, 'move'))
    const refused = setActionAt(full, 't1', 20, 'move')
    expect(refused.ok).toBe(false)
  })

  it('splits a rule with several actions into a chain with the same behaviour', () => {
    const legacy: Automaton = {
      startStateId: 's1',
      states: [{ id: 's1', name: 'Start', selectedSensors: ['rockFront'] }],
      transitions: [
        { id: 't1', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
        {
          id: 't2',
          from: 's1',
          to: 's1',
          conditions: { rockFront: false },
          actions: ['move', 'turnLeft', 'move'],
        },
      ],
    }
    const one = { maxActionsPerRule: 1 }
    expect(validateAutomaton(legacy).errors).toEqual([])
    expect(codesOf(validateAutomaton(legacy, undefined, one).errors)).toEqual(['MULTIPLE_ACTIONS'])
    expect(splitCount(legacy, 't2')).toBe(2)
    const ids = { stateIds: ['s2', 's3'], stateNames: ['A', 'B'], transitionIds: ['t3', 't4'] }
    const a = take(splitActions(legacy, 't2', ids))
    expect(validateAutomaton(a, undefined, one).errors).toEqual([])
    expect(a.transitions).toEqual([
      legacy.transitions[0],
      { id: 't2', from: 's1', to: 's2', conditions: { rockFront: false }, actions: ['move'] },
      { id: 't3', from: 's2', to: 's3', conditions: {}, actions: ['turnLeft'] },
      { id: 't4', from: 's3', to: 's1', conditions: {}, actions: ['move'] },
    ])
    expect(a.states.slice(1)).toEqual([
      { id: 's2', name: 'A', selectedSensors: [] },
      { id: 's3', name: 'B', selectedSensors: [] },
    ])
    expect(take(splitActions(a, 't3', ids))).toBe(a)
    expect(() => splitActions(legacy, 't2', { ...ids, stateIds: ['s2'] })).toThrow()
    expect(() => splitActions(legacy, 'nope', ids)).toThrow()
  })

  it('refuses a split beyond the state limit', () => {
    const states = Array.from({ length: 49 }, (_, i) => ({
      id: `s${String(i + 1)}`,
      name: 'Z',
      selectedSensors: [],
    }))
    const full: Automaton = {
      startStateId: 's1',
      states,
      transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: ['move', 'move', 'move'] }],
    }
    const ids = { stateIds: ['x1', 'x2'], stateNames: ['A', 'B'], transitionIds: ['u1', 'u2'] }
    expect(splitActions(full, 't1', ids)).toMatchObject({
      ok: false,
      diagnostic: { params: { limit: 'statesMax' } },
    })
  })

  it('enforces 32 rules per state', () => {
    let b = base
    for (let i = 1; i <= 32; i++) b = take(addTransition(b, `t${String(i)}`, 's1', 'STOP'))
    expect(addTransition(b, 't33', 's1', 'STOP')).toMatchObject({
      ok: false,
      diagnostic: { params: { limit: 'transitionsPerStateMax' } },
    })
  })
})

describe('property: editing keeps the automaton structurally valid (200 seeds × 80 edits)', () => {
  it('never produces phase-1 validation errors', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const r = prng(seed)
      let a = base
      for (let i = 0; i < 80; i++) {
        const states = a.states.map((s) => s.id)
        const transitions = a.transitions.map((t) => t.id)
        const anyState = () => r.pick(states)
        const op = r.int(9)
        const result =
          op === 0
            ? addState(a, nextId('s', states), 'Z')
            : op === 1
              ? removeState(a, anyState())
              : op === 2
                ? toggleSensor(a, anyState(), r.pick(SENSORS))
                : op === 3
                  ? addTransition(a, nextId('t', transitions), anyState(), r.bool() ? 'STOP' : anyState())
                  : transitions.length === 0
                    ? setStartState(a, anyState())
                    : op === 4
                      ? removeTransition(a, r.pick(transitions))
                      : op === 5
                        ? setAction(a, r.pick(transitions), r.pick(ACTIONS))
                        : op === 6
                          ? setTransitionTarget(a, r.pick(transitions), r.bool() ? 'STOP' : anyState())
                          : op === 7
                            ? setAction(a, r.pick(transitions), undefined)
                            : setStartState(a, anyState())
        if (result.ok) a = result.automaton
      }
      const structural = validateAutomaton(a).errors.filter((e) => e.code !== 'OVERLAPPING_TRANSITIONS')
      expect(structural).toEqual([])
    }
  })
})
