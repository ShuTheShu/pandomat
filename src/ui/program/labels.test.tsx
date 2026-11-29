// German labels of program elements: names instead of ids in every text (labels.ts). A `.tsx` file
// because the jsdom project picks up only `.tsx` tests under `src/ui`.
import { describe, expect, it } from 'vitest'
import { error, type Diagnostic } from '../../core/diagnostics'
import type { Automaton, Transition } from '../../core/types'
import {
  actionSummary,
  conditionSummary,
  describeDiagnostic,
  diagnosticsFor,
  overlappingRules,
  ruleGuideKey,
  ruleLabel,
  ruleSentence,
  runErrorAt,
  stateName,
} from './labels'

/** „Suchen“ looks for a blossom; „Ernten“ picks it and stops. */
const search: Automaton = {
  startStateId: 's1',
  states: [
    { id: 's1', name: 'Suchen', selectedSensors: ['rockFront', 'onBlossom'] },
    { id: 's2', name: 'Ernten', selectedSensors: [] },
  ],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { rockFront: false, onBlossom: false }, actions: ['move'] },
    {
      id: 't2',
      from: 's1',
      to: 's1',
      conditions: { rockFront: true, onBlossom: 'any' },
      actions: ['turnLeft'],
    },
    { id: 't3', from: 's1', to: 's2', conditions: { onBlossom: true }, actions: [] },
    { id: 't4', from: 's2', to: 'STOP', conditions: {}, actions: ['pickBlossom', 'turnRight'] },
  ],
}

function transition(id: string): Transition {
  const found = search.transitions.find((x) => x.id === id)
  if (found === undefined) throw new Error(id)
  return found
}

const diagnostic = (code: Diagnostic['code'], params: Diagnostic['params'], target: Diagnostic['target']) =>
  error(code, target, params)

describe('names of states and rules (ids never appear in the UI)', () => {
  it('names the stop state „Stopp“ and keeps an unknown id as it is', () => {
    expect(stateName(search, 'STOP')).toBe('Stopp')
    expect(stateName(search, 's2')).toBe('Ernten')
    expect(stateName(search, 'gone')).toBe('gone')
    expect(ruleLabel(search, 't3')).toBe('Regel 3 in „Suchen“')
    expect(ruleLabel(search, 'gone')).toBe('gone')
  })

  it('PD-013 addresses rule controls by position for the level guides', () => {
    expect(ruleGuideKey(search, 't2', 'condition', 'rockFront')).toBe('condition-0-1-rockFront')
    expect(ruleGuideKey(search, 't4', 'target')).toBe('target-1-0')
    expect(ruleGuideKey(search, 'gone', 'action')).toBeUndefined()
  })

  it('summarises conditions without „egal“ and actions in order', () => {
    expect(conditionSummary(search, transition('t1'))).toBe('Felsen vorne: nein · Auf Bambus: nein')
    expect(conditionSummary(search, transition('t2'))).toBe('Felsen vorne: ja')
    expect(conditionSummary(search, transition('t4'))).toBe('immer')
    expect(actionSummary(transition('t4'))).toBe('Bambus ernten, Rechts drehen')
    expect(actionSummary(transition('t3'))).toBe('keine Aktion')
  })

  it('reads a whole rule as one sentence, with „gesperrt“ where it is locked', () => {
    expect(ruleSentence(search, transition('t1'), false)).toBe(
      'Regel 1 von „Suchen“: wenn Felsen vorne nein und Auf Bambus nein, dann Vorwärts, weiter mit „Suchen“',
    )
    expect(ruleSentence(search, transition('t4'), true)).toBe(
      'Regel 1 von „Ernten“: immer Bambus ernten, Rechts drehen, weiter mit „Stopp“, gesperrt',
    )
  })
})

