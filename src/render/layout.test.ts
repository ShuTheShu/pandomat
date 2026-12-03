import { describe, expect, it } from 'vitest'
import type { World } from '../core/types'
import { DIRECTIONS } from '../core/types'
import {
  boardSize,
  celebrationFrame,
  interpolateFrame,
  layoutWorld,
  posedFrame,
  type SpritePlacement,
} from './layout'
import { BONSAI_SPRITES, GROUND_LINE, groundedAnchorY, ROCK_SPRITES, SPRITE_METRICS } from './sprites'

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

describe('shapes of rocks and bonsais (PD-067)', () => {
  const footOf = (p: SpritePlacement) =>
    (p.cy + ((SPRITE_METRICS[p.sprite].footY ?? 0.5) - 0.5) * p.height) / T - p.cell.y

  it('keeps the original rock and bonsai in the cell centre', () => {
    expect(groundedAnchorY('rock')).toBe(0.5)
    expect(groundedAnchorY('bonsai')).toBe(0.5)
  })

  it('stands every shape on the ground line of its kind, inside its cell', () => {
    for (const [kind, ids] of [
      ['rocks', ROCK_SPRITES],
      ['bonsais', BONSAI_SPRITES],
    ] as const)
      for (const id of ids) {
        const m = SPRITE_METRICS[id]
        const height = m.widthOfCell * m.aspect
        const top = groundedAnchorY(id) - height / 2
        expect(top, id).toBeGreaterThanOrEqual(0)
        expect(top + height, id).toBeLessThanOrEqual(1)
        expect(groundedAnchorY(id) + ((m.footY ?? 0.5) - 0.5) * height, id).toBeCloseTo(GROUND_LINE[kind])
      }
  })

  it('gives a 12×12 garden every shape, each on its ground line', () => {
    const cells = Array.from({ length: 72 }, (_, i) => ({ x: i % 12, y: Math.floor(i / 12) }))
    const big: World = {
      ...world,
      width: 12,
      height: 12,
      panda: { x: 0, y: 11, direction: 'north' },
      rocks: cells.slice(0, 36),
      bonsais: cells.slice(36),
      blossoms: [],
    }
    const placed = real(layoutWorld(big, T))
    const rocks = placed.filter((p) => p.layer === 'rocks')
    const bonsais = placed.filter((p) => p.layer === 'bonsais')
    expect(new Set(rocks.map((p) => p.sprite))).toEqual(new Set(ROCK_SPRITES))
    expect(new Set(bonsais.map((p) => p.sprite))).toEqual(new Set(BONSAI_SPRITES))
    for (const p of rocks) expect(footOf(p)).toBeCloseTo(GROUND_LINE.rocks)
    for (const p of bonsais) expect(footOf(p)).toBeCloseTo(GROUND_LINE.bonsais)
    for (const p of [...rocks, ...bonsais]) expect(insideCell(p), p.sprite).toBe(true)
  })
})

describe('layoutWorld', () => {
  const placements = layoutWorld(world, T)

  it('keeps one identical blossom size in every context (alone, under panda, under bonsai)', () => {
    const blossoms = real(placements).filter((p) => p.sprite === 'blossom')
    expect(blossoms.map((b) => b.blossomContext).sort()).toEqual(['alone', 'underBonsai', 'underPanda'])
    expect(new Set(blossoms.map((b) => `${b.width}x${b.height}`)).size).toBe(1)
    expect(blossoms[0]?.width).toBeCloseTo(0.48 * T)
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
    const rockCopies = placements.filter((p) => p.layer === 'rocks')
    // Rock at the bottom-right corner (4,3) appears left (-1,3), above (4,-1) and diagonally (-1,-1).
    expect(rockCopies.map((p) => [Math.floor(p.cx / T), Math.floor(p.cy / T), p.ghost])).toEqual([
      [4, 3, false],
      [4, -1, true],
      [-1, 3, true],
      [-1, -1, true],
    ])
    const inner = layoutWorld({ ...world, rocks: [], blossoms: [], bonsais: [{ x: 2, y: 2 }] }, T)
    expect(inner.filter((p) => p.layer === 'bonsais' && p.ghost)).toEqual([])
  })

  it('omits ghosts on request and reports the board size with or without margin', () => {
    expect(layoutWorld(world, T, { ghosts: false }).every((p) => !p.ghost)).toBe(true)
    expect(boardSize(world, T, true)).toEqual({ width: 7 * T, height: 6 * T, origin: T })
    expect(boardSize(world, T, false)).toEqual({ width: 5 * T, height: 4 * T, origin: 0 })
  })
})

