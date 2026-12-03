import { describe, expect, it } from 'vitest'
import { DEFAULT_GARDEN_STYLE, type GardenStyle } from '../core/garden-style'
import type { World } from '../core/types'
import {
  allowedShapes,
  bambooMirrored,
  bonsaiShape,
  DECOR_STAGES,
  DECOR_THEME_IDS,
  DECOR_THEMES,
  decorPatches,
  dressPlacement,
  gardenHash,
  gardenSeed,
  groundDecor,
  LOOSE_DECOR,
  LYING_DECOR,
  rockShape,
  SAND_TONES,
  sandTone,
  sizeSeed,
  UPRIGHT_LEAN,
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

describe('sand and decoration (PD-067, PD-068, PD-069)', () => {
  it('gives each cell one of the sand tones and uses all of them', () => {
    expect(new Set(cells.map(sandTone))).toEqual(new Set(SAND_TONES))
  })

  it('shows no decoration at level 1', () => {
    expect(groundDecor(SIZE, T, look({ decor: 1 }))).toEqual([])
    expect(decorPatches(SIZE, look({ decor: 1 }))).toEqual([])
  })

  it('uses every decoration sprite, and no orange leaf any more', () => {
    const used = new Set([
      ...LOOSE_DECOR,
      ...Object.values(DECOR_THEMES).flatMap((t) => t.kinds.map(([id]) => id)),
    ])
    expect(used).toEqual(new Set(DECOR_SPRITES))
    expect(DECOR_SPRITES).not.toContain('decor-leaf')
  })

  it('adds more, larger pieces of more themes with every level, up to three per cell', () => {
    let previous = 0
    const perCell: number[] = []
    for (const level of [2, 3, 4, 5] as const) {
      const stage = DECOR_STAGES[level]
      const decor = groundDecor(SIZE, T, look({ decor: level }))
      expect(groundDecor(SIZE, T, look({ decor: level }))).toEqual(decor)
      expect(decor.length).toBeGreaterThan(previous)
      previous = decor.length
      perCell.push(decor.length / 400)
      expect(new Set(decor.map((d) => d.theme))).toEqual(
        new Set([...DECOR_THEME_IDS.slice(0, stage.themes), 'loose']),
      )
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
    // „Viel“ and „Sehr viel“ really are a lot.
    expect(perCell[2]).toBeGreaterThan(1.4)
    expect(perCell[3]).toBeGreaterThan(3)
  })

  it('gathers the pieces of a theme in patches around their centre, continuing across the edge', () => {
    const style = look({ decor: 4 })
    const patches = decorPatches(SIZE, style)
    const decor = groundDecor(SIZE, T, style)
    const wrapped = (a: number, b: number) => {
      const d = Math.abs(a - b) % 20
      return Math.min(d, 20 - d)
    }
    for (const d of decor.filter((p) => p.theme !== 'loose')) {
      const near = patches.some(
        (p) =>
          p.theme === d.theme &&
          // A piece pushed back inside the board may lie up to half its size off.
          Math.hypot(wrapped(d.cx / T, p.x), wrapped(d.cy / T, p.y)) <= p.radius + 0.25,
      )
      expect(near).toBe(true)
    }
    expect(decor.filter((d) => d.theme === 'loose').every((d) => LOOSE_DECOR.includes(d.sprite))).toBe(true)
  })

  it('spreads the patches over the whole garden and gives neighbours different themes', () => {
    for (const seed of seeds.slice(0, 10)) {
      const patches = decorPatches(SIZE, look({ decor: 3 }, seed))
      for (const [qx, qy] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const) {
        const inQuarter = patches.filter((p) => Math.floor(p.x / 10) === qx && Math.floor(p.y / 10) === qy)
        expect(inQuarter.length).toBeGreaterThan(0)
      }
      for (const a of patches)
        for (const b of patches)
          if (a !== b && Math.abs(a.x - b.x) < 2.5 && Math.abs(a.y - b.y) < 2.5) {
            expect(a.theme).not.toBe(b.theme)
          }
    }
  })

  it('gives even a small garden at least one patch', () => {
    for (const seed of seeds)
      expect(decorPatches({ width: 3, height: 3 }, look({ decor: 2 }, seed)).length).toBe(1)
  })

  it('scatters the pieces freely and turns them, so they never look like cell marks', () => {
    const decor = groundDecor(SIZE, T, look({ decor: 5 }))
    const offsets = decor.map((d) => [(d.cx / T) % 1, (d.cy / T) % 1] as const)
    expect(offsets.some(([x, y]) => Math.abs(x - 0.5) < 0.15 && Math.abs(y - 0.5) < 0.15)).toBe(true)
    expect(offsets.some(([x, y]) => x < 0.1 || y < 0.1)).toBe(true)
    const lying = decor.filter((d) => LYING_DECOR.has(d.sprite))
    expect(new Set(lying.map((d) => Math.round(d.rotation * 10))).size).toBeGreaterThan(50)
    expect(lying.every((d) => !d.mirrored)).toBe(true)
  })

  it('lets grass, seedlings and moss stand upright: a slight lean, sometimes the other way', () => {
    const decor = groundDecor(SIZE, T, look({ decor: 5 }))
    const upright = decor.filter((d) => !LYING_DECOR.has(d.sprite))
    expect(new Set(upright.map((d) => d.sprite))).toEqual(
      new Set(['decor-tuft', 'decor-sprout', 'decor-moss']),
    )
    for (const d of upright) expect(Math.abs(d.rotation)).toBeLessThanOrEqual(UPRIGHT_LEAN)
    expect(upright.some((d) => d.mirrored)).toBe(true)
    expect(upright.some((d) => !d.mirrored)).toBe(true)
    expect(upright.some((d) => d.rotation < -0.05) && upright.some((d) => d.rotation > 0.05)).toBe(true)
  })

  it('differs between levels', () => {
    const a = groundDecor(SIZE, T, look({ decor: 3 }, gardenSeed('L1')))
    const b = groundDecor(SIZE, T, look({ decor: 3 }, gardenSeed('L2')))
    expect(a).not.toEqual(b)
    const themesAt = (seed: number) => decorPatches(SIZE, look({ decor: 3 }, seed)).map((p) => p.theme)
    expect(new Set(seeds.map((s) => themesAt(s)[0])).size).toBeGreaterThan(1)
  })
})
