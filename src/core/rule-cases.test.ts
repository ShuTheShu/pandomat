import { describe, expect, it } from 'vitest'
import { prng } from '../../tests/support/prng'
import { sensorAssignments, transitionMatches } from './automaton'
import { createAcceptor, nextId, setSelectedSensors } from './automaton-commands'
import { STOP_STATE_ID } from './limits'
import {
  caseCount,
  completeRules,
  hasMissingCase,
  mergeOverlaps,
  setRuleCondition,
  splitOnSensor,
  type NewRuleId,
  type RuleCasesEdit,
} from './rule-cases'
import type { Automaton, ConditionValue, SensorId, Transition } from './types'

const ids = (a: Automaton): NewRuleId => {
  const used = a.transitions.map((t) => t.id)
  return () => {
    const id = nextId('t', used)
    used.push(id)
    return id
  }
}

const one = (sensors: SensorId[], rules: Omit<Transition, 'from'>[]): Automaton => ({
  startStateId: 'S',
  states: [
    { id: 'S', name: 'Los', selectedSensors: sensors },
    { id: 'B', name: 'Weiter', selectedSensors: [] },
  ],
  transitions: [
    ...rules.map((r) => ({ ...r, from: 'S' })),
    { id: 'b1', from: 'B', to: STOP_STATE_ID, conditions: {}, actions: [] },
  ],
})

const ok = (edit: RuleCasesEdit): Automaton => {
  if (!edit.ok) throw new Error(`edit refused: ${edit.diagnostic.code}`)
  return edit.automaton
}

/** What the state does in every case of `sensors` (a superset of its own sensors). */
function behaviour(a: Automaton, stateId: string, sensors: SensorId[]): string[] {
  const state = a.states.find((s) => s.id === stateId)
  if (state === undefined) return []
  return sensorAssignments(sensors).map((values) =>
    a.transitions
      .filter((t) => t.from === stateId && transitionMatches(t, state.selectedSensors, values))
      .map((t) => `${t.actions.join('+')}>${t.to}`)
      .join('|'),
  )
}

/** Every case of every state is covered by exactly one rule. */
function complete(a: Automaton): boolean {
  return a.states.every((s) =>
    sensorAssignments(s.selectedSensors).every(
      (values) =>
        a.transitions.filter((t) => t.from === s.id && transitionMatches(t, s.selectedSensors, values))
          .length === 1,
    ),
  )
}

const sensorsOf = (a: Automaton, stateId: string): readonly SensorId[] =>
  a.states.find((s) => s.id === stateId)?.selectedSensors ?? []

function addSensor(a: Automaton, stateId: string, sensor: SensorId): Automaton {
  const selected = ok(setSelectedSensors(a, stateId, [...sensorsOf(a, stateId), sensor]))
  return ok(splitOnSensor(selected, stateId, sensor, ids(selected)))
}

function removeSensor(a: Automaton, stateId: string, sensor: SensorId): Automaton {
  const selected = ok(
    setSelectedSensors(
      a,
      stateId,
      sensorsOf(a, stateId).filter((s) => s !== sensor),
    ),
  )
  return mergeOverlaps(selected, stateId, ids(selected))
}

const condition = (a: Automaton, id: string, sensor: SensorId, value: ConditionValue): Automaton =>
  ok(setRuleCondition(a, id, sensor, value, ids(a)))

const rulesOfS = (a: Automaton) =>
  a.transitions.filter((t) => t.from === 'S').map((t) => [t.id, t.conditions] as const)