describe('interpolateFrame (step animations)', () => {
  const w: World = {
    width: 4,
    height: 3,
    topology: 'torus',
    panda: { x: 1, y: 1, direction: 'east' },
    rocks: [],
    bonsais: [],
    blossoms: [],
  }
  const panda = (ps: SpritePlacement[]) => ps.find((p) => p.layer === 'panda')
  const blossom = (ps: SpritePlacement[]) => ps.find((p) => p.sprite === 'blossom')

  it('moves the panda smoothly and ends exactly on the next frame', () => {
    const next: World = { ...w, panda: { ...w.panda, x: 2 } }
    expect(panda(interpolateFrame(w, next, 0, T))?.cx).toBeCloseTo(1.5 * T)
    expect(panda(interpolateFrame(w, next, 0.5, T))?.cx).toBeCloseTo(2 * T)
    expect(panda(interpolateFrame(w, next, 1, T))?.cx).toBeCloseTo(2.5 * T)
  })

  it('crosses a torus edge by moving into the margin instead of across the board', () => {
    const atEdge: World = { ...w, panda: { ...w.panda, x: 3 } }
    const wrapped: World = { ...w, panda: { ...w.panda, x: 0 } }
    expect(panda(interpolateFrame(atEdge, wrapped, 1, T))?.cx).toBeCloseTo(4.5 * T)
    const pushed: World = { ...atEdge, bonsais: [{ x: 0, y: 1 }] }
    const afterPush: World = { ...w, panda: { ...w.panda, x: 0 }, bonsais: [{ x: 1, y: 1 }] }
    const bonsai = interpolateFrame(pushed, afterPush, 0.5, T).find((p) => p.layer === 'bonsais')
    expect(bonsai?.cx).toBeCloseTo(1 * T)
    // The pushed bonsai keeps its shape (PD-067).
    expect(bonsai?.sprite).toBe(layoutWorld(pushed, T).find((p) => p.layer === 'bonsais')?.sprite)
  })

  it('switches the panda sprite halfway through a turn without changing its size', () => {
    const turned: World = { ...w, panda: { ...w.panda, direction: 'south' } }
    expect(panda(interpolateFrame(w, turned, 0.4, T))?.sprite).toBe('panda-east')
    expect(panda(interpolateFrame(w, turned, 0.6, T))?.sprite).toBe('panda-south')
    expect(panda(interpolateFrame(w, turned, 0.6, T))?.width).toBeCloseTo(0.74 * T)
  })

  it('picking moves the blossom at unchanged size to the panda and fades it out', () => {
    const on: World = { ...w, blossoms: [{ x: 1, y: 1 }] }
    const start = blossom(interpolateFrame(on, w, 0, T))
    const middle = blossom(interpolateFrame(on, w, 0.5, T))
    const end = blossom(interpolateFrame(on, w, 1, T))
    expect([start?.alpha, middle?.alpha, end?.alpha]).toEqual([1, 0.5, 0])
    expect(new Set([start?.width, middle?.width, end?.width]).size).toBe(1)
    expect(end?.cx).toBeCloseTo(1.5 * T)
  })

  it('placing lets the blossom appear at the panda and move to its anchor', () => {
    const placed: World = { ...w, blossoms: [{ x: 1, y: 1 }] }
    const start = blossom(interpolateFrame(w, placed, 0, T))
    const end = blossom(interpolateFrame(w, placed, 1, T))
    expect(start).toMatchObject({ alpha: 0, cx: 1.5 * T, layer: 'overlay' })
    expect(end?.alpha).toBe(1)
    expect(end?.cx).toBeCloseTo((1 + 0.74) * T)
    expect(end?.width).toBeCloseTo(0.48 * T)
  })

  it('keeps unchanged objects in place', () => {
    const scene: World = { ...w, rocks: [{ x: 3, y: 0 }], bonsais: [{ x: 0, y: 2 }] }
    const turned: World = { ...scene, panda: { ...scene.panda, direction: 'north' } }
    const frame = interpolateFrame(scene, turned, 0.5, T)
    const still = layoutWorld(scene, T, { ghosts: false })
    for (const layer of ['rocks', 'bonsais'] as const) {
      const before = still.find((p) => p.layer === layer)
      expect(frame.find((p) => p.layer === layer)).toMatchObject({
        sprite: before?.sprite,
        cx: before?.cx,
        cy: before?.cy,
      })
    }
    expect(Math.floor((frame.find((p) => p.layer === 'rocks')?.cy ?? 0) / T)).toBe(0)
    expect(Math.floor((frame.find((p) => p.layer === 'bonsais')?.cy ?? 0) / T)).toBe(2)
  })
})

