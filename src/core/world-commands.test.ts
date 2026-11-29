import { describe, expect, it } from 'vitest'
import { prng } from '../../tests/support/prng'
import { CELL_TOOLS_FOR_TEST, applyRandomEdit } from '../../tests/support/world-edits'
import type { World } from './types'
import { validateWorld } from './world'
import {
  clearCell,
  createWorld,
  movePanda,
  placeObject,
  resizeWorld,
  rotatePanda,
  setPandaDirection,
} from './world-commands'

const empty = createWorld(5, 4)

function edit(result: ReturnType<typeof placeObject>): World {
  if (!result.ok) throw new Error(result.diagnostic.code)
  return result.world
}

describe('createWorld', () => {
  it('creates an empty torus world with the panda in the centre facing south', () => {
    expect(createWorld(8, 8)).toEqual({
      width: 8,
      height: 8,
      topology: 'torus',
      panda: { x: 3, y: 3, direction: 'south' },
      rocks: [],
      bonsais: [],
      blossoms: [],
    })
    expect(() => createWorld(2, 8)).toThrow('outside')
    expect(() => createWorld(8, 21)).toThrow('outside')
  })
})

describe('placing and clearing (game-semantics §8)', () => {
  it('allows blossoms under panda and bonsai, and is idempotent per kind', () => {
    let w = edit(placeObject(empty, 'blossom', empty.panda))
    w = edit(placeObject(w, 'bonsai', { x: 0, y: 0 }))
    w = edit(placeObject(w, 'blossom', { x: 0, y: 0 }))
    expect(edit(placeObject(w, 'blossom', { x: 0, y: 0 }))).toBe(w)
    expect(w.blossoms).toHaveLength(2)
    expect(validateWorld(w)).toEqual([])
  })

  it('rejects every forbidden overlap with a world diagnostic and coordinates', () => {
    let w = edit(placeObject(empty, 'rock', { x: 0, y: 0 }))
    w = edit(placeObject(w, 'bonsai', { x: 1, y: 0 }))
    w = edit(placeObject(w, 'blossom', { x: 2, y: 0 }))
    const code = (r: ReturnType<typeof placeObject>) => (r.ok ? 'ok' : r.diagnostic.code)
    expect(code(placeObject(w, 'rock', w.panda))).toBe('OVERLAP_PANDA_ROCK')
    expect(code(placeObject(w, 'rock', { x: 1, y: 0 }))).toBe('OVERLAP_ROCK_BONSAI')
    expect(code(placeObject(w, 'rock', { x: 2, y: 0 }))).toBe('OVERLAP_ROCK_BLOSSOM')
    expect(code(placeObject(w, 'bonsai', w.panda))).toBe('OVERLAP_PANDA_BONSAI')
    expect(code(placeObject(w, 'bonsai', { x: 0, y: 0 }))).toBe('OVERLAP_ROCK_BONSAI')
    expect(code(placeObject(w, 'blossom', { x: 0, y: 0 }))).toBe('OVERLAP_ROCK_BLOSSOM')
    expect(code(placeObject(w, 'rock', { x: 5, y: 0 }))).toBe('OBJECT_OUT_OF_BOUNDS')
    const rejected = placeObject(w, 'rock', w.panda)
    expect(rejected.ok ? undefined : rejected.diagnostic.params).toEqual({ x: w.panda.x, y: w.panda.y })
  })

  it('clears all objects of a cell but never the panda', () => {
    let w = edit(placeObject(empty, 'bonsai', { x: 0, y: 0 }))
    w = edit(placeObject(w, 'blossom', { x: 0, y: 0 }))
    w = edit(placeObject(w, 'blossom', w.panda))
    const cleared = edit(clearCell(w, { x: 0, y: 0 }))
    expect(cleared.bonsais).toEqual([])
    expect(cleared.blossoms).toEqual([{ x: w.panda.x, y: w.panda.y }])
    expect(edit(clearCell(cleared, { x: 4, y: 3 }))).toBe(cleared)
    expect(clearCell(w, { x: -1, y: 0 }).ok).toBe(false)
  })
})

