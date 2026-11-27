import { describe, expect, it } from 'vitest'
import type { Automaton } from '../core/types'
import { createWorld } from '../core/world-commands'
import { createRun, start, stepForward } from './run'
import { runTrail, stepTrails, trailOf, TRAIL_MAX } from './trail'

describe('paw trail (ADR-035)', () => {
  const world = { ...createWorld(4, 3), panda: { x: 0, y: 1, direction: 'east' as const } }

  it('marks every cell the panda walked off, with the direction it left in; turns leave no mark', () => {
    expect(trailOf(world, ['move', 'turnRight', 'move', 'pickBlossom'])).toEqual([
      { x: 0, y: 1, direction: 'east' },
      { x: 1, y: 1, direction: 'south' },
    ])
  })

  it('wraps across the edge and keeps only the latest mark of a cell', () => {
    const trail = trailOf(world, ['move', 'move', 'move', 'move', 'move'])
    expect(trail.map((m) => m.x)).toEqual([1, 2, 3, 0])
    expect(
      trailOf(
        world,
        Array.from({ length: 1000 }, () => 'move' as const),
      ).length,
    ).toBeLessThanOrEqual(TRAIL_MAX)
  })

  it('follows a run up to the step it shows', () => {
    const walker: Automaton = {
      startStateId: 's',
      states: [{ id: 's', name: 'Gehen', selectedSensors: [] }],
      transitions: [{ id: 't', from: 's', to: 's', conditions: {}, actions: ['move'] }],
    }
    const created = createRun({ automaton: walker, initialWorld: world, maxSteps: 10 })
    if (!created.ok) throw new Error('run not created')
    let run = start(created.run)
    run = stepForward(stepForward(run))
    expect(runTrail(run).map((m) => m.x)).toEqual([0, 1])
  })

  it('grows action by action while a step is played, ending in the trail after the step (ADR-108)', () => {
    const zigzag: Automaton = {
      startStateId: 's',
      states: [{ id: 's', name: 'Zickzack', selectedSensors: [] }],
      transitions: [
        { id: 't', from: 's', to: 's', conditions: {}, actions: ['move', 'turnRight', 'move', 'turnLeft'] },
      ],
    }
    const created = createRun({ automaton: zigzag, initialWorld: world, maxSteps: 10 })
    if (!created.ok) throw new Error('run not created')
    const first = stepForward(start(created.run))
    const second = stepForward(first)
    const actions = second.snapshot.lastStep?.actions ?? []
    const trails = stepTrails(runTrail(first), first.snapshot.world, actions)
    expect(trails).toHaveLength(5)
    expect(trails[0]).toEqual(runTrail(first))
    // The mark of each move appears with that move, not at the start of the step.
    expect(trails.map((t) => t.length)).toEqual([2, 3, 3, 4, 4])
    expect(trails.at(-1)).toEqual(runTrail(second))
  })

  it('continues an earlier trail exactly like the whole way at once', () => {
    const way = ['move', 'turnLeft', 'move', 'move', 'turnLeft', 'move', 'move', 'move'] as const
    const split = 3
    const middle = { ...world, panda: { x: 1, y: 0, direction: 'north' as const } }
    expect(trailOf(middle, way.slice(split), trailOf(world, way.slice(0, split)))).toEqual(
      trailOf(world, way),
    )
  })
})
