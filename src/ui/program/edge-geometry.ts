// Pure geometry of rule edges in the state diagram (owner feedback on M5: edge labels overlapped).
// Edges are "floating": they run between the node centres and are clipped at the node borders, so
// they never cut through other nodes from a fixed handle. Parallel and opposite edges between two
// states run on separate lanes; self-loops are stacked on top of their state.

/** Approximate size of an edge label (title, condition chips, action tiles) for lane spacing. */
export const LABEL_WIDTH = 200
export const LABEL_HEIGHT = 84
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

/** True if the curve or its label touches one of the other states (or labels placed before). */
function blocked(
  start: Point,
  control: Point,
  end: Point,
  label: Point,
  obstacles: readonly Box[],
  size: LabelSize,
  curve = true,
): boolean {
  if (obstacles.length === 0) return false
  const labelBox: Box = {
    x: label.x - size.width / 2,
    y: label.y - size.height / 2,
    width: size.width,
    height: size.height,
  }
  for (const o of obstacles) {
    const apart =
      labelBox.x > o.x + o.width ||
      labelBox.x + labelBox.width < o.x ||
      labelBox.y > o.y + o.height ||
      labelBox.y + labelBox.height < o.y
    if (!apart) return true
    if (!curve) continue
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
 * away from its neighbour lanes (ADR-039). `labelSize` is the size of its own label for that check;
 * `labels` are other labels it should avoid, where it can without crossing a state.
 */
export function floatingGeometry(
  source: Box,
  target: Box,
  lane: number,
  flip: boolean,
  obstacles: readonly Box[] = [],
  labelSize: LabelSize = ESTIMATED_LABEL,
  labels: readonly Box[] = [],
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
  const shapes = bends.map(shape)
  const clear = (g: ReturnType<typeof shape>, boxes: readonly Box[], curve = true) =>
    !blocked(g.start, g.control, g.end, g.label, boxes, labelSize, curve)
  // PD-061: clear of states and labels; else the label clear of the other labels and only
  // the line crossing one; else clear of the states only.
  const chosen =
    shapes.find((g) => clear(g, [...obstacles, ...labels])) ??
    shapes.find((g) => clear(g, obstacles) && clear(g, labels, false)) ??
    shapes.find((g) => clear(g, obstacles)) ??
    shape(0)
  const { start, control, end, label } = chosen
  return {
    path: `M ${fmt(start.x)} ${fmt(start.y)} Q ${fmt(control.x)} ${fmt(control.y)} ${fmt(end.x)} ${fmt(end.y)}`,
    labelX: label.x,
    labelY: label.y,
  }
}

/** Size of a rule label in diagram units (measured in the page, or the estimate above). */
export interface LabelSize {
  readonly width: number
  readonly height: number
}

export const ESTIMATED_LABEL: LabelSize = { width: LABEL_WIDTH, height: LABEL_HEIGHT }

/** Geometry of a self-loop: its label stands on top of the loop (anchored at its bottom centre). */
export interface LoopGeometry extends EdgeGeometry {
  /** Highest point of the loop. */
  readonly apex: number
  /** How far the loop reaches to each side of the state's centre. */
  readonly halfWidth: number
}

/** Room between the top of a loop and the bottom of its label. */
export const LOOP_LABEL_GAP = 6
/** The innermost loop: a small drop shape; both controls at -lift make it peak at 0.75 · lift. */
const DROP_LIFT = 64
const DROP_FOOT = 24
const DROP_SPREAD = 70
/** The drop reaches about this far to each side (maximum of its cubic). */
const DROP_HALF_WIDTH = 40
/** Room between an arch and the loops and labels inside it. */
const ARCH_MARGIN = 14
const ARCH_CORNER = 18
/** Height of the curved foot that leads from the state to the arch's straight side. */
const ARCH_FOOT_HEIGHT = 24

/**
 * Self-loops leave and enter the top of their state (owner feedback 2026-11-27, ADR-107: the loop ran
 * through its own label). The label stands above the loop, so the loop is always visible whatever the label's
 * height. The first loop of a state is a small drop; every further loop is an arch around the loops
 * and labels before it (`inner`: their label sizes, innermost first), so no loop crosses any label.
 */
export function selfLoopGeometry(box: Box, inner: readonly LabelSize[] = []): LoopGeometry {
  const c = centre(box)
  const top = box.y
  let apex = top - DROP_LIFT * 0.75
  let halfWidth = DROP_HALF_WIDTH
  for (const label of inner) {
    const regionTop = apex - LOOP_LABEL_GAP - label.height
    apex = regionTop - ARCH_MARGIN
    halfWidth = Math.max(halfWidth, label.width / 2) + ARCH_MARGIN
  }
  const label = { labelX: c.x, labelY: apex - LOOP_LABEL_GAP, apex, halfWidth }
  if (inner.length === 0) {
    const sx = c.x + DROP_FOOT
    const tx = c.x - DROP_FOOT
    const lift = top - DROP_LIFT
    return {
      path: `M ${fmt(sx)} ${fmt(top)} C ${fmt(sx + DROP_SPREAD)} ${fmt(lift)}, ${fmt(tx - DROP_SPREAD)} ${fmt(lift)}, ${fmt(tx)} ${fmt(top)}`,
      ...label,
    }
  }
  // Feet a little apart per loop, so the arrows of stacked loops do not coincide.
  const foot = Math.max(0, Math.min(DROP_FOOT + 18 * inner.length, box.width / 2 - 6))
  const right = c.x + halfWidth
  const left = c.x - halfWidth
  const shoulder = top - ARCH_FOOT_HEIGHT
  const p = (x: number, y: number) => `${fmt(x)} ${fmt(y)}`
  return {
    path: [
      `M ${p(c.x + foot, top)}`,
      `C ${p(c.x + foot, top - 14)}, ${p(right, top - 10)}, ${p(right, shoulder)}`,
      `L ${p(right, apex + ARCH_CORNER)}`,
      `Q ${p(right, apex)} ${p(right - ARCH_CORNER, apex)}`,
      `L ${p(left + ARCH_CORNER, apex)}`,
      `Q ${p(left, apex)} ${p(left, apex + ARCH_CORNER)}`,
      `L ${p(left, shoulder)}`,
      `C ${p(left, top - 10)}, ${p(c.x - foot, top - 14)}, ${p(c.x - foot, top)}`,
    ].join(' '),
    ...label,
  }
}

/** Per self-loop: the ids of the loops of the same state inside it (innermost first). */
export function innerLoops(
  transitions: readonly { readonly id: string; readonly from: string; readonly to: string }[],
): Map<string, readonly string[]> {
  const byState = new Map<string, string[]>()
  const result = new Map<string, readonly string[]>()
  for (const tr of transitions) {
    if (tr.from !== tr.to) continue
    const before = byState.get(tr.from) ?? []
    result.set(tr.id, [...before])
    byState.set(tr.from, [...before, tr.id])
  }
  return result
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

/** What the layout of all rule edges needs to know about one edge. */
export interface EdgeSpec {
  readonly id: string
  readonly source: string
  readonly target: string
  readonly lane: number
  readonly flip: boolean
  /** Self-loops: ids of the loops of the same state inside this one (innermost first). */
  readonly innerLoops: readonly string[]
}

/**
 * Geometry of all rule edges of a diagram (PD-061: the bigger chip labels overlapped).
 * Self-loops are fixed and placed first; every other edge then bends around the other states and
 * around the labels placed before it, in the given order, so no two labels overlap where a bend can
 * avoid it. Label boxes use the measured sizes (`size`).
 */
export function layoutEdges(
  edges: readonly EdgeSpec[],
  nodes: ReadonlyMap<string, Box>,
  size: (id: string) => LabelSize,
): Map<string, EdgeGeometry> {
  const result = new Map<string, EdgeGeometry>()
  const labels: Box[] = []
  for (const edge of edges) {
    const box = nodes.get(edge.source)
    if (edge.source !== edge.target || box === undefined) continue
    const geometry = selfLoopGeometry(box, edge.innerLoops.map(size))
    const own = size(edge.id)
    result.set(edge.id, geometry)
    labels.push({ x: geometry.labelX - own.width / 2, y: geometry.labelY - own.height, ...own })
  }
  const states = [...nodes.entries()]
  for (const edge of edges) {
    const source = nodes.get(edge.source)
    const target = nodes.get(edge.target)
    if (edge.source === edge.target || source === undefined || target === undefined) continue
    const others = states.flatMap(([id, b]) => (id === edge.source || id === edge.target ? [] : [b]))
    const own = size(edge.id)
    const geometry = floatingGeometry(source, target, edge.lane, edge.flip, others, own, labels)
    result.set(edge.id, geometry)
    labels.push({ x: geometry.labelX - own.width / 2, y: geometry.labelY - own.height / 2, ...own })
  }
  return result
}
