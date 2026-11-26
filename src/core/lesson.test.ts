// "Probier es aus" in an introduction (ADR-046): renamed states, the view of the example and the
// program checks of the guides.
import { describe, expect, it } from 'vitest'
import { lessonTaskDone } from './lesson'
import type { Automaton, AutomatonState } from './types'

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
