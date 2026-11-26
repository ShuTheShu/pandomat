import { describe, expect, it } from 'vitest'
import {
  decodeCase,
  encodeCase,
  missingCase,
  sensorAssignments,
  transitionsOverlap,
  validateAutomaton,
} from './automaton'
import { codesOf } from './diagnostics'
import { SENSORS, type Automaton, type Transition } from './types'

const t = (id: string, from: string, to: string, conditions: Transition['conditions'] = {}): Transition => ({
  id,
  from,
  to,
  conditions,
  actions: [],
})

const single = (transitions: Transition[]): Automaton => ({
  startStateId: 'S0',
  states: [{ id: 'S0', name: 'Start', selectedSensors: [] }],
  transitions,
})

describe('sensor assignments (ADR-004)', () => {
  it('has 2^k assignments for k selected sensors', () => {
    expect(sensorAssignments([])).toEqual([{}])
    expect(sensorAssignments(['rockFront'])).toHaveLength(2)
    expect(sensorAssignments(SENSORS)).toHaveLength(96)
    expect(sensorAssignments(['blossomKind'], { blossomKind: ['none', 'pink'] })).toHaveLength(2)
  })

  it('overlap: equal values or any on every selected sensor', () => {
    const sel = ['rockFront', 'onBlossom'] as const
    expect(
      transitionsOverlap(
        t('a', 'S', 'S', { rockFront: true, onBlossom: 'any' }),
        t('b', 'S', 'S', { rockFront: true, onBlossom: false }),
        sel,
      ),
    ).toBe(true)
    expect(
      transitionsOverlap(
        t('a', 'S', 'S', { rockFront: true, onBlossom: 'any' }),
        t('b', 'S', 'S', { rockFront: false, onBlossom: 'any' }),
        sel,
      ),
    ).toBe(false)
  })
})

describe('validateAutomaton phase 1', () => {
  it('reports reserved STOP state ids and transitions leaving STOP (schema-violating input)', () => {
    const automaton: Automaton = {
      startStateId: 'S0',
      states: [
        { id: 'S0', name: 'Start', selectedSensors: [] },
        { id: 'STOP', name: 'Falscher Stopp', selectedSensors: [] },
      ],
      transitions: [t('t1', 'S0', 'STOP'), t('t2', 'STOP', 'S0')],
    }
    expect(codesOf(validateAutomaton(automaton).errors)).toEqual([
      'RESERVED_STATE_ID',
      'TRANSITION_FROM_STOP',
    ])
  })

  it('the start state must be a normal state', () => {
    expect(
      codesOf(validateAutomaton({ ...single([t('t1', 'S0', 'STOP')]), startStateId: 'STOP' }).errors),
    ).toEqual(['START_STATE_UNKNOWN'])
  })

  it('enforces PD-007 limits for states, transitions per state and actions', () => {
    const manyStates: Automaton = {
      startStateId: 'S0',
      states: Array.from({ length: 51 }, (_, i) => ({ id: `S${i}`, name: `Z${i}`, selectedSensors: [] })),
      transitions: [],
    }
    const manyTransitions = single(Array.from({ length: 33 }, (_, i) => t(`t${i}`, 'S0', 'STOP')))
    const manyActions = single([
      { ...t('t1', 'S0', 'STOP'), actions: Array.from({ length: 21 }, () => 'move' as const) },
    ])
    for (const [automaton, limit] of [
      [manyStates, 'statesMax'],
      [manyTransitions, 'transitionsPerStateMax'],
      [manyActions, 'actionsPerTransitionMax'],
    ] as const) {
      const { errors } = validateAutomaton(automaton)
      expect(errors.map((e) => [e.code, e.params.limit])).toEqual([['LIMIT_EXCEEDED', limit]])
    }
  })

  it('suppresses phase 2 while structural errors exist', () => {
    const automaton = single([t('t1', 'S0', 'S9'), t('t2', 'S0', 'S0')])
    const report = validateAutomaton(automaton)
    expect(codesOf(report.errors)).toEqual(['TRANSITION_TO_UNKNOWN'])
    expect(report.warnings).toEqual([])
  })
})

