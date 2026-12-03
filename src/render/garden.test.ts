import { describe, expect, it } from 'vitest'
import {
  bonsaiSprite,
  DECOR_SHARE,
  gardenHash,
  groundDecor,
  rockSprite,
  SAND_TONES,
  sandTone,
} from './garden'
import { BONSAI_SPRITES, DECOR_SPRITES, ROCK_SPRITES } from './sprites'

const T = 64
const SIZE = { width: 20, height: 20 }
const cells = Array.from({ length: 400 }, (_, i) => ({ x: i % 20, y: Math.floor(i / 20) }))

describe('gardenHash', () => {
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
})

describe('shapes (PD-067)', () => {
  it('chooses a rock shape from the cell, and every shape occurs', () => {
    expect(rockSprite({ x: 3, y: 4 }, SIZE)).toBe(rockSprite({ x: 3, y: 4 }, SIZE))
    expect(new Set(cells.map((c) => rockSprite(c, SIZE)))).toEqual(new Set(ROCK_SPRITES))
  })

  it('gives the bonsais of one garden different shapes by their place in the list', () => {
    expect(bonsaiSprite(2, SIZE)).toBe(bonsaiSprite(2, SIZE))
    const shapes = [0, 1, 2].map((i) => bonsaiSprite(i, SIZE))
    expect(new Set(shapes)).toEqual(new Set(BONSAI_SPRITES))
    expect(bonsaiSprite(3, SIZE)).toBe(shapes[0])
  })

  it('does not give a single bonsai the same shape in every garden', () => {
    const sizes = Array.from({ length: 36 }, (_, i) => ({
      width: 3 + (i % 6),
      height: 3 + Math.floor(i / 6),
    }))
    expect(new Set(sizes.map((size) => bonsaiSprite(0, size)))).toEqual(new Set(BONSAI_SPRITES))
  })
})

describe('sand and decoration (PD-067)', () => {
  it('gives each cell one of the sand tones and uses all of them', () => {
    expect(new Set(cells.map(sandTone))).toEqual(new Set(SAND_TONES))
  })

  it('puts at most one small piece into a corner of about every third cell', () => {
    const decor = groundDecor(SIZE, T)
    expect(groundDecor(SIZE, T)).toEqual(decor)
    const perCell = new Set(decor.map((d) => `${d.cell.x},${d.cell.y}`))
    expect(perCell.size).toBe(decor.length)
    expect(decor.length / 400).toBeGreaterThan(DECOR_SHARE - 0.08)
    expect(decor.length / 400).toBeLessThan(DECOR_SHARE + 0.08)
    expect(new Set(decor.map((d) => d.sprite))).toEqual(new Set(DECOR_SPRITES))
    for (const d of decor) {
      expect(d.size).toBeLessThanOrEqual(0.25 * T)
      // Inside its cell and away from the centre, where the objects stand.
      for (const [c, cell] of [
        [d.cx, d.cell.x],
        [d.cy, d.cell.y],
      ] as const) {
        expect(c - d.size / 2).toBeGreaterThanOrEqual(cell * T)
        expect(c + d.size / 2).toBeLessThanOrEqual((cell + 1) * T)
        expect(Math.abs(c - (cell + 0.5) * T)).toBeGreaterThan(0.25 * T)
      }
    }
  })

  it('differs between world sizes', () => {
    const a = groundDecor({ width: 6, height: 6 }, T).map((d) => d.cell)
    const b = groundDecor({ width: 6, height: 7 }, T).map((d) => d.cell)
    expect(a).not.toEqual(b.filter((c) => c.y < 6))
  })
})
