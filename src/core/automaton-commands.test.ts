import { describe, expect, it } from 'vitest'
import { prng } from '../../tests/support/prng'
import { validateAutomaton } from './automaton'
import {
  addAcceptorRule,
  addState,
  addTransition,
  addTrapState,
  createAcceptor,
  createAutomaton,
  missingCases,
  nextId,
  removeState,
  removeTransition,
  renameState,
  setAccepting,
  setAction,
  setActionAt,
  moveAction,
  setCondition,
  setSelectedSensors,
  setStartState,
  setSymbolTarget,
  setTransitionTarget,
  splitActions,
  splitCount,
  suggestedConditions,
  symbolTargetIdCount,
  toggleSensor,
  type AutomatonEdit,
} from './automaton-commands'
import { codesOf } from './diagnostics'
import { LIMITS } from './limits'
import { ACTIONS, SENSORS, type Automaton, type ConditionValue, type Transition } from './types'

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

describe('unknown ids in further commands are programming errors', () => {
  const two = take(addTransition(take(addState(base, 's2', 'Zwei')), 't1', 's1', 's2'))

  it('throws for an unknown state', () => {
    expect(() => removeState(two, 'nope')).toThrow('unknown state nope')
    expect(() => setStartState(two, 'nope')).toThrow('unknown state nope')
    expect(() => setSelectedSensors(two, 'nope', ['rockFront'])).toThrow('unknown state nope')
    expect(() => toggleSensor(two, 'nope', 'rockFront')).toThrow('unknown state nope')
    expect(() => addTransition(two, 't2', 'nope', 's1')).toThrow('unknown state nope')
    expect(() => setTransitionTarget(two, 't1', 'nope')).toThrow('unknown state nope')
    expect(() => setAccepting(two, 'nope', true)).toThrow('unknown state nope')
  })

  it('throws for an unknown or taken transition id', () => {
    expect(() => addTransition(two, 't1', 's2', 's1')).toThrow('id t1 is taken')
    expect(() => setCondition(two, 'nope', 'rockFront', true)).toThrow('unknown transition nope')
    expect(() => setActionAt(two, 'nope', 0, 'move')).toThrow('unknown transition nope')
    expect(() => moveAction(two, 'nope', 0, 0)).toThrow('unknown transition nope')
    expect(() => setActionAt(two, 't1', 0.5, 'move')).toThrow('outside')
    expect(splitCount(two, 'nope')).toBe(0)
  })

  it('moves the start to the first remaining state only when the start state is removed', () => {
    const three = take(setStartState(take(addState(two, 's3', 'Drei')), 's2'))
    const removedStart = take(removeState(three, 's2'))
    expect(removedStart.startStateId).toBe('s1')
    expect(removedStart.transitions).toEqual([])
    expect(take(removeState(three, 's3')).startStateId).toBe('s2')
    expect(take(removeState(three, 's1')).startStateId).toBe('s2')
  })
})

