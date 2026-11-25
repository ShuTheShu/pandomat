import { describe, expect, it } from 'vitest'
import type { Automaton, World } from '../core/types'
import { runToCompletion } from './headless'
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
