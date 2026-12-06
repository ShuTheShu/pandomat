// Step-by-step guides (PD-013): every check, the current step and the texts.
import { describe, expect, it } from 'vitest'
import {
  currentGuideStep,
  guideTargetKey,
  guideText,
  RUN_HINT_TARGETS,
  runHint,
  stepDone,
  type GuideTarget,
  type LevelGuide,
} from './guide'
import type { Automaton } from './types'

const a: Automaton = {
  startStateId: 's1',
  states: [
    { id: 's1', name: 'Laufen', selectedSensors: ['rockFront'] },
    { id: 's2', name: 'Halten', selectedSensors: [] },
  ],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}
const idle = { ran: false, passed: false }

describe('guide checks', () => {
  it('checks the program and the run', () => {
    expect(stepDone({ type: 'stateCount', min: 2 }, a, idle, false)).toBe(true)
    expect(stepDone({ type: 'sensors', state: 0, sensors: ['rockFront'] }, a, idle, false)).toBe(true)
    expect(stepDone({ type: 'sensors', state: 1, sensors: ['rockFront'] }, a, idle, false)).toBe(false)
    expect(stepDone({ type: 'ruleCount', state: 0, min: 2 }, a, idle, false)).toBe(true)
    expect(stepDone({ type: 'ruleCount', state: 5, min: 1 }, a, idle, false)).toBe(false)
    expect(
      stepDone({ type: 'condition', state: 0, rule: 1, sensor: 'rockFront', value: true }, a, idle, false),
    ).toBe(true)
    expect(stepDone({ type: 'action', state: 0, rule: 1, action: null }, a, idle, false)).toBe(true)
    expect(stepDone({ type: 'action', state: 1, rule: 0, action: 'move' }, a, idle, false)).toBe(false)
    expect(stepDone({ type: 'target', state: 0, rule: 1, to: -1 }, a, idle, false)).toBe(true)
    expect(stepDone({ type: 'target', state: 0, rule: 0, to: 0 }, a, idle, false)).toBe(true)
    expect(stepDone({ type: 'target', state: 0, rule: 0, to: 7 }, a, idle, false)).toBe(false)
    expect(stepDone({ type: 'confirm' }, a, idle, true)).toBe(true)
    expect(stepDone({ type: 'ran' }, a, { ran: true, passed: false }, false)).toBe(true)
    expect(stepDone({ type: 'passed' }, a, idle, false)).toBe(false)
  })

  it('checks the names, next states and ends of an acceptor (the conversions, PD-079)', () => {
    const dfa: Automaton = {
      kind: 'acceptor',
      startStateId: 'd0',
      states: [
        { id: 'd0', name: 'A', selectedSensors: ['blossomKind'], accepting: false },
        { id: 'd1', name: 'a + b', selectedSensors: ['blossomKind'], accepting: true },
      ],
      transitions: [
        { id: 'r1', from: 'd0', to: 'd1', conditions: { blossomKind: 'pink' }, actions: ['move'] },
        // A jump never counts as the rule for a symbol.
        { id: 'j1', from: 'd0', to: 'd0', conditions: { blossomKind: 'any' }, actions: [] },
      ],
    }
    expect(stepDone({ type: 'stateName', state: 1, name: 'A+B' }, dfa, idle, false)).toBe(true)
    expect(stepDone({ type: 'stateName', state: 0, name: 'A+B' }, dfa, idle, false)).toBe(false)
    expect(stepDone({ type: 'stateName', state: 4, name: 'A' }, dfa, idle, false)).toBe(false)
    expect(stepDone({ type: 'symbolTarget', state: 0, symbol: 'pink', to: 1 }, dfa, idle, false)).toBe(true)
    expect(stepDone({ type: 'symbolTarget', state: 0, symbol: 'none', to: 0 }, dfa, idle, false)).toBe(false)
    expect(stepDone({ type: 'symbolTarget', state: 0, symbol: 'pink', to: 3 }, dfa, idle, false)).toBe(false)
    expect(stepDone({ type: 'accepting', state: 1, value: true }, dfa, idle, false)).toBe(true)
    expect(stepDone({ type: 'accepting', state: 0, value: true }, dfa, idle, false)).toBe(false)
    // Any rule of the state counts: the jump of d0 to itself, r1 reading a bamboo to d1.
    expect(stepDone({ type: 'rule', state: 0, read: 'jump', to: 0 }, dfa, idle, false)).toBe(true)
    expect(stepDone({ type: 'rule', state: 0, read: 'jump', to: 1 }, dfa, idle, false)).toBe(false)
    expect(stepDone({ type: 'rule', state: 0, read: 'pink', to: 1 }, dfa, idle, false)).toBe(true)
    expect(stepDone({ type: 'rule', state: 0, read: 'pink', to: 0 }, dfa, idle, false)).toBe(false)
    expect(stepDone({ type: 'rule', state: 0, read: 'none', to: 1 }, dfa, idle, false)).toBe(false)
    expect(stepDone({ type: 'rule', state: 1, read: 'jump', to: 0 }, dfa, idle, false)).toBe(false)
    expect(stepDone({ type: 'rule', state: 0, read: 'jump', to: 5 }, dfa, idle, false)).toBe(false)
    expect(guideTargetKey({ kind: 'symbolTarget', state: 2, symbol: 'none' })).toBe('symbolTarget-2-none')
    expect(guideTargetKey({ kind: 'endOfWord', state: 3 })).toBe('endOfWord-3')
  })

  it('the current step is the first open one; finished guides point behind the last step', () => {
    const guide: LevelGuide = {
      mode: 'tutorial',
      steps: [
        { text: 'Info', target: { kind: 'none' }, done: { type: 'confirm' } },
        { text: 'Teste', target: { kind: 'testWorld' }, done: { type: 'passed' } },
      ],
    }
    expect(currentGuideStep(guide, a, idle, new Set())).toBe(0)
    expect(currentGuideStep(guide, a, idle, new Set([0]))).toBe(1)
    expect(currentGuideStep(guide, a, { ran: true, passed: true }, new Set([0]))).toBe(2)
  })

  it('names targets and fills in state names', () => {
    const targets: GuideTarget[] = [
      { kind: 'addState' },
      { kind: 'step' },
      { kind: 'stateName', state: 1 },
      { kind: 'addRule', state: 0 },
      { kind: 'sensor', state: 0, sensor: 'onBlossom' },
      { kind: 'condition', state: 0, rule: 1, sensor: 'rockFront' },
      { kind: 'action', state: 1, rule: 0 },
      { kind: 'action', state: 1, rule: 0, index: 2 },
      { kind: 'target', state: 0, rule: 2 },
      { kind: 'runTable' },
    ]
    expect(targets.map(guideTargetKey)).toEqual([
      'addState',
      'step',
      'stateName-1',
      'addRule-0',
      'sensor-0-onBlossom',
      'condition-0-1-rockFront',
      'action-1-0-0',
      'action-1-0-2',
      'target-0-2',
      'run-table',
    ])
    expect(guideText('Von {state0} nach {state2}', a, (n) => `Zustand ${String(n + 1)}`)).toBe(
      'Von Laufen nach Zustand 3',
    )
  })
})