describe('panda motion (owner feedback on M5: walk, push, pick, place and stop are animated)', () => {
  const w: World = {
    width: 5,
    height: 3,
    topology: 'torus',
    panda: { x: 1, y: 1, direction: 'east' },
    rocks: [],
    bonsais: [],
    blossoms: [],
  }
  const panda = (ps: SpritePlacement[]) => ps.find((p) => p.layer === 'panda')

  it('walks with alternating steps and a small hop, landing exactly on the next frame', () => {
    const next: World = { ...w, panda: { ...w.panda, x: 2 } }
    expect(panda(interpolateFrame(w, next, 0.25, T))?.sprite).toBe('panda-east-stepA')
    expect(panda(interpolateFrame(w, next, 0.75, T))?.sprite).toBe('panda-east-stepB')
    expect(panda(interpolateFrame(w, next, 0.5, T))?.offsetY).toBeLessThan(0)
    const end = panda(interpolateFrame(w, next, 1, T))
    expect(end?.offsetY ?? 0).toBeCloseTo(0)
    expect(end?.rotation ?? 0).toBeCloseTo(0)
    expect(end?.width).toBeCloseTo(0.74 * T)
  })

  it('leans into a pushed bonsai; west mirrors the lean', () => {
    const before: World = { ...w, bonsais: [{ x: 2, y: 1 }] }
    const after: World = { ...w, panda: { ...w.panda, x: 2 }, bonsais: [{ x: 3, y: 1 }] }
    expect(panda(interpolateFrame(before, after, 0.5, T))?.rotation).toBeGreaterThan(0)
    const westBefore: World = { ...before, panda: { x: 3, y: 1, direction: 'west' } }
    const westAfter: World = { ...w, panda: { x: 2, y: 1, direction: 'west' }, bonsais: [{ x: 1, y: 1 }] }
    const west = panda(interpolateFrame(westBefore, westAfter, 0.5, T))
    expect(west?.rotation).toBeLessThan(0)
    expect(west?.mirrored).toBe(true)
  })

  it('bends down to pick up and to place a blossom; the blossom keeps its size', () => {
    const on: World = { ...w, blossoms: [{ x: 1, y: 1 }] }
    for (const [from, to] of [
      [on, w],
      [w, on],
    ] as const) {
      const middle = interpolateFrame(from, to, 0.5, T)
      expect(panda(middle)?.sprite).toBe('panda-east-bend')
      expect(panda(middle)?.scaleY).toBeLessThan(1)
      expect(middle.find((p) => p.sprite === 'blossom')?.width).toBeCloseTo(0.48 * T)
      expect(panda(interpolateFrame(from, to, 0.1, T))?.sprite).toBe('panda-east')
    }
  })

  it('celebrates a normal halt with jumps in the happy pose and ends in the plain view', () => {
    const middle = panda(celebrationFrame(w, 0.25, T))
    expect(middle?.sprite).toBe('panda-east-happy')
    expect(middle?.offsetY).toBeLessThan(0)
    expect(panda(celebrationFrame(w, 1, T))).toEqual(panda(layoutWorld(w, T, { ghosts: false })))
    const south = { ...w, panda: { ...w.panda, direction: 'south' as const } }
    expect(panda(celebrationFrame(south, 0.25, T))?.sprite).toBe('panda-south-happy')
  })

  it('keeps a sad panda (goal missed, PD-056) in its sad pose, wrap copies included', () => {
    const sad = posedFrame(w, T, 'sad')
    const pandas = sad.filter((p) => p.layer === 'panda')
    expect(pandas.length).toBeGreaterThan(0)
    expect(pandas.every((p) => p.sprite === 'panda-east-sad')).toBe(true)
    const plain = layoutWorld(w, T)
    expect(sad.map((p) => ({ ...p, sprite: p.layer === 'panda' ? 'x' : p.sprite }))).toEqual(
      plain.map((p) => ({ ...p, sprite: p.layer === 'panda' ? 'x' : p.sprite })),
    )
  })
})

