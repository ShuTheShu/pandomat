import { describe, expect, it } from 'vitest'
import {
  edgeLanes,
  floatingGeometry,
  LABEL_HEIGHT,
  LABEL_WIDTH,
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

  it('stacked self-loop labels keep at least a label height apart', () => {
    const first = selfLoopGeometry(box(0, 0), 0)
    const second = selfLoopGeometry(box(0, 0), 1)
    expect(first.labelY - second.labelY).toBeGreaterThanOrEqual(LABEL_HEIGHT)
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
