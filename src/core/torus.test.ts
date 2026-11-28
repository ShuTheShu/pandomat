// The torus (PD-001, game-semantics §1–§4, acceptance matrix TOR-05..TOR-08) at all four edges.
// Examples first; then two properties: on a torus no cell is special, so shifting a whole world
// (across any edge) and, on square worlds, turning it by 90° must not change what the sensors read
// or what an action does. The transformations are written here independently of `core/world.ts`.
import { describe, expect, it } from 'vitest'
import { prng, randomWorld } from '../../tests/support/prng'
import { applyAction, type ActionResult } from './actions'
import { canonicalJson, canonicalWorld } from './canonical'
import { readSensors } from './sensors'
import { ACTIONS, DIRECTIONS, SENSORS, type Cell, type Direction, type World } from './types'
import { validateWorld } from './world'

const W = 4
const world = (panda: Cell & { direction: Direction }, objects: Partial<World> = {}): World => ({
  width: W,
  height: W,
  topology: 'torus',
  panda,
  rocks: [],
  bonsais: [],
  blossoms: [],
  ...objects,
})

/**
 * Per direction: a panda at `panda` looks across the edge at `front`; `behind` is the cell one step
 * back, from where a bonsai at `panda` is pushed across the edge.
 */
const ACROSS_THE_EDGE: readonly { direction: Direction; panda: Cell; front: Cell; behind: Cell }[] = [
  { direction: 'east', panda: { x: 3, y: 1 }, front: { x: 0, y: 1 }, behind: { x: 2, y: 1 } },
  { direction: 'west', panda: { x: 0, y: 1 }, front: { x: 3, y: 1 }, behind: { x: 1, y: 1 } },
  { direction: 'north', panda: { x: 1, y: 0 }, front: { x: 1, y: 3 }, behind: { x: 1, y: 1 } },
  { direction: 'south', panda: { x: 1, y: 3 }, front: { x: 1, y: 0 }, behind: { x: 1, y: 2 } },
]

describe('sensors across the edge', () => {
  it.each(ACROSS_THE_EDGE)('TOR-05/06 rockFront and bonsaiFront look across the $direction edge', (c) => {
    const panda = { ...c.panda, direction: c.direction }
    expect(readSensors(world(panda, { rocks: [c.front] }), ['rockFront', 'bonsaiFront'])).toEqual({
      rockFront: true,
      bonsaiFront: false,
    })
    expect(readSensors(world(panda, { bonsais: [c.front] }), ['rockFront', 'bonsaiFront'])).toEqual({
      rockFront: false,
      bonsaiFront: true,
    })
  })

  // Left and right of the facing direction, placed so that the side cell lies across an edge.
  it.each([
    { direction: 'north', sensor: 'rockLeft', panda: { x: 0, y: 1 }, rock: { x: 3, y: 1 } },
    { direction: 'north', sensor: 'rockRight', panda: { x: 3, y: 1 }, rock: { x: 0, y: 1 } },
    { direction: 'south', sensor: 'rockLeft', panda: { x: 3, y: 1 }, rock: { x: 0, y: 1 } },
    { direction: 'south', sensor: 'rockRight', panda: { x: 0, y: 1 }, rock: { x: 3, y: 1 } },
    { direction: 'east', sensor: 'rockLeft', panda: { x: 1, y: 0 }, rock: { x: 1, y: 3 } },
    { direction: 'east', sensor: 'rockRight', panda: { x: 1, y: 3 }, rock: { x: 1, y: 0 } },
    { direction: 'west', sensor: 'rockLeft', panda: { x: 1, y: 3 }, rock: { x: 1, y: 0 } },
    { direction: 'west', sensor: 'rockRight', panda: { x: 1, y: 0 }, rock: { x: 1, y: 3 } },
  ] as const)('TOR-05 $sensor facing $direction sees the rock across the edge', (c) => {
    const values = readSensors(world({ ...c.panda, direction: c.direction }, { rocks: [c.rock] }), [
      'rockFront',
      'rockLeft',
      'rockRight',
    ])
    expect(values).toEqual({
      rockFront: false,
      rockLeft: c.sensor === 'rockLeft',
      rockRight: c.sensor === 'rockRight',
    })
  })
})

describe('pushing a bonsai across the edge', () => {
  // The bonsai stands right in front of the edge; it is pushed onto the first cell across it.
  it.each(ACROSS_THE_EDGE)('TOR-07 pushes across the $direction edge', (c) => {
    const panda = { ...c.behind, direction: c.direction }
    const result = applyAction(world(panda, { bonsais: [c.panda], blossoms: [c.panda] }), 'move')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.world.panda).toEqual({ ...c.panda, direction: c.direction })
    expect(result.world.bonsais).toEqual([c.front])
    // The blossom under the bonsai stays where it was (game-semantics §4.5).
    expect(result.world.blossoms).toEqual([c.panda])
  })

  it.each(ACROSS_THE_EDGE)('TOR-08 a rock across the $direction edge blocks the push atomically', (c) => {
    const before = world({ ...c.behind, direction: c.direction }, { bonsais: [c.panda], rocks: [c.front] })
    const result = applyAction(before, 'move')
    expect(result).toEqual({
      ok: false,
      failure: { code: 'CANNOT_PUSH_BONSAI', params: { ...c.front, blockedBy: 'rock' } },
    })
  })
})

