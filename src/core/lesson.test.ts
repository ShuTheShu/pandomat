// "Probier es aus" in an introduction (ADR-046): renamed states, the view of the example and the
// program checks of the guides.
import { describe, expect, it } from 'vitest'
import { lessonTaskDone, worldTaskDone, type LessonCheck } from './lesson'
import type { Automaton, AutomatonState, World } from './types'

const first: AutomatonState = { id: 's1', name: 'Zustand 1', selectedSensors: [] }
const second: AutomatonState = { id: 's2', name: 'Zustand 2', selectedSensors: [] }
const a: Automaton = {
  startStateId: 's1',
  states: [first, second],
  transitions: [{ id: 't1', from: 's1', to: 's2', conditions: {}, actions: ['turnLeft'] }],
}
const withStates = (...states: AutomatonState[]): Automaton => ({ ...a, states })

describe('lesson tasks', () => {
  it('counts a state as renamed when its name differs from the example, ignoring spaces', () => {
    const renamed = withStates({ ...first, name: 'losgehen' }, second)
    expect(lessonTaskDone({ type: 'renamed', state: 0 }, a, a, 'table')).toBe(false)
    expect(lessonTaskDone({ type: 'renamed', state: 0 }, renamed, a, 'table')).toBe(true)
    expect(lessonTaskDone({ type: 'renamed', state: 1 }, renamed, a, 'table')).toBe(false)
    const spaces = withStates({ ...first, name: ' Zustand 1 ' }, second)
    expect(lessonTaskDone({ type: 'renamed', state: 0 }, spaces, a, 'table')).toBe(false)
    // A deleted state is not renamed.
    expect(lessonTaskDone({ type: 'renamed', state: 0 }, withStates(second), a, 'table')).toBe(false)
  })

  it('checks the view the example shows', () => {
    expect(lessonTaskDone({ type: 'view', view: 'graph' }, a, a, 'table')).toBe(false)
    expect(lessonTaskDone({ type: 'view', view: 'graph' }, a, a, 'graph')).toBe(true)
  })

  it('uses the program checks of the guides for everything else', () => {
    expect(lessonTaskDone({ type: 'stateCount', min: 3 }, a, a, 'table')).toBe(false)
    expect(lessonTaskDone({ type: 'stateCount', min: 2 }, a, a, 'table')).toBe(true)
    const action = (to: 'turnLeft' | 'turnRight') =>
      lessonTaskDone({ type: 'action', state: 0, rule: 0, action: to }, a, a, 'table')
    expect(action('turnLeft')).toBe(true)
    expect(action('turnRight')).toBe(false)
  })
})

describe('world tasks of an introduction (`play`)', () => {
  const world: World = {
    width: 4,
    height: 3,
    topology: 'torus',
    panda: { x: 2, y: 1, direction: 'east' },
    rocks: [],
    bonsais: [],
    blossoms: [],
  }
  const check: LessonCheck = {
    type: 'world',
    all: [{ type: 'pandaAt', x: 2, y: 1 }, { type: 'noBlossomsRemaining' }],
  }

  it('is never done by the program; only the world the learner steered decides', () => {
    expect(lessonTaskDone(check, a, a, 'table')).toBe(false)
    expect(worldTaskDone(check, world)).toBe(true)
  })

  it('needs every goal to hold in the world as the learner left it', () => {
    expect(worldTaskDone(check, { ...world, blossoms: [{ x: 0, y: 0 }] })).toBe(false)
    expect(worldTaskDone(check, { ...world, panda: { x: 1, y: 1, direction: 'east' } })).toBe(false)
    expect(worldTaskDone({ type: 'world', all: [] }, world)).toBe(true)
  })

  it('a program check is never a world task', () => {
    expect(worldTaskDone({ type: 'stateCount', min: 1 }, world)).toBe(false)
  })
})