describe('blossom kinds when placing (PD-012)', () => {
  it('stores a white blossom with its kind and a pink one without', () => {
    const w = edit(placeObject(empty, 'blossom', { x: 0, y: 0 }, 'white'))
    expect(edit(placeObject(w, 'blossom', { x: 1, y: 0 })).blossoms).toEqual([
      { x: 0, y: 0, kind: 'white' },
      { x: 1, y: 0 },
    ])
  })

  it('placing the other kind on a blossom changes only that blossom; the same kind is a no-op', () => {
    let w = edit(placeObject(empty, 'blossom', { x: 0, y: 0 }))
    w = edit(placeObject(w, 'blossom', { x: 1, y: 0 }))
    const white = edit(placeObject(w, 'blossom', { x: 1, y: 0 }, 'white'))
    expect(white.blossoms).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0, kind: 'white' },
    ])
    expect(edit(placeObject(white, 'blossom', { x: 1, y: 0 }, 'white'))).toBe(white)
    expect(edit(placeObject(white, 'blossom', { x: 1, y: 0 }, 'pink')).blossoms).toEqual(w.blossoms)
  })
})

describe('panda', () => {
  it('moves onto free cells and blossoms, never onto rocks or bonsais', () => {
    let w = edit(placeObject(empty, 'rock', { x: 0, y: 0 }))
    w = edit(placeObject(w, 'bonsai', { x: 1, y: 0 }))
    w = edit(placeObject(w, 'blossom', { x: 4, y: 3 }))
    expect(edit(movePanda(w, { x: 4, y: 3 })).panda).toMatchObject({ x: 4, y: 3 })
    expect(edit(movePanda(w, w.panda))).toBe(w)
    expect(movePanda(w, { x: 0, y: 0 })).toMatchObject({
      ok: false,
      diagnostic: { code: 'OVERLAP_PANDA_ROCK' },
    })
    expect(movePanda(w, { x: 1, y: 0 })).toMatchObject({
      ok: false,
      diagnostic: { code: 'OVERLAP_PANDA_BONSAI' },
    })
    expect(movePanda(w, { x: 0, y: 9 })).toMatchObject({
      ok: false,
      diagnostic: { code: 'OBJECT_OUT_OF_BOUNDS' },
    })
  })

  it('rotates in both directions and sets a direction', () => {
    expect(rotatePanda(empty, 'left').panda.direction).toBe('east')
    expect(rotatePanda(empty, 'right').panda.direction).toBe('west')
    expect(setPandaDirection(empty, 'south')).toBe(empty)
    expect(setPandaDirection(empty, 'north').panda.direction).toBe('north')
  })
})

describe('resizeWorld', () => {
  it('grows without side effects', () => {
    const result = resizeWorld(empty, 12, 10)
    expect(result).toMatchObject({ ok: true, preview: { removed: [] } })
    expect(result.ok && result.preview.pandaMovedTo).toBeUndefined()
  })

  it('shrinks, removes objects outside and clamps the panda, freeing its new cell', () => {
    let w = edit(movePanda(empty, { x: 4, y: 3 }))
    w = edit(placeObject(w, 'rock', { x: 2, y: 2 }))
    w = edit(placeObject(w, 'blossom', { x: 0, y: 0 }))
    w = edit(placeObject(w, 'bonsai', { x: 3, y: 1 }))
    w = edit(placeObject(w, 'blossom', { x: 4, y: 0 }))
    const result = resizeWorld(w, 3, 3)
    if (!result.ok) throw new Error('resize rejected')
    expect(result.world.panda).toMatchObject({ x: 2, y: 2 })
    expect(result.preview.pandaMovedTo).toEqual({ x: 2, y: 2 })
    expect(result.preview.removed).toEqual([
      { kind: 'rock', cell: { x: 2, y: 2 } },
      { kind: 'bonsai', cell: { x: 3, y: 1 } },
      { kind: 'blossom', cell: { x: 4, y: 0 } },
    ])
    expect(result.world.blossoms).toEqual([{ x: 0, y: 0 }])
    expect(validateWorld(result.world)).toEqual([])
  })

  it('rejects sizes outside 3..20', () => {
    expect(resizeWorld(empty, 2, 5)).toMatchObject({
      ok: false,
      diagnostic: { code: 'WORLD_SIZE_OUT_OF_RANGE' },
    })
    expect(resizeWorld(empty, 5, 21).ok).toBe(false)
  })
})

describe('property: editing never produces an invalid world (300 seeds × 60 edits)', () => {
  it('keeps every occupancy rule', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const r = prng(seed)
      let w = createWorld(3 + r.int(10), 3 + r.int(10))
      for (let i = 0; i < 60; i++) w = applyRandomEdit(r, w)
      expect(validateWorld(w)).toEqual([])
    }
    expect(CELL_TOOLS_FOR_TEST.length).toBeGreaterThan(3)
  })
})
