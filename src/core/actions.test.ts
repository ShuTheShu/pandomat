import { describe, expect, it } from 'vitest'
import { applyAction, applyActions } from './actions'
import { readSensor } from './sensors'
import type { World } from './types'

const world = (overrides: Partial<World> = {}): World => ({
  width: 5,
  height: 3,
  topology: 'torus',
  panda: { x: 1, y: 1, direction: 'east' },
  rocks: [],
  bonsais: [],
  blossoms: [],
  ...overrides,
})

describe('move and bonsai pushing (game-semantics §4)', () => {
  it('pushes a bonsai and leaves a blossom underneath in place', () => {
    const result = applyAction(world({ bonsais: [{ x: 2, y: 1 }], blossoms: [{ x: 2, y: 1 }] }), 'move')
    if (!result.ok) throw new Error(result.failure.code)
    expect(result.world.panda).toMatchObject({ x: 2, y: 1 })
    expect(result.world.bonsais).toEqual([{ x: 3, y: 1 }])
    expect(result.world.blossoms).toEqual([{ x: 2, y: 1 }])
  })

  it('reports what blocks a push, with the target cell', () => {
    const blockedByRock = applyAction(world({ bonsais: [{ x: 2, y: 1 }], rocks: [{ x: 3, y: 1 }] }), 'move')
    const blockedByBonsai = applyAction(
      world({
        bonsais: [
          { x: 2, y: 1 },
          { x: 3, y: 1 },
        ],
      }),
      'move',
    )
    expect(blockedByRock).toEqual({
      ok: false,
      failure: { code: 'CANNOT_PUSH_BONSAI', params: { x: 3, y: 1, blockedBy: 'rock' } },
    })
    expect(blockedByBonsai).toMatchObject({ ok: false, failure: { params: { blockedBy: 'bonsai' } } })
  })

  it('TOR-07/TOR-08: pushing across the edge wraps; a blocked target on the other side changes nothing', () => {
    const atEdge = world({ panda: { x: 3, y: 1, direction: 'east' }, bonsais: [{ x: 4, y: 1 }] })
    const wrapped = applyAction(atEdge, 'move')
    if (!wrapped.ok) throw new Error(wrapped.failure.code)
    expect(wrapped.world.panda).toMatchObject({ x: 4, y: 1 })
    expect(wrapped.world.bonsais).toEqual([{ x: 0, y: 1 }])

    const blocked = { ...atEdge, rocks: [{ x: 0, y: 1 }] }
    const result = applyActions(blocked, ['turnLeft', 'turnRight', 'move'])
    expect(result).toMatchObject({
      ok: false,
      failure: { code: 'CANNOT_PUSH_BONSAI', params: { x: 0, y: 1, blockedBy: 'rock' } },
    })
    // Atomic: the input world is untouched, including the turns before the failing move.
    expect(blocked.panda).toEqual({ x: 3, y: 1, direction: 'east' })
    expect(blocked.bonsais).toEqual([{ x: 4, y: 1 }])
  })

  it('cannot push a bonsai onto the panda itself (only possible below the 3-cell minimum)', () => {
    const tiny: World = world({
      width: 2,
      panda: { x: 0, y: 1, direction: 'east' },
      bonsais: [{ x: 1, y: 1 }],
    })
    expect(applyAction(tiny, 'move')).toMatchObject({
      ok: false,
      failure: { params: { blockedBy: 'panda' } },
    })
  })

  it('a rock blocks movement with the rock cell and direction', () => {
    expect(applyAction(world({ rocks: [{ x: 2, y: 1 }] }), 'move')).toEqual({
      ok: false,
      failure: { code: 'BLOCKED_BY_ROCK', params: { x: 2, y: 1, direction: 'east' } },
    })
  })

  it('a bonsai is not a rock for rockFront', () => {
    const w = world({ bonsais: [{ x: 2, y: 1 }] })
    expect(readSensor(w, 'rockFront')).toBe(false)
    expect(readSensor(w, 'bonsaiFront')).toBe(true)
  })
})

describe('blossoms without inventory (ADR-006)', () => {
  it('places blossoms on many cells without any stock', () => {
    const result = applyActions(world(), ['placeBlossom', 'move', 'placeBlossom', 'move', 'placeBlossom'])
    if (!result.ok) throw new Error(result.failure.code)
    expect(result.world.blossoms).toHaveLength(3)
  })

  it('reports double placing and picking from an empty cell with coordinates', () => {
    expect(applyAction(world({ blossoms: [{ x: 1, y: 1 }] }), 'placeBlossom')).toMatchObject({
      ok: false,
      failure: { code: 'BLOSSOM_ALREADY_PRESENT', params: { x: 1, y: 1 } },
    })
    expect(applyAction(world(), 'pickBlossom')).toMatchObject({
      ok: false,
      failure: { code: 'NO_BLOSSOM_HERE' },
    })
  })
})

describe('atomic sequences (ADR-007)', () => {
  it('reports the failing action index and leaves the input untouched', () => {
    const input = world({ blossoms: [{ x: 1, y: 1 }] })
    const result = applyActions(input, ['pickBlossom', 'turnLeft', 'pickBlossom'])
    expect(result).toMatchObject({ ok: false, actionIndex: 2, failure: { code: 'NO_BLOSSOM_HERE' } })
    expect(input.blossoms).toEqual([{ x: 1, y: 1 }])
    expect(input.panda.direction).toBe('east')
  })

  it('an empty action list succeeds without change', () => {
    const input = world()
    expect(applyActions(input, [])).toEqual({ ok: true, world: input })
  })
})