describe('diagnostic texts with names (ADR-103, PD-049)', () => {
  it('names the rules of an overlap and the state of a runtime error', () => {
    const overlap = diagnostic(
      'OVERLAPPING_TRANSITIONS',
      { first: 't1', second: 't3' },
      { kind: 'state', id: 's1' },
    )
    expect(describeDiagnostic(search, overlap).detail).toBe(
      'Die Regeln Regel 1 in „Suchen“ und Regel 3 in „Suchen“ können gleichzeitig zutreffen. In jeder Situation darf nur eine Regel passen.',
    )
    const ambiguous = diagnostic(
      'AMBIGUOUS_TRANSITION',
      { step: 4, stateId: 's1', transitionIds: 't1,t2' },
      { kind: 'state', id: 's1' },
    )
    expect(describeDiagnostic(search, ambiguous).detail).toBe(
      'Schritt 4: Im Zustand „Suchen“ passen mehrere Regeln gleichzeitig (Regel 1 in „Suchen“, Regel 2 in „Suchen“).',
    )
  })

  it('names a withheld sensor; an unknown sensor name stays out of the text', () => {
    const known = diagnostic('SENSOR_NOT_AVAILABLE', { sensor: 'onBlossom' }, { kind: 'state', id: 's1' })
    expect(describeDiagnostic(search, known).detail).toBe(
      'In diesem Level hat der Panda den Sensor „Auf Bambus“ nicht. Nimm bei diesem Zustand den Haken bei „Auf Bambus“ weg.',
    )
    const unknown = diagnostic('SENSOR_NOT_AVAILABLE', { sensor: 'radar' }, { kind: 'state', id: 's1' })
    expect(describeDiagnostic(search, unknown).detail).toBe(
      'In diesem Level hat der Panda den Sensor radar nicht. Nimm bei diesem Zustand den Haken bei radar weg.',
    )
  })

  it('PD-049 says where a failed action happened only when step, rule and action are known', () => {
    const at = { step: 2, transitionId: 't4', actionIndex: 1, x: 0, y: 0 }
    expect(runErrorAt(search, diagnostic('BLOCKED_BY_ROCK', at, { kind: 'transition', id: 't4' }))).toBe(
      'Schritt 2, Regel 1 in „Ernten“, 2. Aktion „Rechts drehen“',
    )
    const beyond = { ...at, actionIndex: 5 }
    expect(
      runErrorAt(search, diagnostic('BLOCKED_BY_ROCK', beyond, { kind: 'transition', id: 't4' })),
    ).toBeUndefined()
    const noStep = { transitionId: 't4', actionIndex: 0, x: 1, y: 2 }
    const blocked = diagnostic('BLOCKED_BY_ROCK', noStep, { kind: 'transition', id: 't4' })
    expect(runErrorAt(search, blocked)).toBeUndefined()
  })

  it('#18 names the missing case in words; unreadable cases fall back to the general text', () => {
    const missing = (params: Diagnostic['params']) =>
      describeDiagnostic(search, diagnostic('INCOMPLETE_COVERAGE', params, { kind: 'state', id: 's1' }))
        .detail
    expect(missing({ missing: 'rockFront=true,onBlossom=false', moreCount: 2 })).toBe(
      'Was soll der Panda in „Suchen“ tun bei „Felsen vorne: ja · Auf Bambus: nein“? Dafür fehlt eine Regel – und für 2 weitere Fälle.',
    )
    expect(missing({ missing: 'rockFront=true' })).toBe(
      'Was soll der Panda in „Suchen“ tun bei „Felsen vorne: ja“? Dafür fehlt eine Regel.',
    )
    expect(missing({ missing: 'radar=true' })).toBe('Für manche Fälle gibt es keine Regel.')
    expect(missing({ missingCount: 3 })).toBe('Für manche Fälle gibt es keine Regel.')
  })
})

describe('diagnostics of one state and overlapping rules', () => {
  const ofState = diagnostic('UNREACHABLE_STATE', {}, { kind: 'state', id: 's2' })
  const ofRule = diagnostic('MULTIPLE_ACTIONS', { count: 2, max: 1 }, { kind: 'transition', id: 't4' })
  const ofOther = diagnostic('MULTIPLE_ACTIONS', { count: 2, max: 1 }, { kind: 'transition', id: 't1' })
  const ofProgram = diagnostic('STOP_UNREACHABLE', {}, { kind: 'automaton' })

  it('collects the notes of a state and of its own rules, not of other states or the program', () => {
    expect(diagnosticsFor(search, [ofState, ofRule, ofOther, ofProgram], 's2')).toEqual([ofState, ofRule])
    expect(diagnosticsFor(search, [ofState, ofRule, ofOther, ofProgram], 's1')).toEqual([ofOther])
  })

  it('marks both rules of every overlap and nothing else', () => {
    const overlap = diagnostic(
      'OVERLAPPING_TRANSITIONS',
      { first: 't1', second: 't3' },
      { kind: 'state', id: 's1' },
    )
    const broken = diagnostic('OVERLAPPING_TRANSITIONS', { first: 7 }, { kind: 'state', id: 's1' })
    expect([...overlappingRules([overlap, broken, ofRule])]).toEqual(['t1', 't3'])
  })
})
