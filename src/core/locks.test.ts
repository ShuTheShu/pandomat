import { describe, expect, it } from 'vitest'
import {
  addAcceptorRule,
  addState,
  addTransition,
  createAcceptor,
  nextId,
  removeState,
  removeTransition,
  renameState,
  setAccepting,
  setActionAt,
  setCondition,
  setStartState,
  setTransitionTarget,
  toggleSensor,
} from './automaton-commands'
import { codesOf } from './diagnostics'
import {
  changedTargets,
  kindEditable,
  locksRespected,
  missingLockTargets,
  newLockViolations,
  programChanges,
  ruleLocked,
  stateLocked,
} from './locks'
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

describe('changes that touch more than one cell', () => {
  it('removing a state is one state change plus one per rule from or to it', () => {
    expect(programChanges(start, edited(removeState(start, 'S1')))).toEqual([
      { kind: 'removeStates', target: { kind: 'state', id: 'S1' } },
      { kind: 'removeRules', target: { kind: 'transition', id: 't2' } },
      { kind: 'removeRules', target: { kind: 'transition', id: 't3' } },
    ])
  })

  it('counts a new start state as a change of targets of the whole program', () => {
    const moved = edited(setStartState(start, 'S1'))
    expect(programChanges(start, moved)).toEqual([{ kind: 'targets', target: { kind: 'automaton' } }])
    expect([...changedTargets(start, moved)]).toEqual(['automaton:'])
    expect(locksRespected(start, moved, { editable: ['actions'] })).toEqual([
      expect.objectContaining({
        code: 'LOCKED_PART_CHANGED',
        target: { kind: 'automaton' },
        params: { lock: 'targets' },
      }),
    ])
    expect(newLockViolations(start, moved, moved, { editable: ['actions'] })).toEqual([])
  })

  it('counts a rule removed and added again in another state under the same id as one removed rule', () => {
    const removed = edited(removeTransition(start, 't1'))
    const id = nextId(
      't',
      removed.transitions.map((t) => t.id),
    )
    expect(id).toBe('t1')
    expect(kinds(edited(addTransition(removed, id, 'S1', 'S0')))).toEqual(['removeRules'])
  })

  it('treats Ja and Nein of an acceptor state as their own kind of change (PD-012)', () => {
    const acceptor = createAcceptor('s1', 'Lesen', false)
    const yes = edited(setAccepting(acceptor, 's1', true))
    expect(programChanges(acceptor, yes)).toEqual([
      { kind: 'accepting', target: { kind: 'state', id: 's1' } },
    ])
    expect(locksRespected(acceptor, yes, { editable: ['accepting'] })).toEqual([])
    expect(locksRespected(acceptor, yes, { lockedStates: ['s1'] })).toEqual([
      expect.objectContaining({ target: { kind: 'state', id: 's1' }, params: { lock: 'state' } }),
    ])
  })
})

describe('jumps (PD-096)', () => {
  const twoStates = edited(addState(createAcceptor('a', 'A', false), 'b', 'B'))
  const withRule = edited(addAcceptorRule(twoStates, 'r', 'a', 'b', 'pink'))

  it('counts adding, retargeting and removing a jump as a change of jumps', () => {
    const jumped = edited(addAcceptorRule(withRule, 'j', 'a', 'b', 'jump'))
    expect(programChanges(withRule, jumped)).toEqual([
      { kind: 'jumps', target: { kind: 'transition', id: 'j' } },
    ])
    const retargeted = edited(setTransitionTarget(jumped, 'j', 'a'))
    expect(programChanges(jumped, retargeted).map((c) => c.kind)).toEqual(['jumps'])
    const removed = edited(removeTransition(jumped, 'j'))
    expect(programChanges(jumped, removed).map((c) => c.kind)).toEqual(['jumps'])
  })

  it('allows only jumps with `editable: [jumps]`, and reading rules stay locked', () => {
    const jumped = edited(addAcceptorRule(withRule, 'j', 'a', 'b', 'jump'))
    expect(locksRespected(withRule, jumped, { editable: ['jumps'] })).toEqual([])
    const read = edited(addAcceptorRule(withRule, 'r2', 'a', 'a', 'none'))
    expect(codesOf(locksRespected(withRule, read, { editable: ['jumps'] }))).toEqual(['LOCKED_PART_CHANGED'])
    expect(locksRespected(withRule, jumped, { editable: ['addRules', 'targets'] })).toEqual([
      expect.objectContaining({ params: { lock: 'jumps' } }),
    ])
  })
})

describe('locked states and rules', () => {
  it('a removed locked rule, a removed locked state or new sensors break the lock', () => {
    expect(locksRespected(start, edited(removeTransition(start, 't3')), { lockedRules: ['t3'] })).toEqual([
      expect.objectContaining({
        code: 'LOCKED_PART_CHANGED',
        target: { kind: 'transition', id: 't3' },
        params: { lock: 'rule' },
      }),
    ])
    const withoutS1 = edited(removeState(start, 'S1'))
    expect(codesOf(locksRespected(start, withoutS1, { lockedStates: ['S1'] }))).toEqual([
      'LOCKED_PART_CHANGED',
    ])
    const sensed = edited(toggleSensor(start, 'S1', 'rockFront'))
    expect(locksRespected(start, sensed, { lockedStates: ['S1'] })).toHaveLength(1)
  })

  it('ignores locks on ids the start program does not have; level validation names them', () => {
    const locks = { lockedStates: ['S9'], lockedRules: ['t9'] }
    expect(locksRespected(start, edited(addState(start, 'S9', 'Neu')), locks)).toEqual([])
    expect(missingLockTargets(start, locks)).toEqual(['S9', 't9'])
    expect(missingLockTargets(start, { lockedStates: ['S0'] })).toEqual([])
    expect(missingLockTargets(start, { lockedRules: ['t1'] })).toEqual([])
    expect(missingLockTargets(start, {})).toEqual([])
  })

  it('tells the editor which kinds of change and which states and rules are open', () => {
    expect(kindEditable(undefined, 'targets')).toBe(true)
    expect(kindEditable({ lockedStates: ['S0'] }, 'targets')).toBe(true)
    expect(kindEditable({ editable: ['actions'] }, 'actions')).toBe(true)
    expect(kindEditable({ editable: ['actions'] }, 'targets')).toBe(false)
    expect(kindEditable({ editable: [] }, 'actions')).toBe(false)
    expect(stateLocked(undefined, 'S0')).toBe(false)
    expect(stateLocked({ editable: ['actions'] }, 'S0')).toBe(false)
    expect(stateLocked({ lockedStates: ['S0'] }, 'S0')).toBe(true)
    expect(ruleLocked(undefined, { id: 't1', from: 'S0' })).toBe(false)
    expect(ruleLocked({ lockedRules: ['t1'] }, { id: 't1', from: 'S1' })).toBe(true)
  })
})
