import { describe, expect, it } from 'vitest'
import { prng } from '../../tests/support/prng'
import { validateAutomaton } from './automaton'
import {
  addState,
  addTransition,
  appendAction,
  createAutomaton,
  moveAction,
  nextId,
  removeAction,
  removeState,
  removeTransition,
  renameState,
  setActions,
  setCondition,
  setSelectedSensors,
  setStartState,
  setTransitionTarget,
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

  it('suggests the first uncovered assignment, or all `any` when everything is covered', () => {
    let a = take(setSelectedSensors(base, 's1', ['rockFront']))
    a = take(addTransition(a, 't1', 's1', 'STOP'))
    expect(suggestedConditions(a, 's1')).toEqual({ rockFront: false })
    a = take(addTransition(a, 't2', 's1', 's1'))
    expect(suggestedConditions(a, 's1')).toEqual({ rockFront: 'any' })
    expect(suggestedConditions(a, 'missing')).toEqual({})
  })
})

describe('transitions and action lists', () => {
  it('edits target, actions and order', () => {
    let a = take(addTransition(base, 't1', 's1', 's1'))
    a = take(setTransitionTarget(a, 't1', 'STOP'))
    a = take(appendAction(a, 't1', 'move'))
    a = take(appendAction(a, 't1', 'turnLeft'))
    a = take(appendAction(a, 't1', 'pickBlossom'))
    a = take(moveAction(a, 't1', 2, 0))
    expect(a.transitions[0]).toMatchObject({ to: 'STOP', actions: ['pickBlossom', 'move', 'turnLeft'] })
    a = take(moveAction(a, 't1', 0, 99))
    expect(a.transitions[0]?.actions).toEqual(['move', 'turnLeft', 'pickBlossom'])
    expect(take(moveAction(a, 't1', 7, 0))).toBe(a)
    a = take(removeAction(a, 't1', 1))
    expect(a.transitions[0]?.actions).toEqual(['move', 'pickBlossom'])
    a = take(removeTransition(a, 't1'))
    expect(a.transitions).toEqual([])
    expect(() => setTransitionTarget(base, 't1', 'STOP')).toThrow()
    expect(() => appendAction(base, 't1', 'move')).toThrow()
    expect(() => removeAction(base, 't1', 0)).toThrow()
    expect(() => moveAction(base, 't1', 0, 1)).toThrow()
  })

  it('enforces 20 actions per rule and 32 rules per state', () => {
    let a = take(addTransition(base, 't1', 's1', 'STOP'))
    a = take(
      setActions(
        a,
        't1',
        Array.from({ length: 20 }, () => 'move' as const),
      ),
    )
    expect(appendAction(a, 't1', 'move')).toMatchObject({
      ok: false,
      diagnostic: { params: { limit: 'actionsPerTransitionMax' } },
    })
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
                        ? appendAction(a, r.pick(transitions), r.pick(ACTIONS))
                        : op === 6
                          ? setTransitionTarget(a, r.pick(transitions), r.bool() ? 'STOP' : anyState())
                          : op === 7
                            ? moveAction(a, r.pick(transitions), r.int(3), r.int(3))
                            : setStartState(a, anyState())
        if (result.ok) a = result.automaton
      }
      const structural = validateAutomaton(a).errors.filter((e) => e.code !== 'OVERLAPPING_TRANSITIONS')
      expect(structural).toEqual([])
    }
  })
})
