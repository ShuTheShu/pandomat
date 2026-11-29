// Simulation controller edge cases (PD-005, PD-006, PD-049, ADR-035, ADR-103): failing steps, refused
// starts, single steps while running, direct control and the paw trail.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Automaton, World } from '../core/types'
import {
  createSimulationStore,
  runFinished,
  simulationActive,
  simulationTrail,
  stepFrames,
} from './simulation'

/** Panda at (0,1) looking east, a rock at (2,1). */
const world: World = {
  width: 5,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [{ x: 2, y: 1 }],
  bonsais: [],
  blossoms: [],
}

const oneRule = (actions: Automaton['transitions'][number]['actions'], to = 's1'): Automaton => ({
  startStateId: 's1',
  states: [{ id: 's1', name: 'Zustand 1', selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to, conditions: {}, actions }],
})

function simulation(automaton: Automaton, options: { practiceLimit?: number } = {}) {
  const store = createSimulationStore({
    world: () => world,
    automaton: () => automaton,
    ...(options.practiceLimit === undefined ? {} : { practiceLimit: () => options.practiceLimit }),
  })
  return () => store.getState()
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('failing steps (PD-049)', () => {
  it('plays a failing step up to the action where the panda got stuck and rolls the world back', () => {
    // The second "move" runs into the rock.
    const sim = simulation(oneRule(['move', 'move']))
    sim().stepForward()
    const snapshot = sim().run?.snapshot
    expect(snapshot?.status).toBe('error')
    expect(snapshot?.world).toEqual(world)
    expect(sim().animation?.frames.map((w) => w.panda.x)).toEqual([0, 1])
    expect(sim().animation?.trails).toHaveLength(2)
    expect(runFinished(sim())).toBe(true)
    // The trail of the shown run is the same object for the same snapshot (stable selectors).
    expect(simulationTrail(sim())).toBe(simulationTrail(sim()))
  })

  it('a runtime error without a failing action plays nothing new', () => {
    // "Felsen vorne?" has a rule only for "nein": with the rock ahead no rule fits.
    const automaton: Automaton = {
      startStateId: 's1',
      states: [{ id: 's1', name: 'Zustand 1', selectedSensors: ['rockFront'] }],
      transitions: [{ id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] }],
    }
    const sim = simulation(automaton)
    sim().stepForward()
    const walked = sim().animation
    expect(walked?.frames.map((w) => w.panda.x)).toEqual([0, 1])
    sim().stepForward()
    expect(sim().run?.snapshot.status).toBe('error')
    expect(sim().run?.snapshot.failedStep).toBeUndefined()
    expect(sim().animation).toBe(walked)
  })
})

describe('starting and stepping', () => {
  it('pause, step back, stop, jump and discard do nothing without a run', () => {
    const sim = simulation(oneRule(['move']))
    const before = sim()
    sim().pause()
    sim().stepBack()
    sim().stop()
    sim().jumpTo(3)
    sim().discardRun()
    expect(sim()).toBe(before)
    expect(sim().discarded).toBe(false)
  })

  it('has no frames for a step that cannot be replayed from the given world', () => {
    const sim = simulation(oneRule(['move']))
    sim().stepForward()
    const run = sim().run
    if (run === undefined) throw new Error('no run')
    expect(stepFrames(world, run)?.map((w) => w.panda.x)).toEqual([0, 1])
    // From the cell in front of the rock the same "move" is blocked.
    const blocked: World = { ...world, panda: { ...world.panda, x: 1 } }
    expect(stepFrames(blocked, run)).toBeUndefined()
  })

  it('a single step refuses an invalid program and says why', () => {
    const invalid: Automaton = { ...oneRule(['move']), startStateId: 'missing' }
    const sim = simulation(invalid)
    sim().stepForward()
    expect(sim().run).toBeUndefined()
    expect(sim().startErrors.length).toBeGreaterThan(0)
    expect(simulationActive(sim())).toBe(false)
    expect(runFinished(sim())).toBe(false)
  })

  it('a single step while running pauses the run and stops the clock', () => {
    const sim = simulation(oneRule(['turnLeft']))
    sim().play()
    expect(simulationActive(sim())).toBe(true)
    expect(vi.getTimerCount()).toBe(1)
    sim().stepForward()
    expect(sim().run?.snapshot).toMatchObject({ status: 'paused', step: 1 })
    expect(vi.getTimerCount()).toBe(0)
    expect(runFinished(sim())).toBe(false)
  })
})

describe('direct control (PD-009, ADR-035)', () => {
  it('takes back nothing without a direct action or while a run is shown', () => {
    const sim = simulation(oneRule(['move']))
    sim().undoDirectAction()
    expect(sim().practice).toBeUndefined()
    sim().directAction('move')
    sim().stepForward()
    sim().undoDirectAction()
    // The run replaced the practice copy; nothing is taken back while it is shown.
    expect(sim().run).toBeDefined()
    expect(sim().practiceActions).toBe(0)
    // Direct actions are ignored while a run is shown.
    sim().directAction('turnLeft')
    expect(sim().practiceLog).toEqual([])
  })

  it('stops at the action limit of the level', () => {
    const sim = simulation(oneRule(['move']), { practiceLimit: 1 })
    sim().directAction('turnLeft')
    sim().directAction('turnLeft')
    expect(sim().practiceLog).toEqual(['turnLeft'])
  })

  it('shows the paw trail of the practice copy and keeps it stable for the same actions', () => {
    const sim = simulation(oneRule(['move']))
    expect(simulationTrail(sim())).toEqual([])
    sim().directAction('move')
    sim().directAction('turnRight')
    const trail = simulationTrail(sim())
    expect(trail).toEqual([{ x: 0, y: 1, direction: 'east' }])
    expect(simulationTrail(sim())).toBe(trail)
    sim().directAction('move')
    expect(simulationTrail(sim()).map((m) => [m.x, m.y, m.direction])).toEqual([
      [0, 1, 'east'],
      [1, 1, 'south'],
    ])
    sim().undoDirectAction()
    sim().undoDirectAction()
    sim().undoDirectAction()
    expect(sim().practice).toBeUndefined()
    expect(simulationTrail(sim())).toEqual([])
  })
})