describe('complete rule sets (PD-046)', () => {
  it('0, 1 and 2 sensors mean 1, 2 and 4 rules; „Bambus?“ has three answers', () => {
    expect(caseCount({ selectedSensors: [] })).toBe(1)
    expect(caseCount({ selectedSensors: ['rockFront'] })).toBe(2)
    expect(caseCount({ selectedSensors: ['rockFront', 'onBlossom'] })).toBe(4)
    expect(caseCount({ selectedSensors: ['rockFront', 'blossomKind'] })).toBe(6)
  })

  it('fills every uncovered case with a rule without action that stops, and keeps a complete program', () => {
    const empty: Automaton = {
      startStateId: 'S',
      states: [{ id: 'S', name: 'Los', selectedSensors: [] }],
      transitions: [],
    }
    expect(hasMissingCase(empty, 'S')).toBe(true)
    const filled = completeRules(empty, ids(empty))
    expect(filled.transitions).toEqual([
      { id: 't1', from: 'S', to: STOP_STATE_ID, conditions: {}, actions: [] },
    ])
    expect(hasMissingCase(filled, 'S')).toBe(false)
    expect(completeRules(filled, ids(filled))).toBe(filled)
    const gap = one(
      ['rockFront'],
      [{ id: 'r', to: 'S', conditions: { rockFront: false }, actions: ['move'] }],
    )
    const fixed = completeRules(gap, ids(gap))
    expect(fixed.transitions.map((t) => [t.id, t.conditions])).toEqual([
      ['r', { rockFront: false }],
      ['t1', { rockFront: true }],
      ['b1', {}],
    ])
  })

  it('selecting a sensor splits every rule into one per answer with the same actions and next state', () => {
    const a = one([], [{ id: 'r', to: 'B', conditions: {}, actions: ['move', 'turnLeft'] }])
    const split = addSensor(a, 'S', 'rockFront')
    expect(split.transitions.filter((t) => t.from === 'S')).toEqual([
      { id: 'r', from: 'S', to: 'B', conditions: { rockFront: true }, actions: ['move', 'turnLeft'] },
      { id: 't1', from: 'S', to: 'B', conditions: { rockFront: false }, actions: ['move', 'turnLeft'] },
    ])
    const two = addSensor(split, 'S', 'onBlossom')
    expect(two.transitions.filter((t) => t.from === 'S')).toHaveLength(4)
    expect(complete(two)).toBe(true)
    expect(behaviour(two, 'S', ['rockFront', 'onBlossom'])).toEqual(
      behaviour(a, 'S', ['rockFront', 'onBlossom']),
    )
  })

  it('adding a sensor and removing it again gives back the same program', () => {
    const a = one(
      ['rockFront'],
      [
        { id: 'r1', to: 'S', conditions: { rockFront: false }, actions: ['move'] },
        { id: 'r2', to: STOP_STATE_ID, conditions: { rockFront: true }, actions: [] },
      ],
    )
    for (const sensor of ['onBlossom', 'blossomKind', 'bonsaiFront'] as const) {
      expect(removeSensor(addSensor(a, 'S', sensor), 'S', sensor)).toEqual(a)
    }
    // Also with „egal“ set and taken back in between.
    const added = addSensor(a, 'S', 'onBlossom')
    const changed = condition(condition(added, 'r1', 'onBlossom', 'any'), 'r1', 'onBlossom', true)
    expect(behaviour(changed, 'S', ['rockFront', 'onBlossom'])).toEqual(
      behaviour(a, 'S', ['rockFront', 'onBlossom']),
    )
    expect(behaviour(removeSensor(changed, 'S', 'onBlossom'), 'S', ['rockFront'])).toEqual(
      behaviour(a, 'S', ['rockFront']),
    )
  })

  it('removing a sensor merges the rules that then stand for the same case; the earlier one wins', () => {
    const a = one(
      ['rockFront'],
      [
        { id: 'r1', to: STOP_STATE_ID, conditions: { rockFront: true }, actions: [] },
        { id: 'r2', to: 'S', conditions: { rockFront: false }, actions: ['move'] },
      ],
    )
    expect(removeSensor(a, 'S', 'rockFront').transitions.filter((t) => t.from === 'S')).toEqual([
      { id: 'r1', from: 'S', to: STOP_STATE_ID, conditions: {}, actions: [] },
    ])
  })

  it('„egal“ removes the rules it now covers; an answer instead of „egal“ copies the rule', () => {
    const start = one([], [{ id: 'r', to: 'S', conditions: {}, actions: ['move'] }])
    const a = addSensor(addSensor(start, 'S', 'rockFront'), 'S', 'onBlossom')
    expect(rulesOfS(a)).toEqual([
      ['r', { rockFront: true, onBlossom: true }],
      ['t2', { rockFront: true, onBlossom: false }],
      ['t1', { rockFront: false, onBlossom: true }],
      ['t3', { rockFront: false, onBlossom: false }],
    ])
    const any = condition(a, 'r', 'rockFront', 'any')
    expect(rulesOfS(any)).toEqual([
      ['r', { rockFront: 'any', onBlossom: true }],
      ['t2', { rockFront: true, onBlossom: false }],
      ['t3', { rockFront: false, onBlossom: false }],
    ])
    expect(complete(any)).toBe(true)
    const back = condition(any, 'r', 'rockFront', false)
    expect(rulesOfS(back)).toEqual([
      ['r', { rockFront: false, onBlossom: true }],
      ['t1', { rockFront: true, onBlossom: true }],
      ['t2', { rockFront: true, onBlossom: false }],
      ['t3', { rockFront: false, onBlossom: false }],
    ])
    expect(complete(back)).toBe(true)
  })

  it('changing „ja“ to „nein“ swaps the two cases between the rules', () => {
    const a = one(
      ['rockFront'],
      [
        { id: 'free', to: 'S', conditions: { rockFront: true }, actions: ['move'] },
        { id: 'rock', to: STOP_STATE_ID, conditions: { rockFront: false }, actions: [] },
      ],
    )
    expect(rulesOfS(condition(a, 'free', 'rockFront', false))).toEqual([
      ['free', { rockFront: false }],
      ['rock', { rockFront: true }],
    ])
  })

  it('keeps every state complete through any sequence of edits', () => {
    const empty = one([], [])
    let a = completeRules(empty, ids(empty))
    const sensors: SensorId[] = ['rockFront', 'onBlossom', 'bonsaiFront', 'blossomKind']
    const booleans: ConditionValue[] = [true, false, 'any']
    const kinds: ConditionValue[] = ['any', 'none', 'pink', 'white']
    let seed = 7
    const next = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed % n
    }
    for (let step = 0; step < 400; step++) {
      const selected = sensorsOf(a, 'S')
      const sensor = sensors[next(sensors.length)] ?? 'rockFront'
      const choice = next(3)
      if (choice === 0 && !selected.includes(sensor)) {
        const other =
          sensor === 'onBlossom' ? 'blossomKind' : sensor === 'blossomKind' ? 'onBlossom' : undefined
        if (other !== undefined && selected.includes(other)) continue
        const withSensor = ok(setSelectedSensors(a, 'S', [...selected, sensor]))
        const split = splitOnSensor(withSensor, 'S', sensor, ids(withSensor))
        if (split.ok) a = split.automaton
      } else if (choice === 1 && selected.includes(sensor)) {
        a = removeSensor(a, 'S', sensor)
      } else if (selected.length > 0) {
        const own = a.transitions.filter((t) => t.from === 'S')
        const rule = own[next(own.length)]
        const s = selected[next(selected.length)] ?? 'rockFront'
        const domain = s === 'blossomKind' ? kinds : booleans
        const value = domain[next(domain.length)] ?? 'any'
        if (rule !== undefined) a = condition(a, rule.id, s, value)
      }
      expect(complete(a), `step ${String(step)}`).toBe(true)
    }
  })

  it('refuses a sensor that would need more rules than a state may have', () => {
    let a = one([], [{ id: 'r', to: STOP_STATE_ID, conditions: {}, actions: [] }])
    for (const s of ['rockFront', 'rockLeft', 'rockRight', 'bonsaiFront'] as const) a = addSensor(a, 'S', s)
    const selected = ok(setSelectedSensors(a, 'S', [...sensorsOf(a, 'S'), 'blossomKind']))
    expect(splitOnSensor(selected, 'S', 'blossomKind', ids(selected)).ok).toBe(false)
  })

  it('leaves acceptors alone', () => {
    const acceptor = createAcceptor('s1', 'Lesen', false)
    expect(completeRules(acceptor, ids(acceptor))).toBe(acceptor)
  })
})