describe('run hints while testing (ADR-043)', () => {
  const guide: LevelGuide = {
    mode: 'onRequest',
    steps: [
      { text: 'Regel', target: { kind: 'addRule', state: 0 }, done: { type: 'ruleCount', state: 0, min: 1 } },
      { text: 'Testen', target: { kind: 'testWorld' }, done: { type: 'passed' } },
    ],
  }

  it('leaves building steps alone, also while a test runs', () => {
    expect(runHint(guide, 0, { ...idle, phase: 'running' })).toBeUndefined()
  })

  it('follows the run at the test step', () => {
    expect(runHint(guide, 1, idle)).toBeUndefined()
    expect(runHint(guide, 1, { ...idle, phase: 'ready' })).toBeUndefined()
    expect(runHint(guide, 1, { ...idle, phase: 'running' })).toBe('watch')
    expect(runHint(guide, 1, { ...idle, phase: 'paused' })).toBe('resume')
    expect(runHint(guide, 1, { ...idle, phase: 'ended', failed: true })).toBe('debug')
    // After "… debuggen" there is no run any more: now step through it.
    expect(runHint(guide, 1, { ...idle, phase: 'none', failed: true })).toBe('step')
    expect(runHint(guide, 1, { ...idle, phase: 'ready', failed: true })).toBe('step')
    expect(runHint(guide, 1, { ...idle, phase: 'paused', failed: true })).toBe('step')
    expect(runHint(guide, 1, { ...idle, phase: 'running', failed: true })).toBe('watch')
  })

  it('points to another world once the chosen one passed, until the level is completed (PD-051)', () => {
    const passed = { ran: true, passed: true, phase: 'ended' as const }
    expect(runHint(guide, 2, passed)).toBe('otherWorld')
    expect(runHint(guide, 2, { ...passed, levelDone: true })).toBeUndefined()
    expect(RUN_HINT_TARGETS.watch).toBe('world')
  })
})

describe('guide checks on parts the program does not have yet (PD-013)', () => {
  it('a sensor, condition or action step on a missing state stays open', () => {
    expect(stepDone({ type: 'sensors', state: 4, sensors: ['rockFront'] }, a, idle, false)).toBe(false)
    expect(
      stepDone({ type: 'condition', state: 4, rule: 0, sensor: 'rockFront', value: true }, a, idle, false),
    ).toBe(false)
    expect(stepDone({ type: 'action', state: 4, rule: 0, action: 'move' }, a, idle, false)).toBe(false)
  })

  it('a sensor the rule does not read counts as „egal“', () => {
    const condition = (value: boolean | 'any') =>
      stepDone({ type: 'condition', state: 0, rule: 0, sensor: 'onBlossom', value }, a, idle, false)
    expect(condition('any')).toBe(true)
    expect(condition(true)).toBe(false)
  })

  it('an action step at a later position of the sequence checks that position', () => {
    const two: Automaton = {
      ...a,
      transitions: [{ ...a.transitions[0]!, actions: ['move', 'turnLeft'] }, ...a.transitions.slice(1)],
    }
    const at = (index: number, action: 'turnLeft' | null) =>
      stepDone({ type: 'action', state: 0, rule: 0, index, action }, two, idle, false)
    expect(at(1, 'turnLeft')).toBe(true)
    expect(at(1, null)).toBe(false)
    expect(at(2, null)).toBe(true)
  })
})
