// Pure scene layout: World -> sprite placements in pixels (no PixiJS, testable in Node).
// Rules: visual-guidelines.md (sizes, blossom overlays), ADR-005/PD-001 (torus edge explanation).
import type { Cell, Direction, World } from '../core/types'
import { bonsaiSprite, rockSprite } from './garden'
import {
  groundedAnchorY,
  pandaSpriteId,
  SPRITE_METRICS,
  type PandaPose,
  type PandaView,
  type SpriteId,
} from './sprites'

export type LayerId = 'rocks' | 'bonsais' | 'blossoms' | 'panda' | 'overlay'

export type BlossomContext = 'alone' | 'underPanda' | 'underBonsai'

export interface SpritePlacement {
  readonly key: string
  readonly sprite: SpriteId
  readonly layer: LayerId
  /** Logical cell in the world (for ghosts: the real cell that is mirrored). */
  readonly cell: Cell
  /** Centre in board pixels; the board's cell (0,0) starts at (0,0). */
  readonly cx: number
  readonly cy: number
  readonly width: number
  readonly height: number
  readonly mirrored: boolean
  /** Copy shown in the one-cell margin to explain the torus wrap. */
  readonly ghost: boolean
  readonly blossomContext?: BlossomContext
  /** Opacity during animations (1 when omitted). */
  readonly alpha?: number
  /** Animation transforms (panda only): rotation in radians, scale factors, vertical offset in px. */
  readonly rotation?: number
  readonly scaleX?: number
  readonly scaleY?: number
  readonly offsetY?: number
}

/** Blossom overlay anchors inside the cell (fractions of T); the size never changes. */
export const BLOSSOM_ANCHORS: Readonly<Record<BlossomContext, Cell>> = {
  alone: { x: 0.5, y: 0.5 },
  underPanda: { x: 0.74, y: 0.74 },
  underBonsai: { x: 0.25, y: 0.76 },
}

const PANDA_VIEW: Readonly<Record<Direction, { view: PandaView; mirrored: boolean }>> = {
  north: { view: 'north', mirrored: false },
  east: { view: 'east', mirrored: false },
  south: { view: 'south', mirrored: false },
  // West is the mirrored east view (visual guidelines).
  west: { view: 'east', mirrored: true },
}

function pandaSprite(
  direction: Direction,
  pose: PandaPose = 'idle',
): { sprite: SpriteId; mirrored: boolean } {
  const { view, mirrored } = PANDA_VIEW[direction]
  return { sprite: pandaSpriteId(view, pose), mirrored }
}

const key = (c: Cell) => `${c.x},${c.y}`
/** Pink and white blossoms behave the same in animations (PD-012). */
const isBlossom = (p: SpritePlacement): boolean => p.sprite === 'blossom' || p.sprite === 'blossom-white'

export interface LayoutOptions {
  /** Draw the wrapped neighbour cells in a one-cell margin around the board. */
  readonly ghosts: boolean
}

/** Board cell positions that show the given world cell: the cell itself plus margin copies. */
function positionsOf(world: World, cell: Cell, ghosts: boolean): { at: Cell; ghost: boolean }[] {
  const result = [{ at: cell, ghost: false }]
  if (!ghosts) return result
  const xs = [cell.x, ...(cell.x === 0 ? [world.width] : []), ...(cell.x === world.width - 1 ? [-1] : [])]
  const ys = [cell.y, ...(cell.y === 0 ? [world.height] : []), ...(cell.y === world.height - 1 ? [-1] : [])]
  for (const x of xs)
    for (const y of ys) if (x !== cell.x || y !== cell.y) result.push({ at: { x, y }, ghost: true })
  return result
}