describe('merging rules of older files (PD-046, ADR-112)', () => {
  it('two partly overlapping rules: the earlier keeps the shared case, the later keeps the rest', () => {
    const older = one(
      ['rockFront', 'onBlossom'],
      [
        {
          id: 'a',
          to: STOP_STATE_ID,
          conditions: { rockFront: true, onBlossom: 'any' },
          actions: ['turnLeft'],
        },
        { id: 'b', to: 'B', conditions: { rockFront: 'any', onBlossom: true }, actions: ['pickBlossom'] },
      ],
    )
    const merged = mergeOverlaps(older, 'S', ids(older))
    expect(rulesOfS(merged)).toEqual([
      ['a', { rockFront: true, onBlossom: 'any' }],
      ['b', { rockFront: false, onBlossom: true }],
    ])
  })

  it('property: every case keeps the rule that came first, and no two rules overlap (300 seeds)', () => {
    const sensors: SensorId[] = ['rockFront', 'onBlossom', 'bonsaiFront']
    const values: ConditionValue[] = [true, false, 'any']
    for (let seed = 1; seed <= 300; seed++) {
      const r = prng(seed)
      const next = (n: number) => r.int(n)
      const rules = Array.from({ length: 1 + next(5) }, (_, i) => ({
        id: `r${String(i)}`,
        to: next(2) === 0 ? STOP_STATE_ID : 'B',
        conditions: Object.fromEntries(sensors.map((s) => [s, values[next(3)] ?? 'any'])),
        actions: [(['move', 'turnLeft', 'turnRight'] as const)[next(3)] ?? 'move'],
      }))
      const older = one(sensors, rules)
      const merged = mergeOverlaps(older, 'S', ids(older))
      const own = (a: Automaton) => a.transitions.filter((t) => t.from === 'S')
      for (const assignment of sensorAssignments(sensors)) {
        const before = own(older).find((t) => transitionMatches(t, sensors, assignment))
        const after = own(merged).filter((t) => transitionMatches(t, sensors, assignment))
        expect(after.length, `seed ${String(seed)}`).toBe(before === undefined ? 0 : 1)
        if (before !== undefined)
          expect([after[0]?.to, after[0]?.actions]).toEqual([before.to, before.actions])
      }
    }
  })
})

