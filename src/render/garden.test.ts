import { describe, expect, it } from 'vitest'
import { DEFAULT_GARDEN_STYLE, type GardenStyle } from '../core/garden-style'
import type { World } from '../core/types'
import {
  allowedShapes,
  bambooMirrored,
  bonsaiShape,
  DECOR_STAGES,
  dressPlacement,
  gardenHash,
  gardenSeed,
  groundDecor,
  rockShape,
  SAND_TONES,
  sandTone,
  sizeSeed,
  type GardenLook,
} from './garden'
import { layoutWorld, type SpritePlacement } from './layout'
import { BONSAI_SPRITES, DECOR_SPRITES, GROUND_LINE, ROCK_SPRITES, SPRITE_METRICS } from './sprites'

const T = 64
const SIZE = { width: 20, height: 20 }
const cells = Array.from({ length: 400 }, (_, i) => ({ x: i % 20, y: Math.floor(i / 20) }))
const look = (style: Partial<GardenStyle>, seed = 7): GardenLook => ({
  style: { ...DEFAULT_GARDEN_STYLE, ...style },
  seed,
})
const seeds = Array.from({ length: 40 }, (_, i) => gardenSeed(`L${String(i)}`))

describe('gardenHash and seeds', () => {
  it('is deterministic, lies in [0, 1) and depends on every input', () => {
    expect(gardenHash(1, 2, 3)).toBe(gardenHash(1, 2, 3))
    expect(gardenHash(1, 2, 3)).not.toBe(gardenHash(1, 3, 2))
    expect(gardenHash(1, 70000)).not.toBe(gardenHash(1, 70001))
    for (let i = 0; i < 500; i++) {
      const v = gardenHash(i, -i, 7)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('turns a level id or a world size into a seed', () => {
    expect(gardenSeed('L10-erste-schritte')).toBe(gardenSeed('L10-erste-schritte'))
    expect(gardenSeed('L10')).not.toBe(gardenSeed('L11'))
    expect(sizeSeed({ width: 5, height: 4 })).toBe(gardenSeed('5x4'))
  })
})

describe('shapes per variety (PD-068)', () => {
  it('1 shows only the original shape, never mirrored', () => {
    for (const seed of seeds) {
      expect(allowedShapes(ROCK_SPRITES, 1, seed, 1)).toEqual(['rock'])
      for (const c of cells.slice(0, 40))
        expect(rockShape(c, look({ rocks: 1 }, seed))).toEqual({ sprite: 'rock', mirrored: false })
      expect(bonsaiShape(3, look({ bonsais: 1 }, seed))).toEqual({ sprite: 'bonsai', mirrored: false })
    }
  })

  it('2 gives one shape per level, unmirrored, and different levels different shapes', () => {
    const perLevel = seeds.map((seed) => {
      const rocks = new Set(cells.map((c) => rockShape(c, look({ rocks: 2 }, seed))))
      const shapes = new Set([...rocks].map((r) => r.sprite))
      expect(shapes.size).toBe(1)
      expect([...rocks].every((r) => !r.mirrored)).toBe(true)
      const bonsais = new Set([0, 1, 2, 3, 4].map((i) => bonsaiShape(i, look({ bonsais: 2 }, seed)).sprite))
      expect(bonsais.size).toBe(1)
      return [...shapes][0]
    })
    expect(new Set(perLevel)).toEqual(new Set(ROCK_SPRITES))
  })

  it('3 gives at most three shapes per level, some mirrored', () => {
    for (const seed of seeds.slice(0, 10)) {
      const shapes = cells.map((c) => rockShape(c, look({ rocks: 3 }, seed)))
      expect(new Set(shapes.map((s) => s.sprite)).size).toBe(3)
      expect(shapes.some((s) => s.mirrored)).toBe(true)
      expect(shapes.some((s) => !s.mirrored)).toBe(true)
      const bonsais = Array.from({ length: 30 }, (_, i) => bonsaiShape(i, look({ bonsais: 3 }, seed)).sprite)
      expect(new Set(bonsais).size).toBeLessThanOrEqual(3)
    }
  })

  it('4 uses every shape in one garden', () => {
    expect(new Set(cells.map((c) => rockShape(c, look({ rocks: 4 })).sprite))).toEqual(new Set(ROCK_SPRITES))
    const bonsais = Array.from({ length: 60 }, (_, i) => bonsaiShape(i, look({ bonsais: 4 })).sprite)
    expect(new Set(bonsais)).toEqual(new Set(BONSAI_SPRITES))
  })

  it('mirrors bamboo per cell only when the style says so', () => {
    expect(cells.some((c) => bambooMirrored(c, look({ mirrorBamboo: true })))).toBe(true)
    expect(cells.some((c) => bambooMirrored(c, look({ mirrorBamboo: false })))).toBe(false)
  })
})

describe('dressPlacement', () => {
  const world: World = {
    width: 12,
    height: 12,
    topology: 'torus',
    panda: { x: 0, y: 11, direction: 'west' },
    rocks: cells.filter((c) => c.x < 12 && c.y < 6),
    bonsais: cells.filter((c) => c.x < 12 && c.y >= 6 && c.y < 11),
    blossoms: [{ x: 5, y: 11 }],
  }
  const full = look({ rocks: 4, bonsais: 4 })
  const dressed = layoutWorld(world, T).map((p) => dressPlacement(p, full, T))
  const footOf = (p: SpritePlacement) =>
    (p.cy + ((SPRITE_METRICS[p.sprite].footY ?? 0.5) - 0.5) * p.height) / T - Math.floor(p.cy / T)

  it('stands every shape on the ground line of its kind, in its cell', () => {
    for (const p of dressed.filter((d) => !d.ghost)) {
      if (p.layer === 'rocks') expect(footOf(p), p.sprite).toBeCloseTo(GROUND_LINE.rocks)
      if (p.layer === 'bonsais') expect(footOf(p), p.sprite).toBeCloseTo(GROUND_LINE.bonsais)
      if (p.layer === 'rocks' || p.layer === 'bonsais') {
        expect(Math.floor(p.cy / T)).toBe(p.cell.y)
        expect(p.width).toBeCloseTo(SPRITE_METRICS[p.sprite].widthOfCell * T)
      }
    }
  })

  it('gives a ghost the look of its cell', () => {
    for (const ghost of dressed.filter((p) => p.ghost && p.layer === 'rocks')) {
      const real = dressed.find(
        (p) => !p.ghost && p.layer === 'rocks' && p.cell.x === ghost.cell.x && p.cell.y === ghost.cell.y,
      )
      expect([ghost.sprite, ghost.mirrored]).toEqual([real?.sprite, real?.mirrored])
    }
  })

  it('leaves the panda as it is and the bamboo its size', () => {
    const plain = layoutWorld(world, T)
    const panda = (ps: SpritePlacement[]) => ps.find((p) => p.layer === 'panda')
    expect(panda(dressed)).toEqual(panda(plain))
    const blossom = dressed.find((p) => p.sprite === 'blossom' && !p.ghost)
    expect([blossom?.width, blossom?.height]).toEqual([0.48 * T, 0.48 * T])
  })
})

describe('sand and decoration (PD-067, PD-068)', () => {
  it('gives each cell one of the sand tones and uses all of them', () => {
    expect(new Set(cells.map(sandTone))).toEqual(new Set(SAND_TONES))
  })

  it('shows no decoration at level 1', () => {
    expect(groundDecor(SIZE, T, look({ decor: 1 }))).toEqual([])
  })

  it('adds more, larger pieces of more kinds with every level', () => {
    let previous = 0
    for (const level of [2, 3, 4, 5] as const) {
      const stage = DECOR_STAGES[level]
      const decor = groundDecor(SIZE, T, look({ decor: level }))
      expect(groundDecor(SIZE, T, look({ decor: level }))).toEqual(decor)
      expect(decor.length).toBeGreaterThan(previous)
      previous = decor.length
      const cellsWith = new Set(decor.map((d) => `${String(d.cell.x)},${String(d.cell.y)}`)).size
      expect(cellsWith / 400).toBeGreaterThan(stage.share - 0.08)
      expect(cellsWith / 400).toBeLessThan(stage.share + 0.08)
      expect(new Set(decor.map((d) => d.sprite))).toEqual(new Set(DECOR_SPRITES.slice(0, stage.kinds)))
      for (const d of decor) {
        expect(d.size).toBeGreaterThanOrEqual(stage.size[0] * T - 1e-9)
        expect(d.size).toBeLessThanOrEqual(stage.size[1] * T + 1e-9)
        // Inside the board, never in the margin.
        expect(d.cx - d.size / 2).toBeGreaterThanOrEqual(0)
        expect(d.cy - d.size / 2).toBeGreaterThanOrEqual(0)
        expect(d.cx + d.size / 2).toBeLessThanOrEqual(20 * T)
        expect(d.cy + d.size / 2).toBeLessThanOrEqual(20 * T)
      }
    }
  })

  it('scatters the pieces freely and turns them, so they never look like cell marks', () => {
    const decor = groundDecor(SIZE, T, look({ decor: 5 }))
    const offsets = decor.map((d) => [(d.cx / T) % 1, (d.cy / T) % 1] as const)
    // Spread over the whole cell, not only its corners; some reach into the neighbour cell.
    expect(offsets.some(([x, y]) => Math.abs(x - 0.5) < 0.15 && Math.abs(y - 0.5) < 0.15)).toBe(true)
    expect(decor.some((d) => Math.floor(d.cx / T) !== d.cell.x || Math.floor(d.cy / T) !== d.cell.y)).toBe(
      true,
    )
    expect(new Set(decor.map((d) => Math.round(d.rotation * 10))).size).toBeGreaterThan(20)
  })

  it('differs between levels', () => {
    const a = groundDecor(SIZE, T, look({ decor: 3 }, gardenSeed('L1')))
    const b = groundDecor(SIZE, T, look({ decor: 3 }, gardenSeed('L2')))
    expect(a).not.toEqual(b)
  })
})
