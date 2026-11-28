import { describe, expect, it } from 'vitest'
import {
  edgeLanes,
  ESTIMATED_LABEL,
  floatingGeometry,
  innerLoops,
  LABEL_HEIGHT,
  LABEL_WIDTH,
  layoutEdges,
  selfLoopGeometry,
  type Box,
} from './edge-geometry'

const overlap = (a: { labelX: number; labelY: number }, b: { labelX: number; labelY: number }) =>
  Math.abs(a.labelX - b.labelX) < LABEL_WIDTH && Math.abs(a.labelY - b.labelY) < LABEL_HEIGHT

const box = (x: number, y: number): Box => ({ x, y, width: 150, height: 70 })
const inside = (b: Box, p: { x: number; y: number }) =>
  p.x > b.x + 0.5 && p.x < b.x + b.width - 0.5 && p.y > b.y + 0.5 && p.y < b.y + b.height - 0.5

/** Start and end point of a path "M x y Q cx cy x y". */
function ends(path: string): [{ x: number; y: number }, { x: number; y: number }] {
  const n = path.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? []
  return [
    { x: n[0] ?? 0, y: n[1] ?? 0 },
    { x: n.at(-2) ?? 0, y: n.at(-1) ?? 0 },
  ]
}

describe('edge geometry (owner feedback: labels of parallel edges must not overlap)', () => {
  it('groups edges by state pair regardless of direction and centres the lanes', () => {
    const lanes = edgeLanes([
      { id: 't1', from: 's1', to: 's2' },
      { id: 't2', from: 's2', to: 's1' },
      { id: 't3', from: 's1', to: 's2' },
      { id: 't4', from: 's1', to: 's1' },
      { id: 't5', from: 's1', to: 's1' },
      { id: 't6', from: 's2', to: 'STOP' },
    ])
    expect([lanes.get('t1')?.lane, lanes.get('t2')?.lane, lanes.get('t3')?.lane]).toEqual([-1, 0, 1])
    expect(lanes.get('t2')?.flip).toBe(true)
    expect([lanes.get('t4')?.loop, lanes.get('t5')?.loop]).toEqual([0, 1])
    expect(lanes.get('t6')?.lane).toBe(0)
  })

  it('labels of three edges between two states never overlap, at any angle', () => {
    const a = box(0, 0)
    for (let deg = 0; deg < 360; deg += 15) {
      const r = (deg * Math.PI) / 180
      const b = box(500 * Math.cos(r), 500 * Math.sin(r))
      const e1 = floatingGeometry(a, b, -1, false)
      const e2 = floatingGeometry(b, a, 0, true)
      const e3 = floatingGeometry(a, b, 1, false)
      expect(overlap(e1, e2), `${String(deg)}° 1/2`).toBe(false)
      expect(overlap(e2, e3), `${String(deg)}° 2/3`).toBe(false)
      expect(overlap(e1, e3), `${String(deg)}° 1/3`).toBe(false)
    }
  })

  it('opposite single edges lie on opposite sides', () => {
    const a = box(0, 0)
    const b = box(400, 0)
    const lanes = edgeLanes([
      { id: 'x', from: 's1', to: 's2' },
      { id: 'y', from: 's2', to: 's1' },
    ])
    const ex = floatingGeometry(a, b, lanes.get('x')?.lane ?? 0, false)
    const ey = floatingGeometry(b, a, lanes.get('y')?.lane ?? 0, true)
    expect(overlap(ex, ey)).toBe(false)
  })

  it('edges start and end on the node borders, not inside or at fixed handles', () => {
    const a = box(0, 0)
    const b = box(-300, 400) // below left: a fixed right-hand handle would cross the diagram
    const [start, end] = ends(floatingGeometry(a, b, 0, false).path)
    expect(inside(a, start)).toBe(false)
    expect(inside(b, end)).toBe(false)
    expect(start.y).toBeCloseTo(a.y + a.height, 0) // leaves through the bottom
    expect(end.y).toBeCloseTo(b.y, 0) // enters through the top
  })

  it('ids of the loops inside each self-loop, per state', () => {
    const loops = innerLoops([
      { id: 'a', from: 's1', to: 's1' },
      { id: 'x', from: 's1', to: 's2' },
      { id: 'b', from: 's1', to: 's1' },
      { id: 'c', from: 's2', to: 's2' },
      { id: 'd', from: 's1', to: 's1' },
    ])
    expect(Object.fromEntries(loops)).toEqual({ a: [], b: ['a'], c: [], d: ['a', 'b'] })
  })
})

/** Points of a path: every number pair (end and control points). */
function points(path: string): { x: number; y: number }[] {
  const n = path.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? []
  return Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[2 * i] ?? 0, y: n[2 * i + 1] ?? 0 }))
}

/** Samples the drop-shaped first loop "M s C c1, c2, e". */
function dropSamples(path: string): { x: number; y: number }[] {
  const [s, c1, c2, e] = points(path)
  if (s === undefined || c1 === undefined || c2 === undefined || e === undefined) return []
  return Array.from({ length: 41 }, (_, i) => {
    const t = i / 40
    const u = 1 - t
    const f = (a: number, b: number, c: number, d: number) =>
      u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
    return { x: f(s.x, c1.x, c2.x, e.x), y: f(s.y, c1.y, c2.y, e.y) }
  })
}