export function layoutWorld(
  world: World,
  tile: number,
  options: LayoutOptions = { ghosts: true },
): SpritePlacement[] {
  const bonsais = new Set(world.bonsais.map(key))
  const pandaKey = key(world.panda)
  const placements: SpritePlacement[] = []

  const place = (
    sprite: SpriteId,
    layer: LayerId,
    cell: Cell,
    anchor: Cell,
    extra: { mirrored?: boolean; blossomContext?: BlossomContext } = {},
  ) => {
    const m = SPRITE_METRICS[sprite]
    const width = m.widthOfCell * tile
    for (const { at, ghost } of positionsOf(world, cell, options.ghosts)) {
      placements.push({
        key: `${layer}:${key(cell)}@${key(at)}`,
        sprite,
        layer,
        cell,
        cx: (at.x + anchor.x) * tile,
        cy: (at.y + anchor.y) * tile,
        width,
        height: width * m.aspect,
        mirrored: extra.mirrored ?? false,
        ghost,
        ...(extra.blossomContext === undefined ? {} : { blossomContext: extra.blossomContext }),
      })
    }
  }

  const centre = { x: 0.5, y: 0.5 }
  // Every rock and bonsai has one of several shapes, all standing on one ground line (PD-067).
  for (const c of world.rocks) {
    const sprite = rockSprite(c, world)
    place(sprite, 'rocks', c, { x: 0.5, y: groundedAnchorY(sprite) })
  }
  world.bonsais.forEach((c, index) => {
    const sprite = bonsaiSprite(index, world)
    place(sprite, 'bonsais', c, { x: 0.5, y: groundedAnchorY(sprite) })
  })
  for (const c of world.blossoms) {
    const context: BlossomContext =
      key(c) === pandaKey ? 'underPanda' : bonsais.has(key(c)) ? 'underBonsai' : 'alone'
    // Covered blossoms are drawn in front of their cover (overlay) so they stay visible.
    const sprite = c.kind === 'white' ? 'blossom-white' : 'blossom'
    place(sprite, context === 'alone' ? 'blossoms' : 'overlay', c, BLOSSOM_ANCHORS[context], {
      blossomContext: context,
    })
  }
  const { sprite, mirrored } = pandaSprite(world.panda.direction)
  place(sprite, 'panda', world.panda, centre, { mirrored })
  return placements
}

/** Board size in pixels including the optional ghost margin. */
export function boardSize(
  world: World,
  tile: number,
  ghosts: boolean,
): { width: number; height: number; origin: number } {
  const margin = ghosts ? tile : 0
  return { width: world.width * tile + 2 * margin, height: world.height * tile + 2 * margin, origin: margin }
}