describe('acceptors: states read the symbol and decide at the end of the word (PD-012)', () => {
  const alphabet = ['none', 'pink'] as const
  const ruleOf = (id: string, from: string, to: string, symbol: ConditionValue): Transition => ({
    id,
    from,
    to,
    conditions: { blossomKind: symbol },
    actions: ['move'],
  })

  it('creates an acceptor whose state reads „Bambus?“; decided means the end of the word is „Nein“', () => {
    expect(createAcceptor('s1', 'Lesen', false)).toEqual({
      kind: 'acceptor',
      startStateId: 's1',
      states: [{ id: 's1', name: 'Lesen', selectedSensors: ['blossomKind'] }],
      transitions: [],
    })
    expect(createAcceptor('s1', 'Lesen', true).states).toEqual([
      { id: 's1', name: 'Lesen', selectedSensors: ['blossomKind'], accepting: false },
    ])
  })

  it('adds acceptor states that read the symbol; a Mealy state ignores the decision', () => {
    const open = take(addState(createAcceptor('s1', 'A', false), 's2', 'B'))
    expect(open.states[1]).toEqual({ id: 's2', name: 'B', selectedSensors: ['blossomKind'] })
    const decided = take(addState(createAcceptor('s1', 'A', true), 's2', 'B', true))
    expect(decided.states[1]).toEqual({
      id: 's2',
      name: 'B',
      selectedSensors: ['blossomKind'],
      accepting: false,
    })
    expect(take(addState(base, 's2', 'B', true)).states[1]).toEqual({
      id: 's2',
      name: 'B',
      selectedSensors: [],
    })
  })

  it('sets a state to „Ja“, „Nein“ or open again and keeps its name and sensors', () => {
    const a = createAcceptor('s1', 'Lesen', false)
    const yes = take(setAccepting(a, 's1', true))
    expect(yes.states[0]).toEqual({
      id: 's1',
      name: 'Lesen',
      selectedSensors: ['blossomKind'],
      accepting: true,
    })
    expect(take(setAccepting(yes, 's1', false)).states[0]?.accepting).toBe(false)
    const open = take(setAccepting(yes, 's1', undefined))
    expect(open.states[0]).toEqual({ id: 's1', name: 'Lesen', selectedSensors: ['blossomKind'] })
    expect('accepting' in (open.states[0] ?? {})).toBe(false)
  })

  it('a new rule reads the first symbol of the alphabet not covered yet and moves forward', () => {
    let a = take(addState(createAcceptor('s1', 'A', false), 's2', 'B'))
    a = take(addTransition(a, 't1', 's1', 's2', alphabet))
    a = take(addTransition(a, 't2', 's1', 's1', alphabet))
    expect(a.transitions.map((t) => [t.conditions, t.actions])).toEqual([
      [{ blossomKind: 'none' }, ['move']],
      [{ blossomKind: 'pink' }, ['move']],
    ])
    // The alphabet narrows the choice: without „weiß“ in it, everything is covered.
    expect(suggestedConditions(a, 's1', alphabet)).toEqual({ blossomKind: 'any' })
    expect(suggestedConditions(a, 's1')).toEqual({ blossomKind: 'white' })
  })

  it('lists the uncovered symbols per state; a rule „egal“ covers every symbol', () => {
    const a: Automaton = {
      ...take(addState(createAcceptor('s1', 'A', false), 's2', 'B')),
      transitions: [ruleOf('t1', 's1', 's2', 'pink'), ruleOf('t2', 's2', 's2', 'any')],
    }
    expect(missingCases(a, ['none', 'pink', 'white'])).toEqual([
      { stateId: 's1', symbol: 'none' },
      { stateId: 's1', symbol: 'white' },
    ])
    expect(missingCases({ ...a, transitions: [] }, alphabet)).toEqual([
      { stateId: 's1', symbol: 'none' },
      { stateId: 's1', symbol: 'pink' },
      { stateId: 's2', symbol: 'none' },
      { stateId: 's2', symbol: 'pink' },
    ])
  })

  it('„Fangzustand ergänzen“ leads every missing case into a „Nein“ state that never leaves', () => {
    const a: Automaton = {
      ...take(addState(createAcceptor('s1', 'A', false), 's2', 'B')),
      transitions: [ruleOf('t1', 's1', 's2', 'pink')],
    }
    const trapped = take(
      addTrapState(a, alphabet, { stateId: 'f', stateName: 'Falle', transitionIds: ['l', 'c1', 'c2', 'c3'] }),
    )
    expect(trapped.states[2]).toEqual({
      id: 'f',
      name: 'Falle',
      selectedSensors: ['blossomKind'],
      accepting: false,
    })
    expect(trapped.transitions).toEqual([
      ruleOf('t1', 's1', 's2', 'pink'),
      ruleOf('c1', 's1', 'f', 'none'),
      ruleOf('c2', 's2', 'f', 'none'),
      ruleOf('c3', 's2', 'f', 'pink'),
      ruleOf('l', 'f', 'f', 'any'),
    ])
    expect(missingCases(trapped, alphabet)).toEqual([])
    expect(validateAutomaton(trapped, { alphabet: [...alphabet], trap: 'optional' }).errors).toEqual([])
  })

  it('adds no trap state when nothing is missing, and needs one id per case plus the loop', () => {
    const complete: Automaton = {
      ...createAcceptor('s1', 'A', true),
      transitions: [ruleOf('t1', 's1', 's1', 'any')],
    }
    const ids = { stateId: 'f', stateName: 'Falle', transitionIds: [] }
    expect(take(addTrapState(complete, alphabet, ids))).toBe(complete)
    const open = createAcceptor('s1', 'A', true)
    expect(() => addTrapState(open, alphabet, { ...ids, transitionIds: ['l', 'c1'] })).toThrow(
      '3 transition ids needed',
    )
  })

  it('refuses a trap state beyond 50 states (PD-007)', () => {
    let a = createAcceptor('s1', 'A', true)
    for (let i = 2; i <= LIMITS.statesMax; i++) a = take(addState(a, `s${String(i)}`, 'Z', true))
    const ids = {
      stateId: 'f',
      stateName: 'Falle',
      transitionIds: Array.from({ length: 101 }, (_, i) => `c${String(i)}`),
    }
    expect(addTrapState(a, alphabet, ids)).toEqual({
      ok: false,
      diagnostic: {
        code: 'LIMIT_EXCEEDED',
        severity: 'error',
        target: { kind: 'automaton' },
        params: { limit: 'statesMax', actual: 51, max: 50 },
      },
    })
  })

  it('asks for one id per symbol plus one for a table cell', () => {
    expect(symbolTargetIdCount(['none', 'pink', 'white'])).toBe(4)
    expect(symbolTargetIdCount(alphabet)).toBe(3)
  })
})