describe('self-loops never cross a label (owner feedback 2026-11-27, ADR-107)', () => {
  const state = box(0, 200)
  const tall = { width: 180, height: 90 } // a rule with several actions and a badge

  it('the label of the first loop stands above the loop, whatever its height', () => {
    const loop = selfLoopGeometry(state)
    const samples = dropSamples(loop.path)
    // labelY is the bottom of the label (anchored there in the page).
    expect(Math.min(...samples.map((p) => p.y))).toBeGreaterThan(loop.labelY)
    expect(loop.apex).toBeCloseTo(Math.min(...samples.map((p) => p.y)), 0)
    expect(Math.max(...samples.map((p) => Math.abs(p.x - 75)))).toBeLessThanOrEqual(loop.halfWidth)
    // Both ends on the top border of the state.
    expect(samples[0]?.y).toBe(200)
    expect(samples.at(-1)?.y).toBe(200)
  })

  it('every further loop is an arch around the loops and labels inside it', () => {
    const sizes = [tall, { width: 120, height: 40 }, ESTIMATED_LABEL]
    for (let k = 1; k <= sizes.length; k++) {
      const inner = sizes.slice(0, k)
      const before = selfLoopGeometry(state, inner.slice(0, -1))
      const label = inner.at(-1) ?? ESTIMATED_LABEL
      const arch = selfLoopGeometry(state, inner)
      const pts = points(arch.path)
      // Its own label stands on top of it.
      expect(Math.min(...pts.map((p) => p.y))).toBe(arch.apex)
      expect(arch.labelY).toBeLessThan(arch.apex)
      // It passes above and beside the inner loop's label and the inner loop.
      expect(arch.apex).toBeLessThan(before.labelY - label.height)
      expect(arch.halfWidth).toBeGreaterThan(Math.max(label.width / 2, before.halfWidth))
      expect(Math.max(...pts.map((p) => Math.abs(p.x - 75)))).toBe(arch.halfWidth)
      expect(pts[0]?.y).toBe(200)
      expect(pts.at(-1)?.y).toBe(200)
    }
  })

  it('a taller inner label lifts the arch around it', () => {
    const low = selfLoopGeometry(state, [{ width: 150, height: 40 }])
    const high = selfLoopGeometry(state, [{ width: 150, height: 90 }])
    expect(low.apex - high.apex).toBe(50)
  })
})

describe('edges bend around other states (ADR-039)', () => {
  const box = (x: number, y: number) => ({ x, y, width: 200, height: 100 })
  it('a straight edge through a third state bends until it is clear', () => {
    const source = box(0, 0)
    const target = box(800, 0)
    const middle = box(400, 0)
    const straight = floatingGeometry(source, target, 0, false)
    expect(straight.labelY).toBe(50)
    const bent = floatingGeometry(source, target, 0, false, [middle])
    // The label (and with it the curve) moved off the middle state.
    expect(Math.abs(bent.labelY - 50)).toBeGreaterThanOrEqual(100)
  })

  it('leaves edges without obstacles exactly as before', () => {
    const a = floatingGeometry(box(0, 0), box(400, 300), 0.5, false)
    const b = floatingGeometry(box(0, 0), box(400, 300), 0.5, false, [box(2000, 2000)])
    expect(b).toEqual(a)
  })
})

describe('rule labels do not overlap each other (PD-061: chip labels)', () => {
  const size = { width: 150, height: 80 }
  const apart = (a: { labelX: number; labelY: number }, b: { labelX: number; labelY: number }) =>
    Math.abs(a.labelX - b.labelX) >= size.width || Math.abs(a.labelY - b.labelY) >= size.height

  it('of two crossing edges, the later one bends away from the earlier label', () => {
    const nodes = new Map([
      ['a', box(0, 0)],
      ['b', box(700, 400)],
      ['c', box(0, 400)],
      ['d', box(700, 0)],
    ])
    const edges = [
      { id: 'x', source: 'a', target: 'b', lane: 0, flip: false, innerLoops: [] },
      { id: 'y', source: 'c', target: 'd', lane: 0, flip: false, innerLoops: [] },
    ]
    const layout = layoutEdges(edges, nodes, () => size)
    const x = layout.get('x')
    const y = layout.get('y')
    expect(x).toEqual(floatingGeometry(box(0, 0), box(700, 400), 0, false, [box(0, 400), box(700, 0)], size))
    expect(x !== undefined && y !== undefined && apart(x, y)).toBe(true)
  })

  it('places self-loops as they are and keeps other labels off them', () => {
    const nodes = new Map([
      ['a', box(0, 0)],
      ['b', box(0, -350)], // straight above: the edge's label would sit on the loop's label
    ])
    const edges = [
      { id: 'up', source: 'b', target: 'a', lane: 0, flip: true, innerLoops: [] },
      { id: 'loop', source: 'a', target: 'a', lane: 0, flip: false, innerLoops: [] },
    ]
    const layout = layoutEdges(edges, nodes, () => size)
    expect(layout.get('loop')).toEqual(selfLoopGeometry(box(0, 0), []))
    const loop = layout.get('loop')
    const up = layout.get('up')
    // The loop label is anchored at its bottom centre.
    const loopCentre =
      loop === undefined ? undefined : { labelX: loop.labelX, labelY: loop.labelY - size.height / 2 }
    const straight = floatingGeometry(box(0, -350), box(0, 0), 0, true, [], size)
    expect(loopCentre !== undefined && apart(straight, loopCentre)).toBe(false)
    expect(up !== undefined && loopCentre !== undefined && apart(up, loopCentre)).toBe(true)
  })
})