describe('rule-case helpers at their edges (PD-046)', () => {
  it('a new program does nothing yet until a rule acts or leads to another state', async () => {
    const { doesNothingYet } = await import('./rule-cases')
    const empty = one([], [])
    const fresh = completeRules(empty, ids(empty))
    expect(doesNothingYet(fresh)).toBe(true)
    const acting = one([], [{ id: 'r', to: STOP_STATE_ID, conditions: {}, actions: ['move'] }])
    expect(doesNothingYet(acting)).toBe(false)
    const moving = one([], [{ id: 'r', to: 'B', conditions: {}, actions: [] }])
    expect(doesNothingYet(moving)).toBe(false)
  })

  it('reports no missing case for an unknown state or an acceptor', () => {
    const empty = one(['rockFront'], [])
    expect(hasMissingCase(empty, 'S')).toBe(true)
    expect(hasMissingCase(empty, 'nope')).toBe(false)
    expect(hasMissingCase(createAcceptor('s1', 'Lesen', false), 's1')).toBe(false)
  })

  it('a selected sensor missing from a rule counts as „egal“ and is split like one', () => {
    const older = one(['rockFront'], [{ id: 'r', to: 'B', conditions: {}, actions: ['move'] }])
    expect(hasMissingCase(older, 'S')).toBe(false)
    const split = ok(splitOnSensor(older, 'S', 'rockFront', ids(older)))
    expect(rulesOfS(split)).toEqual([
      ['r', { rockFront: true }],
      ['t1', { rockFront: false }],
    ])
  })

  it('splitting keeps a rule that already has an answer for the sensor', () => {
    const a = one(
      ['rockFront'],
      [
        { id: 'r1', to: 'B', conditions: { rockFront: true }, actions: ['move'] },
        { id: 'r2', to: 'S', conditions: { rockFront: 'any' }, actions: ['turnLeft'] },
      ],
    )
    const split = ok(splitOnSensor(a, 'S', 'rockFront', ids(a)))
    expect(split.transitions.filter((t) => t.from === 'S')).toEqual([
      a.transitions[0],
      { id: 'r2', from: 'S', to: 'S', conditions: { rockFront: true }, actions: ['turnLeft'] },
      { id: 't1', from: 'S', to: 'S', conditions: { rockFront: false }, actions: ['turnLeft'] },
    ])
  })

  it('merging leaves an unknown state and a program without overlaps unchanged', () => {
    const a = one(
      ['rockFront'],
      [
        { id: 'r1', to: 'B', conditions: { rockFront: true }, actions: ['move'] },
        { id: 'r2', to: 'S', conditions: { rockFront: false }, actions: [] },
      ],
    )
    expect(mergeOverlaps(a, 'nope', ids(a))).toBe(a)
    expect(mergeOverlaps(a, 'S', ids(a))).toBe(a)
  })

  it('setting the same value again changes nothing', () => {
    const a = one(['rockFront'], [{ id: 'r', to: 'B', conditions: { rockFront: 'any' }, actions: [] }])
    expect(ok(setRuleCondition(a, 'r', 'rockFront', 'any', ids(a)))).toBe(a)
  })

  it('treats an unknown rule or a sensor the state does not read as programming errors', () => {
    const a = one(['rockFront'], [{ id: 'r', to: 'B', conditions: { rockFront: 'any' }, actions: [] }])
    expect(() => setRuleCondition(a, 'nope', 'rockFront', true, ids(a))).toThrow('unknown transition nope')
    expect(() => setRuleCondition(a, 'r', 'onBlossom', true, ids(a))).toThrow('not selected')
  })

  it('refuses an answer instead of „egal“ that would need a 33rd rule (PD-007)', () => {
    // Four yes/no sensors and „Bambus?“: 48 cases, here covered by 16 rules with „Bambus?“ = „egal“.
    const booleans = ['rockFront', 'rockLeft', 'rockRight', 'bonsaiFront'] as const
    const sensors: SensorId[] = [...booleans, 'blossomKind']
    const rules = sensorAssignments([...booleans]).map((values, i) => ({
      id: `r${String(i)}`,
      to: STOP_STATE_ID,
      conditions: { ...values, blossomKind: 'any' as const },
      actions: [],
    }))
    let a = one(sensors, rules)
    // Each answer instead of „egal“ copies the rule for the two other answers: 16 + 8 × 2 = 32.
    for (let i = 0; i < 8; i++) a = condition(a, `r${String(i)}`, 'blossomKind', 'none')
    expect(a.transitions.filter((t) => t.from === 'S')).toHaveLength(32)
    expect(complete(a)).toBe(true)
    expect(setRuleCondition(a, 'r8', 'blossomKind', 'none', ids(a))).toEqual({
      ok: false,
      diagnostic: {
        code: 'LIMIT_EXCEEDED',
        severity: 'error',
        target: { kind: 'state', id: 'S' },
        params: { limit: 'transitionsPerStateMax', actual: 34, max: 32 },
      },
    })
  })
})