// ---- Properties --------------------------------------------------------------------------------

const mod = (n: number, m: number): number => ((n % m) + m) % m
const CLOCKWISE: Readonly<Record<Direction, Direction>> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
}

interface Transform {
  readonly cell: (c: Cell) => Cell
  readonly direction: (d: Direction) => Direction
}

function apply(t: Transform, w: World): World {
  const move = <T extends Cell>(c: T): T => ({ ...c, ...t.cell(c) })
  return {
    ...w,
    panda: { ...move(w.panda), direction: t.direction(w.panda.direction) },
    rocks: w.rocks.map(move),
    bonsais: w.bonsais.map(move),
    blossoms: w.blossoms.map(move),
  }
}

const shiftBy = (w: World, dx: number, dy: number): Transform => ({
  cell: (c) => ({ x: mod(c.x + dx, w.width), y: mod(c.y + dy, w.height) }),
  direction: (d) => d,
})

/** Clockwise quarter turn of a square world with y pointing down: (x, y) -> (n - 1 - y, x). */
const quarterTurn = (w: World): Transform => ({
  cell: (c) => ({ x: w.width - 1 - c.y, y: c.x }),
  direction: (d) => CLOCKWISE[d],
})

const key = (w: World): string => canonicalJson(canonicalWorld(w))

/** `transformed` must be `original` seen through `t`: same success, same world, same error. */
function expectSameOutcome(t: Transform, original: ActionResult, transformed: ActionResult): void {
  if (original.ok) {
    expect(transformed.ok).toBe(true)
    if (transformed.ok) expect(key(transformed.world)).toBe(key(apply(t, original.world)))
    return
  }
  expect(transformed.ok).toBe(false)
  if (transformed.ok) return
  const { params } = original.failure
  const cell = t.cell({ x: Number(params.x), y: Number(params.y) })
  expect(transformed.failure).toEqual({
    code: original.failure.code,
    params: {
      ...params,
      ...cell,
      ...(params.direction === undefined ? {} : { direction: t.direction(params.direction as Direction) }),
    },
  })
}

/** How often the samples actually crossed each edge: the properties must not pass vacuously. */
function crossings(w: World, counts: Record<string, number>): void {
  const { x, y, direction } = w.panda
  const atEdge = { east: x === w.width - 1, west: x === 0, north: y === 0, south: y === w.height - 1 }
  if (atEdge[direction]) counts[`front-${direction}`] = (counts[`front-${direction}`] ?? 0) + 1
  const left = { north: 'west', west: 'south', south: 'east', east: 'north' } as const
  if (atEdge[left[direction]]) counts[`left-${direction}`] = (counts[`left-${direction}`] ?? 0) + 1
}

describe('torus properties (seeded, tests/support/prng)', () => {
  it('shifting a world across the edges changes no sensor and no action outcome (400 worlds)', () => {
    const counts: Record<string, number> = {}
    for (let seed = 1; seed <= 400; seed++) {
      const r = prng(seed)
      const w = randomWorld(r, 6)
      const t = shiftBy(w, 1 + r.int(w.width - 1), r.int(w.height))
      const shifted = apply(t, w)
      crossings(shifted, counts)
      expect(readSensors(shifted, SENSORS)).toEqual(readSensors(w, SENSORS))
      const before = key(w)
      for (const action of ACTIONS) {
        expectSameOutcome(t, applyAction(w, action), applyAction(shifted, action))
      }
      expect(key(w)).toBe(before)
    }
    for (const d of DIRECTIONS) {
      expect(counts[`front-${d}`], `front across the ${d} edge`).toBeGreaterThan(10)
      expect(counts[`left-${d}`], `left side across an edge facing ${d}`).toBeGreaterThan(10)
    }
  })

  it('turning a square world by 90° turns every outcome with it (400 worlds)', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const r = prng(seed)
      const sized = randomWorld(r, 6)
      const n = sized.width
      // A square world: drop what lies outside n × n.
      const inside = (c: Cell) => c.y < n
      const w: World = {
        ...sized,
        height: n,
        panda: inside(sized.panda) ? sized.panda : { ...sized.panda, y: 0 },
        rocks: sized.rocks.filter(inside),
        bonsais: sized.bonsais.filter(inside),
        blossoms: sized.blossoms.filter(inside),
      }
      // The moved panda may now stand on a rock or a bonsai; skip such worlds.
      const occupied = [...w.rocks, ...w.bonsais].some((c) => c.x === w.panda.x && c.y === w.panda.y)
      if (occupied) continue
      expect(validateWorld(w)).toEqual([])
      let current = w
      let turned = w
      for (let quarter = 0; quarter < 4; quarter++) {
        const t = quarterTurn(current)
        turned = apply(t, current)
        expect(readSensors(turned, SENSORS)).toEqual(readSensors(current, SENSORS))
        for (const action of ACTIONS) {
          expectSameOutcome(t, applyAction(current, action), applyAction(turned, action))
        }
        current = turned
      }
      // Four quarter turns are the identity.
      expect(key(turned)).toBe(key(w))
    }
  })
})