describe('paw prints (ADR-035)', () => {
  it('draws a pad and three toes per cell, toes ahead in walking direction, older prints fainter', async () => {
    const { pawPrints } = await import('./layout')
    const circles = pawPrints(
      [
        { x: 0, y: 0, direction: 'east' },
        { x: 1, y: 0, direction: 'south' },
      ],
      64,
    )
    expect(circles).toHaveLength(8)
    const [pad, ...toes] = circles.slice(0, 4)
    for (const toe of toes) expect(toe.cx).toBeGreaterThan(pad?.cx ?? 0)
    const southToes = circles.slice(5)
    for (const toe of southToes) expect(toe.cy).toBeGreaterThan(circles[4]?.cy ?? 0)
    expect(circles[0]?.alpha).toBeLessThan(circles[4]?.alpha ?? 0)
  })
})

describe('edge cases of the scene layout', () => {
  const w: World = {
    width: 4,
    height: 3,
    topology: 'torus',
    panda: { x: 1, y: 1, direction: 'east' },
    rocks: [],
    bonsais: [],
    blossoms: [],
  }
  const panda = (ps: SpritePlacement[]) => ps.find((p) => p.layer === 'panda')

  it('mirrors a cell of the top-left corner to the right, below and diagonally (ADR-005)', () => {
    const copies = layoutWorld({ ...w, rocks: [{ x: 0, y: 0 }] }, T).filter((p) => p.layer === 'rocks')
    expect(copies.map((p) => [Math.floor(p.cx / T), Math.floor(p.cy / T), p.ghost])).toEqual([
      [0, 0, false],
      [0, 3, true],
      [4, 0, true],
      [4, 3, true],
    ])
  })

  it('draws a white blossom with its own sprite at the size of a pink one (PD-012)', () => {
    const placements = real(
      layoutWorld(
        {
          ...w,
          blossoms: [
            { x: 3, y: 2, kind: 'white' },
            { x: 2, y: 2 },
          ],
        },
        T,
      ),
    )
    const white = placements.find((p) => p.sprite === 'blossom-white')
    const pink = placements.find((p) => p.sprite === 'blossom')
    expect(white).toMatchObject({ cell: { x: 3, y: 2 }, layer: 'blossoms', blossomContext: 'alone' })
    expect([white?.width, white?.height]).toEqual([pink?.width, pink?.height])
  })

  it('pushing north or south squashes the panda instead of leaning it', () => {
    const before: World = { ...w, panda: { x: 1, y: 2, direction: 'north' }, bonsais: [{ x: 1, y: 1 }] }
    const after: World = { ...w, panda: { x: 1, y: 1, direction: 'north' }, bonsais: [{ x: 1, y: 0 }] }
    const north = panda(interpolateFrame(before, after, 0.5, T))
    expect(north).toMatchObject({ rotation: 0, scaleY: 0.95 })
    expect(north?.scaleX).toBeCloseTo(1.05)
    expect(north?.sprite).toBe('panda-north-stepB')
  })

  it('leaves the panda unchanged between two equal worlds', () => {
    const frame = panda(interpolateFrame(w, w, 0.5, T))
    expect(frame).toEqual(panda(layoutWorld(w, T, { ghosts: false })))
  })

  it('moves a blossom the panda walks off from its under-panda anchor to the cell centre, same size', () => {
    const on: World = { ...w, blossoms: [{ x: 1, y: 1 }] }
    const off: World = { ...on, panda: { ...on.panda, x: 2 } }
    const blossomAt = (k: number) => interpolateFrame(on, off, k, T).find((p) => p.sprite === 'blossom')
    expect(blossomAt(0)?.cx).toBeCloseTo((1 + 0.74) * T)
    expect(blossomAt(1)).toMatchObject({ cx: 1.5 * T, cy: 1.5 * T, blossomContext: 'alone' })
    expect(blossomAt(0.5)?.width).toBeCloseTo(0.48 * T)
    expect(blossomAt(0.5)?.alpha).toBeUndefined()
  })

  it('celebrates and poses only the panda; other objects keep their placement', () => {
    const scene: World = { ...w, rocks: [{ x: 3, y: 2 }], bonsais: [{ x: 2, y: 2 }] }
    const others = (ps: SpritePlacement[]) => ps.filter((p) => p.layer !== 'panda')
    expect(others(celebrationFrame(scene, 0.25, T))).toEqual(others(layoutWorld(scene, T, { ghosts: false })))
    expect(others(posedFrame(scene, T, 'sad'))).toEqual(others(layoutWorld(scene, T)))
  })
})
