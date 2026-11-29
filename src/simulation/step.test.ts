import { describe, expect, it } from 'vitest'
import { validateAutomaton } from '../core/automaton'
import { LIMITS } from '../core/limits'
import type { Automaton, World } from '../core/types'
import { runToCompletion } from './headless'
import { createRun, stepForward } from './run'
import { executeStep } from './step'

const world: World = {
  width: 4,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 0, direction: 'east' },
  rocks: [],
  bonsais: [],
  blossoms: [{ x: 0, y: 0 }],
}

/** The owner's screenshot (L21): the detour around the rock turns down one cell too early. */
const detour: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Zustand 1', selectedSensors: ['rockFront', 'onBlossom'] }],
  transitions: [
    {
      id: 'r1',
      from: 's1',
      to: 's1',
      conditions: { rockFront: true, onBlossom: 'any' },
      actions: ['turnLeft', 'move', 'turnRight', 'move', 'turnRight', 'move', 'turnLeft'],
    },
    {
      id: 'r2',
      from: 's1',
      to: 'STOP',
      conditions: { rockFront: false, onBlossom: true },
      actions: ['pickBlossom'],
    },
    { id: 'r3', from: 's1', to: 's1', conditions: { rockFront: false, onBlossom: false }, actions: ['move'] },
  ],
}
const lane: World = {
  width: 9,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [{ x: 3, y: 1 }],
  bonsais: [],
  blossoms: [{ x: 6, y: 1 }],
}

describe('a failed step tells where the panda got stuck (PD-049)', () => {
  it('names the rule and the failing action and keeps the world of that moment', () => {
    const before = { ...lane, panda: { x: 2, y: 1, direction: 'east' as const } }
    const outcome = executeStep(detour, 's1', before, 3)
    if (outcome.ok) throw new Error('the step must fail')
    expect(outcome.diagnostic).toMatchObject({
      code: 'BLOCKED_BY_ROCK',
      params: { step: 3, transitionId: 'r1', actionIndex: 5, x: 3, y: 1 },
    })
    expect(outcome.failed).toMatchObject({
      step: 3,
      fromStateId: 's1',
      transitionId: 'r1',
      actionIndex: 5,
      sensorValues: { rockFront: true, onBlossom: false },
    })
    // Up, right, down: the panda stands above the rock, facing it.
    expect(outcome.failed?.world.panda).toEqual({ x: 3, y: 0, direction: 'south' })
  })

  it('the run still rolls the step back; only the snapshot carries the failed step', () => {
    const created = createRun({ automaton: detour, initialWorld: lane, maxSteps: 60 })
    if (!created.ok) throw new Error('valid program expected')
    let run = created.run
    for (let i = 0; i < 3; i++) run = stepForward(run)
    expect(run.snapshot.status).toBe('error')
    expect(run.snapshot.step).toBe(2)
    expect(run.snapshot.world.panda).toEqual({ x: 2, y: 1, direction: 'east' })
    expect(run.snapshot.lastStep?.transitionId).toBe('r3')
    expect(run.snapshot.failedStep?.transitionId).toBe('r1')
    expect(run.snapshot.failedStep?.world.panda).toEqual({ x: 3, y: 0, direction: 'south' })
  })
})

describe('a rule with the most actions (PD-007, PD-011)', () => {
  it('accepts exactly 20 actions and runs them in order as one step', () => {
    const square: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'Quadrat', selectedSensors: [] }],
      transitions: [
        {
          id: 'twenty',
          from: 'S0',
          to: 'STOP',
          conditions: {},
          // Ten times "forward, turn right": two and a half rounds of a 1 × 1 square.
          actions: Array.from({ length: 10 }, () => ['move', 'turnRight'] as const).flat(),
        },
      ],
    }
    expect(square.transitions[0]?.actions).toHaveLength(LIMITS.actionsPerTransitionMax)
    expect(validateAutomaton(square).errors).toEqual([])
    const empty: World = {
      width: 5,
      height: 5,
      topology: 'torus',
      panda: { x: 0, y: 0, direction: 'east' },
      rocks: [],
      bonsais: [],
      blossoms: [],
    }
    const outcome = executeStep(square, 'S0', empty, 1)
    expect(outcome.ok).toBe(true)
    if (!outcome.ok) return
    expect(outcome.world.panda).toEqual({ x: 1, y: 1, direction: 'west' })
    expect(outcome.record).toMatchObject({
      step: 1,
      toStateId: 'STOP',
      actions: square.transitions[0]?.actions,
    })
  })
})

describe('executeStep', () => {
  it('reports AMBIGUOUS_TRANSITION only for unvalidated, overlapping automata (PD-006)', () => {
    const overlapping: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'S', selectedSensors: ['onBlossom'] }],
      transitions: [
        { id: 'a', from: 'S0', to: 'STOP', conditions: { onBlossom: 'any' }, actions: [] },
        { id: 'b', from: 'S0', to: 'STOP', conditions: { onBlossom: true }, actions: [] },
      ],
    }
    const result = runToCompletion(overlapping, world, 5)
    expect(result).toMatchObject({
      status: 'error',
      steps: 0,
      diagnostic: { code: 'AMBIGUOUS_TRANSITION', params: { transitionIds: 'a,b', step: 1 } },
    })
  })

  it('reports NO_MATCHING_TRANSITION with the sensor values read', () => {
    const partial: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'S', selectedSensors: ['onBlossom'] }],
      transitions: [{ id: 'a', from: 'S0', to: 'STOP', conditions: { onBlossom: false }, actions: [] }],
    }
    const outcome = executeStep(partial, 'S0', world, 1)
    expect(outcome).toMatchObject({
      ok: false,
      diagnostic: { code: 'NO_MATCHING_TRANSITION', params: { onBlossom: true, stateId: 'S0' } },
    })
  })

  it('refuses to execute from STOP or unknown states (programming error)', () => {
    const automaton: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'S', selectedSensors: [] }],
      transitions: [],
    }
    expect(() => executeStep(automaton, 'STOP', world, 1)).toThrow('not a normal state')
    expect(() => executeStep(automaton, 'S7', world, 1)).toThrow('not a normal state')
  })
})
