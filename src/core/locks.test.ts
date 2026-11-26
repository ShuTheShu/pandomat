import { describe, expect, it } from 'vitest'
import {
  addState,
  addTransition,
  removeTransition,
  renameState,
  setActionAt,
  setCondition,
  setTransitionTarget,
  toggleSensor,
} from './automaton-commands'
import { codesOf } from './diagnostics'
import { changedTargets, locksRespected, newLockViolations, programChanges, ruleLocked } from './locks'
import type { Automaton, EditKind } from './types'

const start: Automaton = {
  startStateId: 'S0',
  states: [
    { id: 'S0', name: 'Suchen', selectedSensors: ['rockFront'] },
    { id: 'S1', name: 'Pflücken', selectedSensors: [] },
  ],
  transitions: [
    { id: 't1', from: 'S0', to: 'S0', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 'S0', to: 'S1', conditions: { rockFront: true }, actions: ['turnLeft'] },
    { id: 't3', from: 'S1', to: 'STOP', conditions: {}, actions: ['pickBlossom'] },
  ],
}

const edited = (r: { ok: boolean; automaton?: Automaton }): Automaton => {
  if (!r.ok || r.automaton === undefined) throw new Error('edit refused')
  return r.automaton
}

const kinds = (a: Automaton): EditKind[] => programChanges(start, a).map((c) => c.kind)

describe('programChanges', () => {
  it('names exactly one kind per edit command', () => {
    expect(kinds(edited(addState(start, 'S2', 'Neu')))).toEqual(['addStates'])
    expect(kinds(edited(toggleSensor(start, 'S1', 'onBlossom')))).toEqual(['sensors'])
    expect(kinds(edited(addTransition(start, 't9', 'S1', 'S0')))).toEqual(['addRules'])
    expect(kinds(edited(removeTransition(start, 't3')))).toEqual(['removeRules'])
    expect(kinds(edited(setCondition(start, 't1', 'rockFront', 'any')))).toEqual(['conditions'])
    expect(kinds(edited(setActionAt(start, 't1', 1, 'move')))).toEqual(['actions'])
    expect(kinds(edited(setTransitionTarget(start, 't3', 'S0')))).toEqual(['targets'])
  })

  it('ignores renaming, so names are always free', () => {
    expect(kinds(edited(renameState(start, 'S0', 'Laufen')))).toEqual([])
  })

  it('counts conditions on an added sensor as part of the sensor change', () => {
    const withSensor = edited(toggleSensor(start, 'S0', 'rockLeft'))
    const set = edited(setCondition(withSensor, 't1', 'rockLeft', true))
    expect(kinds(set)).toEqual(['sensors'])
  })
})

describe('locksRespected', () => {
  it('reports every change of a kind that is not editable', () => {
    const a = edited(setTransitionTarget(start, 't3', 'S0'))
    const diagnostics = locksRespected(start, a, { editable: ['actions'] })
    expect(codesOf(diagnostics)).toEqual(['LOCKED_PART_CHANGED'])
    expect(diagnostics[0]?.params).toEqual({ lock: 'targets' })
    expect(locksRespected(start, a, { editable: ['targets'] })).toEqual([])
    expect(locksRespected(start, a, undefined)).toEqual([])
  })

  it('keeps locked states and rules exactly as given', () => {
    const locks = { lockedStates: ['S0'], lockedRules: ['t3'] }
    expect(locksRespected(start, edited(setActionAt(start, 't1', 0, 'turnRight')), locks)).toHaveLength(1)
    expect(locksRespected(start, edited(addTransition(start, 't9', 'S0', 'S1')), locks)).toHaveLength(1)
    expect(locksRespected(start, edited(setTransitionTarget(start, 't3', 'S0')), locks)).toHaveLength(1)
    expect(locksRespected(start, edited(addTransition(start, 't9', 'S1', 'S0')), locks)).toEqual([])
    expect(ruleLocked(locks, { id: 't1', from: 'S0' })).toBe(true)
    expect(ruleLocked(locks, { id: 't9', from: 'S1' })).toBe(false)
  })

  it('refuses only edits that add a violation', () => {
    const locks = { editable: ['actions'] as EditKind[] }
    const broken = edited(setTransitionTarget(start, 't3', 'S0'))
    const further = edited(setActionAt(broken, 't1', 0, 'turnLeft'))
    expect(newLockViolations(start, broken, further, locks)).toEqual([])
    expect(newLockViolations(start, start, broken, locks)).toHaveLength(1)
  })

  it('marks changed cells for the „geändert“ badges', () => {
    const a = edited(setActionAt(start, 't2', 0, 'turnRight'))
    expect([...changedTargets(start, a)]).toEqual(['transition:t2'])
  })
})
