import { describe, expect, it } from 'vitest'
import { codesOf } from './diagnostics'
import type { World } from './types'
import { DIRECTIONS } from './types'
import { neighbor, turnLeft, turnRight, validateWorld, wrap } from './world'

const base: World = {
  width: 5,
  height: 4,
  topology: 'torus',
  panda: { x: 1, y: 1, direction: 'east' },
  rocks: [],
  bonsais: [],
  blossoms: [],
}

describe('wrap and neighbours (PD-001)', () => {
  it('wraps negative and overflowing coordinates into the grid', () => {
    expect(wrap(-1, 5)).toBe(4)
    expect(wrap(5, 5)).toBe(0)
    expect(wrap(-6, 5)).toBe(4)
    expect(wrap(3, 5)).toBe(3)
  })

  it('TOR-01..04 neighbours wrap in all four directions', () => {
    expect(neighbor(base, { x: 4, y: 2 }, 'east')).toEqual({ x: 0, y: 2 })
    expect(neighbor(base, { x: 0, y: 2 }, 'west')).toEqual({ x: 4, y: 2 })
    expect(neighbor(base, { x: 2, y: 0 }, 'north')).toEqual({ x: 2, y: 3 })
    expect(neighbor(base, { x: 2, y: 3 }, 'south')).toEqual({ x: 2, y: 0 })
  })

  it('four right turns and four left turns are identities and inverse to each other', () => {
    for (const d of DIRECTIONS) {
      expect(turnRight(turnRight(turnRight(turnRight(d))))).toBe(d)
      expect(turnLeft(turnRight(d))).toBe(d)
    }
    expect(turnRight('north')).toBe('east')
    expect(turnLeft('north')).toBe('west')
  })
})

describe('validateWorld (diagnostics §4)', () => {
  it('accepts a valid world, blossoms under panda and bonsai', () => {
    const world: World = {
      ...base,
      bonsais: [{ x: 3, y: 3 }],
      blossoms: [
        { x: 1, y: 1 },
        { x: 3, y: 3 },
      ],
    }
    expect(validateWorld(world)).toEqual([])
  })

  it('rejects sizes outside 3..20 and non-integer sizes', () => {
    expect(codesOf(validateWorld({ ...base, width: 2 }))).toContain('WORLD_SIZE_OUT_OF_RANGE')
    expect(codesOf(validateWorld({ ...base, height: 21 }))).toContain('WORLD_SIZE_OUT_OF_RANGE')
    expect(codesOf(validateWorld({ ...base, width: 4.5 }))).toContain('WORLD_SIZE_OUT_OF_RANGE')
  })

  it('reports out-of-bounds, non-integer and duplicate objects', () => {
    const world: World = {
      ...base,
      panda: { x: 5, y: 0, direction: 'north' },
      rocks: [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 1.5, y: 0 },
        { x: 0, y: -1 },
      ],
    }
    const diagnostics = validateWorld(world)
    expect(codesOf(diagnostics)).toEqual(['DUPLICATE_OBJECT', 'OBJECT_OUT_OF_BOUNDS'])
    expect(diagnostics.filter((d) => d.code === 'OBJECT_OUT_OF_BOUNDS')).toHaveLength(3)
  })

  it('rejects the four forbidden overlaps', () => {
    const world: World = {
      ...base,
      panda: { x: 0, y: 0, direction: 'north' },
      rocks: [
        { x: 0, y: 0 },
        { x: 2, y: 2 },
        { x: 3, y: 3 },
      ],
      bonsais: [
        { x: 0, y: 0 },
        { x: 2, y: 2 },
      ],
      blossoms: [{ x: 3, y: 3 }],
    }
    expect(codesOf(validateWorld(world))).toEqual([
      'OVERLAP_PANDA_BONSAI',
      'OVERLAP_PANDA_ROCK',
      'OVERLAP_ROCK_BLOSSOM',
      'OVERLAP_ROCK_BONSAI',
    ])
  })

  it('limits decoration elements (PD-007)', () => {
    const decoration = Array.from({ length: 401 }, () => ({ kind: 'lantern', x: -1, y: -1 }))
    const diagnostics = validateWorld({ ...base, decoration })
    expect(codesOf(diagnostics)).toEqual(['LIMIT_EXCEEDED'])
    expect(diagnostics[0]?.params).toMatchObject({ limit: 'decorationMax', actual: 401, max: 400 })
    expect(validateWorld({ ...base, decoration: decoration.slice(1) })).toEqual([])
  })
})