const VECTOR: Readonly<Record<Direction, Cell>> = {
  north: { x: 0, y: -1 },
  east: { x: 1, y: 0 },
  south: { x: 0, y: 1 },
  west: { x: -1, y: 0 },
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k

/**
 * Target of a movement: across a torus edge the sprite first moves one cell beyond the edge (into
 * the margin) instead of sliding across the whole board; the next frame then shows the wrapped cell.
 */
function movementTarget(
  from: SpritePlacement,
  to: SpritePlacement,
  direction: Direction,
  tile: number,
): Cell {
  const jumped = Math.abs(to.cx - from.cx) > tile * 1.5 || Math.abs(to.cy - from.cy) > tile * 1.5
  if (!jumped) return { x: to.cx, y: to.cy }
  const v = VECTOR[direction]
  return { x: from.cx + v.x * tile, y: from.cy + v.y * tile }
}

function moved(p: SpritePlacement, from: Cell, to: Cell, k: number): SpritePlacement {
  return { ...p, cx: lerp(from.x, to.x, k), cy: lerp(from.y, to.y, k) }
}

export type PandaAction = 'move' | 'push' | 'turn' | 'bend' | 'none'

/**
 * Pose and body motion of the panda during one action (owner feedback on M5: walking, pushing,
 * picking and placing are animated). Pure and deterministic in k; the logical step is unchanged.
 * - move: alternating steps with a small hop and sway;
 * - push: the same steps, leaning into the pushed bonsai;
 * - bend (pickBlossom/placeBlossom): bends down and up again – the blossom keeps its size;
 * - turn: a small hop while the view switches halfway.
 */
export function pandaMotion(
  action: PandaAction,
  direction: Direction,
  k: number,
  tile: number,
  mirrored: boolean,
): Partial<Pick<SpritePlacement, 'sprite' | 'mirrored' | 'rotation' | 'scaleX' | 'scaleY' | 'offsetY'>> {
  const wave = Math.sin(Math.PI * k)
  const step: PandaPose = k < 0.5 ? 'stepA' : 'stepB'
  // Leaning forward: clockwise for the east view, mirrored for west; a squash for north/south.
  const lean = direction === 'east' ? 1 : direction === 'west' ? -1 : 0
  switch (action) {
    case 'move':
      return {
        ...pandaSprite(direction, step),
        mirrored,
        offsetY: -wave * 0.08 * tile,
        rotation: Math.sin(2 * Math.PI * k) * 0.06,
        scaleY: 1 + wave * 0.03,
      }
    case 'push':
      return {
        ...pandaSprite(direction, step),
        mirrored,
        offsetY: -wave * 0.03 * tile,
        rotation: lean * 0.14,
        scaleX: 1 + (lean === 0 ? 0.05 : 0.02),
        scaleY: lean === 0 ? 0.95 : 0.98,
      }
    case 'bend':
      return {
        ...pandaSprite(direction, wave > 0.35 ? 'bend' : 'idle'),
        mirrored,
        offsetY: wave * 0.04 * tile,
        scaleY: 1 - wave * 0.08,
        scaleX: 1 + wave * 0.04,
      }
    case 'turn':
      return { offsetY: -wave * 0.06 * tile, scaleY: 1 + wave * 0.02 }
    case 'none':
      return {}
  }
}

/**
 * Celebration after a normal halt (owner feedback on M5: animate stopping): two small jumps in the
 * happy pose, ending in the plain view at k = 1.
 */
export function celebrationFrame(world: World, k: number, tile: number): SpritePlacement[] {
  const placements = layoutWorld(world, tile, { ghosts: false })
  if (k >= 1) return placements
  const jump = Math.abs(Math.sin(2 * Math.PI * k))
  return placements.map((p) =>
    p.layer === 'panda'
      ? {
          ...p,
          ...pandaSprite(world.panda.direction, 'happy'),
          offsetY: -jump * 0.16 * tile,
          scaleY: 1 + jump * 0.04,
          scaleX: 1 - jump * 0.02,
        }
      : p,
  )
}

/**
 * The plain view with the panda (and its wrap copies) in another pose: sad after a normal halt
 * that missed the goal (PD-056).
 */
export function posedFrame(world: World, tile: number, pose: PandaPose): SpritePlacement[] {
  const posed = pandaSprite(world.panda.direction, pose)
  return layoutWorld(world, tile).map((p) => (p.layer === 'panda' ? { ...p, ...posed } : p))
}

/**
 * Placements between two consecutive worlds of one action (0 <= k <= 1) – visual guidelines:
 * picking moves the blossom at unchanged size to the panda and fades it out; placing lets it appear
 * at the panda and move to its cell anchor. Turning switches the panda sprite halfway.
 */
export function interpolateFrame(prev: World, next: World, k: number, tile: number): SpritePlacement[] {
  const a = layoutWorld(prev, tile, { ghosts: false })
  const b = layoutWorld(next, tile, { ghosts: false })
  const result: SpritePlacement[] = []
  const direction = next.panda.direction
  const pandaA = a.find((p) => p.layer === 'panda')
  const pandaB = b.find((p) => p.layer === 'panda')
  if (pandaA === undefined || pandaB === undefined) return b
  const pandaTo = movementTarget(pandaA, pandaB, direction, tile)
  const base = moved(k < 0.5 ? pandaA : pandaB, { x: pandaA.cx, y: pandaA.cy }, pandaTo, k)

  for (const p of b.filter((x) => x.layer === 'rocks')) result.push(p)

  const bonsaiKey = (p: SpritePlacement) => key(p.cell)
  const bonsaisA = a.filter((p) => p.layer === 'bonsais')
  const bonsaisB = b.filter((p) => p.layer === 'bonsais')
  const keysA = new Set(bonsaisA.map(bonsaiKey))
  const keysB = new Set(bonsaisB.map(bonsaiKey))
  const pushedFrom = bonsaisA.find((p) => !keysB.has(bonsaiKey(p)))
  const pushedTo = bonsaisB.find((p) => !keysA.has(bonsaiKey(p)))
  const blossomCountA = a.filter(isBlossom).length
  const blossomCountB = b.filter(isBlossom).length
  const action: PandaAction =
    pushedFrom !== undefined
      ? 'push'
      : pandaA.cx !== pandaB.cx || pandaA.cy !== pandaB.cy
        ? 'move'
        : prev.panda.direction !== next.panda.direction
          ? 'turn'
          : blossomCountB !== blossomCountA
            ? 'bend'
            : 'none'
  const pandaNow = { ...base, ...pandaMotion(action, next.panda.direction, k, tile, base.mirrored) }
  for (const p of bonsaisB) {
    if (pushedFrom !== undefined && p === pushedTo) {
      result.push(
        moved(p, { x: pushedFrom.cx, y: pushedFrom.cy }, movementTarget(pushedFrom, p, direction, tile), k),
      )
    } else {
      result.push(p)
    }
  }

  const blossomsA = new Map(a.filter(isBlossom).map((p) => [key(p.cell), p]))
  const blossomsB = new Map(b.filter(isBlossom).map((p) => [key(p.cell), p]))
  for (const [cellKey, p] of blossomsB) {
    const before = blossomsA.get(cellKey)
    if (before !== undefined) {
      // Same blossom; its anchor may change when the panda or a bonsai arrives or leaves.
      result.push(moved(p, { x: before.cx, y: before.cy }, { x: p.cx, y: p.cy }, k))
    } else {
      // placeBlossom: appears at the panda's body and moves to the cell anchor (same size).
      result.push({
        ...moved(p, { x: pandaA.cx, y: pandaA.cy }, { x: p.cx, y: p.cy }, k),
        layer: 'overlay',
        alpha: Math.min(1, k * 2),
      })
    }
  }
  for (const [cellKey, p] of blossomsA) {
    if (blossomsB.has(cellKey)) continue
    // pickBlossom: moves at unchanged size to the panda and fades out.
    result.push({
      ...moved(p, { x: p.cx, y: p.cy }, { x: pandaNow.cx, y: pandaNow.cy }, k),
      layer: 'overlay',
      alpha: 1 - k,
    })
  }
  result.push(pandaNow)
  return result
}

export interface PawMark {
  readonly x: number
  readonly y: number
  readonly direction: Direction
}

export interface PawCircle {
  readonly cx: number
  readonly cy: number
  readonly r: number
  /** Older prints fade (0..1). */
  readonly alpha: number
}

const UNIT: Readonly<Record<Direction, Cell>> = {
  north: { x: 0, y: -1 },
  south: { x: 0, y: 1 },
  east: { x: 1, y: 0 },
  west: { x: -1, y: 0 },
}

/**
 * Paw prints of the trail (ADR-035): one print per cell, a pad and three toes pointing in the
 * direction the panda walked on. Board coordinates without the ghost margin; older prints fade.
 */
export function pawPrints(trail: readonly PawMark[], tile: number): PawCircle[] {
  const circles: PawCircle[] = []
  trail.forEach((mark, i) => {
    const alpha = 0.35 + 0.45 * ((i + 1) / trail.length)
    const d = UNIT[mark.direction]
    const side = { x: -d.y, y: d.x }
    const cx = (mark.x + 0.5) * tile
    const cy = (mark.y + 0.5) * tile
    circles.push({ cx: cx - d.x * tile * 0.06, cy: cy - d.y * tile * 0.06, r: tile * 0.1, alpha })
    for (const s of [-1, 0, 1]) {
      const forward = s === 0 ? 0.16 : 0.12
      circles.push({
        cx: cx + d.x * tile * forward + side.x * tile * 0.1 * s,
        cy: cy + d.y * tile * forward + side.y * tile * 0.1 * s,
        r: tile * 0.045,
        alpha,
      })
    }
  })
  return circles
}
