import { describe, expect, it } from 'vitest'
import type { World } from '../core/types'
import { DIRECTIONS } from '../core/types'
import { boardSize, layoutWorld, type SpritePlacement } from './layout'
import { SPRITE_METRICS } from './sprites'

const T = 64

const world: World = {
  width: 5,
  height: 4,
  topology: 'torus',
  panda: { x: 2, y: 1, direction: 'south' },
  rocks: [{ x: 4, y: 3 }],
  bonsais: [{ x: 1, y: 2 }],
  blossoms: [
    { x: 2, y: 1 },
    { x: 1, y: 2 },
    { x: 3, y: 0 },
  ],
}

const real = (placements: SpritePlacement[]) => placements.filter((p) => !p.ghost)

function insideCell(p: SpritePlacement): boolean {
  const x0 = p.cell.x * T
  const y0 = p.cell.y * T
  return (
    p.cx - p.width / 2 >= x0 &&
    p.cx + p.width / 2 <= x0 + T &&
    p.cy - p.height / 2 >= y0 &&
    p.cy + p.height / 2 <= y0 + T
  )
}

describe('sprite metrics (visual-guidelines.md)', () => {
  it('every sprite width lies in its guideline range and fits into one cell', () => {
    for (const [id, m] of Object.entries(SPRITE_METRICS)) {
      expect(m.widthOfCell, id).toBeGreaterThanOrEqual(m.guideline[0])
      expect(m.widthOfCell, id).toBeLessThanOrEqual(m.guideline[1])
      expect(m.widthOfCell * m.aspect, `${id} height`).toBeLessThanOrEqual(1)
    }
  })

  it('the bonsai is at most twice the size of the panda; the blossom is clearly smaller than the panda', () => {
    const area = (id: keyof typeof SPRITE_METRICS) =>
      SPRITE_METRICS[id].widthOfCell ** 2 * SPRITE_METRICS[id].aspect
    expect(area('bonsai')).toBeLessThanOrEqual(2 * area('panda-south'))
    expect(SPRITE_METRICS.blossom.widthOfCell).toBeLessThan(SPRITE_METRICS['panda-south'].widthOfCell / 1.5)
  })
})

describe('layoutWorld', () => {
  const placements = layoutWorld(world, T)

  it('keeps one identical blossom size in every context (alone, under panda, under bonsai)', () => {
    const blossoms = real(placements).filter((p) => p.sprite === 'blossom')
    expect(blossoms.map((b) => b.blossomContext).sort()).toEqual(['alone', 'underBonsai', 'underPanda'])
    expect(new Set(blossoms.map((b) => `${b.width}x${b.height}`)).size).toBe(1)
    expect(blossoms[0]?.width).toBeCloseTo(0.38 * T)
  })

  it('draws covered blossoms in front of panda and bonsai, at their own logical cell', () => {
    const covered = real(placements).filter(
      (p) => p.blossomContext !== undefined && p.blossomContext !== 'alone',
    )
    expect(covered.every((p) => p.layer === 'overlay')).toBe(true)
    expect(covered.map((p) => p.cell)).toEqual([
      { x: 2, y: 1 },
      { x: 1, y: 2 },
    ])
  })

  it('places every real sprite completely inside its cell (rocks never overflow)', () => {
    for (const p of real(placements)) expect(insideCell(p), p.key).toBe(true)
  })

  it('renders all four panda directions at identical size; west mirrors east', () => {
    const pandas = DIRECTIONS.map((direction) => {
      const p = real(layoutWorld({ ...world, panda: { ...world.panda, direction } }, T)).find(
        (x) => x.layer === 'panda',
      )
      if (p === undefined) throw new Error('no panda')
      return p
    })
    expect(new Set(pandas.map((p) => `${p.width}x${p.height}@${p.cx},${p.cy}`)).size).toBe(1)
    expect(pandas.map((p) => [p.sprite, p.mirrored])).toEqual([
      ['panda-north', false],
      ['panda-east', false],
      ['panda-south', false],
      ['panda-east', true],
    ])
  })

  it('mirrors edge cells into the margin to explain the torus (ADR-005)', () => {
    const rockCopies = placements.filter((p) => p.sprite === 'rock')
    // Rock at the bottom-right corner (4,3) appears left (-1,3), above (4,-1) and diagonally (-1,-1).
    expect(rockCopies.map((p) => [p.cx / T - 0.5, p.cy / T - 0.5, p.ghost])).toEqual([
      [4, 3, false],
      [4, -1, true],
      [-1, 3, true],
      [-1, -1, true],
    ])
    const inner = layoutWorld({ ...world, rocks: [], blossoms: [], bonsais: [{ x: 2, y: 2 }] }, T)
    expect(inner.filter((p) => p.sprite === 'bonsai' && p.ghost)).toEqual([])
  })

  it('omits ghosts on request and reports the board size with or without margin', () => {
    expect(layoutWorld(world, T, { ghosts: false }).every((p) => !p.ghost)).toBe(true)
    expect(boardSize(world, T, true)).toEqual({ width: 7 * T, height: 6 * T, origin: T })
    expect(boardSize(world, T, false)).toEqual({ width: 5 * T, height: 4 * T, origin: 0 })
  })
})
