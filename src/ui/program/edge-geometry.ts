// Pure geometry of rule edges in the state diagram (owner feedback on M5: edge labels overlapped).
// Edges are "floating": they run between the node centres and are clipped at the node borders, so
// they never cut through other nodes from a fixed handle. Parallel and opposite edges between two
// states run on separate lanes; self-loops are stacked on top of their state.

/** Approximate size of an edge label (CSS: max-width 12rem, two lines) for lane spacing. */
export const LABEL_WIDTH = 200
export const LABEL_HEIGHT = 54
const LANE_GAP = 14

export interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

interface Point {
  readonly x: number
  readonly y: number
}

export interface EdgeGeometry {
  readonly path: string
  readonly labelX: number
  readonly labelY: number
}

const centre = (b: Box): Point => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

/** Where the ray from the box centre towards `toward` leaves the box. */
function exitPoint(box: Box, toward: Point): Point {
  const c = centre(box)
  const dx = toward.x - c.x
  const dy = toward.y - c.y
  if (dx === 0 && dy === 0) return c
  const sx = dx === 0 ? Infinity : box.width / 2 / Math.abs(dx)
  const sy = dy === 0 ? Infinity : box.height / 2 / Math.abs(dy)
  const s = Math.min(sx, sy)
  return { x: c.x + dx * s, y: c.y + dy * s }
}

const fmt = (n: number): string => String(Math.round(n * 10) / 10)

/** Extra bend per try when an edge would cross another state (ADR-039). */
const BEND_STEP = 70
const OBSTACLE_MARGIN = 14
const MAX_BENDS = 5

function inside(p: Point, b: Box, margin: number): boolean {
  return (
    p.x > b.x - margin && p.x < b.x + b.width + margin && p.y > b.y - margin && p.y < b.y + b.height + margin
  )
}

/** True if the curve or its label touches one of the other states. */
function blocked(start: Point, control: Point, end: Point, label: Point, obstacles: readonly Box[]): boolean {
  if (obstacles.length === 0) return false
  const labelBox: Box = {
    x: label.x - LABEL_WIDTH / 2,
    y: label.y - LABEL_HEIGHT / 2,
    width: LABEL_WIDTH,
    height: LABEL_HEIGHT,
  }
  for (const o of obstacles) {
    const apart =
      labelBox.x > o.x + o.width ||
      labelBox.x + labelBox.width < o.x ||
      labelBox.y > o.y + o.height ||
      labelBox.y + labelBox.height < o.y
    if (!apart) return true
    for (let i = 1; i < 20; i++) {
      const t = i / 20
      const u = 1 - t
      const p = {
        x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
        y: u * u * start.y + 2 * u * t * control.y + t * t * end.y,
      }
      if (inside(p, o, OBSTACLE_MARGIN)) return true
    }
  }
  return false
}

/**
 * Edge between two different states on lane `lane` (centred around 0). All edges of one state pair
 * share the orientation (`flip` for the reverse direction), so opposite edges get opposite sides.
 * The lane distance is the label extent along the normal, so labels of one group never overlap.
 * If the edge or its label would cross another state (`obstacles`), it bends further out, first
 * away from its neighbour lanes (ADR-039).
 */
export function floatingGeometry(
  source: Box,
  target: Box,
  lane: number,
  flip: boolean,
  obstacles: readonly Box[] = [],
): EdgeGeometry {
  const s = centre(source)
  const t = centre(target)
  const dx = flip ? s.x - t.x : t.x - s.x
  const dy = flip ? s.y - t.y : t.y - s.y
  const length = Math.hypot(dx, dy) || 1
  const nx = -dy / length
  const ny = dx / length
  const spacing = Math.abs(nx) * LABEL_WIDTH + Math.abs(ny) * LABEL_HEIGHT + LANE_GAP
  const mid = { x: (s.x + t.x) / 2, y: (s.y + t.y) / 2 }
  const side = lane < 0 ? -1 : 1
  const bends = [0, ...Array.from({ length: MAX_BENDS }, (_, i) => [side * (i + 1), -side * (i + 1)]).flat()]
  const shape = (bend: number) => {
    const shift = lane * spacing + bend * BEND_STEP
    // A quadratic curve passes its control point's half-way offset at t = 0.5.
    const control = { x: mid.x + nx * shift * 2, y: mid.y + ny * shift * 2 }
    const label = { x: mid.x + nx * shift, y: mid.y + ny * shift }
    return { control, label, start: exitPoint(source, control), end: exitPoint(target, control) }
  }
  const chosen =
    bends.map(shape).find((g) => !blocked(g.start, g.control, g.end, g.label, obstacles)) ?? shape(0)
  const { start, control, end, label } = chosen
  return {
    path: `M ${fmt(start.x)} ${fmt(start.y)} Q ${fmt(control.x)} ${fmt(control.y)} ${fmt(end.x)} ${fmt(end.y)}`,
    labelX: label.x,
    labelY: label.y,
  }
}

/** Self-loops leave and enter the top of their state; stacked ones keep a label height apart. */
export function selfLoopGeometry(box: Box, loop: number): EdgeGeometry {
  const c = centre(box)
  const top = box.y
  const lift = 80 + loop * ((LABEL_HEIGHT + LANE_GAP) / 0.75)
  const sx = c.x + 24
  const tx = c.x - 24
  return {
    path: `M ${fmt(sx)} ${fmt(top)} C ${fmt(sx + 70)} ${fmt(top - lift)}, ${fmt(tx - 70)} ${fmt(top - lift)}, ${fmt(tx)} ${fmt(top)}`,
    labelX: c.x,
    // A cubic with both controls at -lift peaks at 0.75 * lift.
    labelY: top - lift * 0.75,
  }
}

/** Lane, orientation and loop index per transition. */
export function edgeLanes(
  transitions: readonly { readonly id: string; readonly from: string; readonly to: string }[],
): Map<string, { lane: number; flip: boolean; loop: number }> {
  const keyOf = (tr: { readonly from: string; readonly to: string }) =>
    tr.from === tr.to ? `loop:${tr.from}` : [tr.from, tr.to].sort().join('|')
  const groups = new Map<string, string[]>()
  for (const tr of transitions) groups.set(keyOf(tr), [...(groups.get(keyOf(tr)) ?? []), tr.id])
  const result = new Map<string, { lane: number; flip: boolean; loop: number }>()
  for (const tr of transitions) {
    const group = groups.get(keyOf(tr)) ?? []
    const index = group.indexOf(tr.id)
    result.set(tr.id, { lane: index - (group.length - 1) / 2, flip: tr.from > tr.to, loop: index })
  }
  return result
}