describe('acceptor table cell „bei ‹Zeichen›“ (concept §5.6)', () => {
  const alphabet = ['none', 'pink', 'white'] as const
  const ruleOf = (id: string, from: string, to: string, symbol: ConditionValue): Transition => ({
    id,
    from,
    to,
    conditions: { blossomKind: symbol },
    actions: ['move'],
  })
  const two = take(addState(createAcceptor('a', 'A', false), 'b', 'B'))

  it('creates a rule that reads the symbol and moves forward', () => {
    const a = take(setSymbolTarget(two, 'a', 'pink', 'b', alphabet, ['n1', 'n2']))
    expect(a.transitions).toEqual([ruleOf('n1', 'a', 'b', 'pink')])
  })

  it('changes only the target of an existing rule and keeps its id', () => {
    const a: Automaton = {
      ...two,
      transitions: [ruleOf('t1', 'a', 'b', 'pink'), ruleOf('t2', 'a', 'a', 'none')],
    }
    const edited = take(setSymbolTarget(a, 'a', 'pink', 'a', alphabet, []))
    expect(edited.transitions).toEqual([ruleOf('t1', 'a', 'a', 'pink'), ruleOf('t2', 'a', 'a', 'none')])
  })

  it('clearing a cell removes the rule of that symbol only; without a rule it changes nothing', () => {
    const a: Automaton = {
      ...two,
      transitions: [
        ruleOf('t1', 'a', 'b', 'pink'),
        ruleOf('t2', 'b', 'b', 'pink'),
        ruleOf('t3', 'a', 'a', 'none'),
      ],
    }
    const cleared = take(setSymbolTarget(a, 'a', 'pink', undefined, alphabet, []))
    expect(cleared.transitions).toEqual([ruleOf('t2', 'b', 'b', 'pink'), ruleOf('t3', 'a', 'a', 'none')])
    expect(take(setSymbolTarget(a, 'a', 'white', undefined, alphabet, []))).toBe(a)
  })

  it('splits „egal“ only into the symbols no other rule of the state reads', () => {
    const a: Automaton = {
      ...two,
      transitions: [
        ruleOf('t1', 'a', 'b', 'any'),
        ruleOf('t2', 'a', 'a', 'pink'),
        ruleOf('t3', 'b', 'b', 'any'),
      ],
    }
    const edited = take(setSymbolTarget(a, 'a', 'white', 'a', alphabet, ['n1', 'n2', 'n3']))
    expect(edited.transitions).toEqual([
      ruleOf('n1', 'a', 'b', 'none'),
      ruleOf('n2', 'a', 'a', 'white'),
      ruleOf('t2', 'a', 'a', 'pink'),
      ruleOf('t3', 'b', 'b', 'any'),
    ])
    expect(missingCases(edited, alphabet)).toEqual([])
  })

  it('needs enough fresh ids and existing states', () => {
    const a: Automaton = { ...two, transitions: [ruleOf('t1', 'a', 'b', 'any')] }
    expect(() => setSymbolTarget(a, 'a', 'pink', 'a', alphabet, ['n1', 'n2'])).toThrow('not enough ids')
    expect(() => setSymbolTarget(two, 'a', 'pink', undefined, alphabet, [])).not.toThrow()
    expect(() => setSymbolTarget(two, 'a', 'pink', 'b', alphabet, [])).toThrow('not enough ids')
    expect(() => setSymbolTarget(two, 'nope', 'pink', 'b', alphabet, ['n1'])).toThrow('unknown state nope')
    expect(() => setSymbolTarget(two, 'a', 'pink', 'nope', alphabet, ['n1'])).toThrow('unknown state nope')
  })

  it('refuses a 33rd rule of a state (PD-007)', () => {
    const full: Automaton = {
      ...two,
      transitions: Array.from({ length: LIMITS.transitionsPerStateMax }, (_, i) =>
        ruleOf(`t${String(i)}`, 'a', 'b', 'pink'),
      ),
    }
    expect(setSymbolTarget(full, 'a', 'none', 'b', alphabet, ['n1'])).toEqual({
      ok: false,
      diagnostic: {
        code: 'LIMIT_EXCEEDED',
        severity: 'error',
        target: { kind: 'state', id: 'a' },
        params: { limit: 'transitionsPerStateMax', actual: 33, max: 32 },
      },
    })
    // Changing the target of an existing rule is still possible at the limit.
    expect(setSymbolTarget(full, 'a', 'pink', 'a', alphabet, []).ok).toBe(true)
  })
})