describe('validateAutomaton phase 2', () => {
  it('reports each overlapping pair once with sorted ids on the state', () => {
    const report = validateAutomaton(
      single([t('t2', 'S0', 'STOP'), t('t1', 'S0', 'S0'), t('t3', 'S0', 'S0')]),
    )
    expect(report.errors.map((e) => [e.target.id, e.params.first, e.params.second])).toEqual([
      ['S0', 't1', 't2'],
      ['S0', 't2', 't3'],
      ['S0', 't1', 't3'],
    ])
  })

  it('counts missing assignments for incomplete coverage', () => {
    const automaton: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'Start', selectedSensors: ['rockFront', 'onBlossom'] }],
      transitions: [t('t1', 'S0', 'STOP', { rockFront: true, onBlossom: true })],
    }
    const { warnings } = validateAutomaton(automaton)
    expect(warnings.map((w) => [w.code, w.params.missingCount])).toEqual([['INCOMPLETE_COVERAGE', 3]])
  })

  // Tester feedback #18 (ADR-103): the warning names one missing case, as short as possible.
  it('#18 names the missing case and how many other cases miss a rule', () => {
    const state = (selectedSensors: Automaton['states'][number]['selectedSensors']) => ({
      id: 'S0',
      name: 'Start',
      selectedSensors,
    })
    const coverage = (a: Automaton) =>
      validateAutomaton(a).warnings.find((w) => w.code === 'INCOMPLETE_COVERAGE')
    // Rock ahead is not handled at all: one short case, „Felsen vorne: ja“, covers both blossom values.
    const half = coverage({
      startStateId: 'S0',
      states: [state(['rockFront', 'onBlossom'])],
      transitions: [t('t1', 'S0', 'STOP', { rockFront: false, onBlossom: 'any' })],
    })
    expect(half?.params).toEqual({ missingCount: 2, missing: 'rockFront=true', moreCount: 0 })
    // Three cases are missing: „Auf Blüte: nein“ stands for two of them, one more is counted.
    const one = coverage({
      startStateId: 'S0',
      states: [state(['rockFront', 'onBlossom'])],
      transitions: [t('t1', 'S0', 'STOP', { rockFront: true, onBlossom: true })],
    })
    expect(one?.params).toEqual({ missingCount: 3, missing: 'onBlossom=false', moreCount: 1 })
    // Only one single case is missing: both sensors are named.
    const single = coverage({
      startStateId: 'S0',
      states: [state(['rockFront', 'onBlossom'])],
      transitions: [
        t('t1', 'S0', 'STOP', { rockFront: true, onBlossom: true }),
        t('t2', 'S0', 'STOP', { rockFront: false, onBlossom: 'any' }),
      ],
    })
    expect(single?.params).toEqual({
      missingCount: 1,
      missing: 'rockFront=true,onBlossom=false',
      moreCount: 0,
    })
    // No rule at all: the empty case.
    const none = coverage({ startStateId: 'S0', states: [state(['rockFront'])], transitions: [] })
    expect(none?.params).toEqual({ missingCount: 2, missing: '', moreCount: 0 })
  })

  it('#18 missingCase widens in sensor order and handles three-valued sensors', () => {
    const uncovered = [
      { blossomKind: 'white', rockFront: true },
      { blossomKind: 'white', rockFront: false },
    ] as const
    expect(missingCase(['blossomKind', 'rockFront'], uncovered)).toEqual({
      parts: [['blossomKind', 'white']],
      covers: 2,
    })
    expect(missingCase(['rockFront'], [])).toBeUndefined()
    expect(
      decodeCase(
        encodeCase([
          ['blossomKind', 'none'],
          ['rockLeft', false],
        ]),
      ),
    ).toEqual([
      ['blossomKind', 'none'],
      ['rockLeft', false],
    ])
    expect(decodeCase('')).toEqual([])
    expect(decodeCase('flower=true')).toBeUndefined()
    expect(decodeCase('rockFront=maybe')).toBeUndefined()
  })

  it('a valid program with all states reachable has no diagnostics', () => {
    const automaton: Automaton = {
      startStateId: 'S0',
      states: [
        { id: 'S0', name: 'Hin', selectedSensors: ['rockFront'] },
        { id: 'S1', name: 'Zurück', selectedSensors: [] },
      ],
      transitions: [
        t('t1', 'S0', 'S0', { rockFront: false }),
        t('t2', 'S0', 'S1', { rockFront: true }),
        t('t3', 'S1', 'STOP'),
      ],
    }
    expect(validateAutomaton(automaton)).toEqual({ errors: [], warnings: [] })
  })
})