describe('„+ Regel“ of a nondeterministic acceptor (PD-079)', () => {
  const two = take(addState(createAcceptor('a', 'A', false), 'b', 'B'))

  it('adds a second rule for a symbol, and a jump that reads nothing', () => {
    const first = take(addAcceptorRule(two, 'n1', 'a', 'a', 'pink'))
    const second = take(addAcceptorRule(first, 'n2', 'a', 'b', 'pink'))
    const jumped = take(addAcceptorRule(second, 'n3', 'a', 'b', 'jump'))
    expect(jumped.transitions).toEqual([
      { id: 'n1', from: 'a', to: 'a', conditions: { blossomKind: 'pink' }, actions: ['move'] },
      { id: 'n2', from: 'a', to: 'b', conditions: { blossomKind: 'pink' }, actions: ['move'] },
      { id: 'n3', from: 'a', to: 'b', conditions: { blossomKind: 'any' }, actions: [] },
    ])
    // The same rule twice adds no run; a jump and a rule to the same state are different rules.
    expect(take(addAcceptorRule(jumped, 'n4', 'a', 'b', 'pink'))).toBe(jumped)
    expect(take(addAcceptorRule(jumped, 'n4', 'a', 'b', 'jump'))).toBe(jumped)
  })

  it('refuses a full state; unknown states and a taken id are programming errors', () => {
    expect(() => addAcceptorRule(two, 'n1', 'x', 'a', 'pink')).toThrow()
    expect(() => addAcceptorRule(two, 'n1', 'a', 'x', 'pink')).toThrow()
    const first = take(addAcceptorRule(two, 'n1', 'a', 'a', 'pink'))
    expect(() => addAcceptorRule(first, 'n1', 'a', 'b', 'none')).toThrow()
    let full = two
    for (let i = 0; i < LIMITS.transitionsPerStateMax; i++) {
      full = {
        ...full,
        transitions: [
          ...full.transitions,
          { id: `f${String(i)}`, from: 'a', to: 'b', conditions: { blossomKind: 'none' }, actions: ['move'] },
        ],
      }
    }
    const refused = addAcceptorRule(full, 'n9', 'a', 'a', 'pink')
    expect(refused.ok ? undefined : refused.diagnostic.code).toBe('LIMIT_EXCEEDED')
  })

  it('a jump covers no symbol: the cases stay missing', () => {
    const jumped = take(addAcceptorRule(two, 'n1', 'a', 'b', 'jump'))
    expect(missingCases(jumped, ['none', 'pink']).filter((m) => m.stateId === 'a')).toEqual([
      { stateId: 'a', symbol: 'none' },
      { stateId: 'a', symbol: 'pink' },
    ])
  })
})
