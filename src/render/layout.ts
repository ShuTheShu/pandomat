// Pure scene layout: World -> sprite placements in pixels (no PixiJS, testable in Node).
// Rules: visual-guidelines.md (sizes, blossom overlays), ADR-005/PD-001 (torus edge explanation).
import type { Cell, Direction, World } from '../core/types'
import { SPRITE_METRICS, type SpriteId } from './sprites'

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
}

/** Blossom overlay anchors inside the cell (fractions of T); the size never changes. */
export const BLOSSOM_ANCHORS: Readonly<Record<BlossomContext, Cell>> = {
  alone: { x: 0.5, y: 0.5 },
  underPanda: { x: 0.74, y: 0.74 },
  underBonsai: { x: 0.25, y: 0.76 },
}

const PANDA_SPRITE: Readonly<Record<Direction, { sprite: SpriteId; mirrored: boolean }>> = {
  north: { sprite: 'panda-north', mirrored: false },
  east: { sprite: 'panda-east', mirrored: false },
  south: { sprite: 'panda-south', mirrored: false },
  // West is the mirrored east view (visual guidelines).
  west: { sprite: 'panda-east', mirrored: true },
}

const key = (c: Cell) => `${c.x},${c.y}`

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
  for (const c of world.rocks) place('rock', 'rocks', c, centre)
  for (const c of world.bonsais) place('bonsai', 'bonsais', c, centre)
  for (const c of world.blossoms) {
    const context: BlossomContext =
      key(c) === pandaKey ? 'underPanda' : bonsais.has(key(c)) ? 'underBonsai' : 'alone'
    // Covered blossoms are drawn in front of their cover (overlay) so they stay visible.
    place('blossom', context === 'alone' ? 'blossoms' : 'overlay', c, BLOSSOM_ANCHORS[context], {
      blossomContext: context,
    })
  }
  const { sprite, mirrored } = PANDA_SPRITE[world.panda.direction]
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
  const pandaNow = moved(k < 0.5 ? pandaA : pandaB, { x: pandaA.cx, y: pandaA.cy }, pandaTo, k)

  for (const p of b.filter((x) => x.sprite === 'rock')) result.push(p)

  const bonsaiKey = (p: SpritePlacement) => key(p.cell)
  const bonsaisA = a.filter((p) => p.sprite === 'bonsai')
  const bonsaisB = b.filter((p) => p.sprite === 'bonsai')
  const keysA = new Set(bonsaisA.map(bonsaiKey))
  const keysB = new Set(bonsaisB.map(bonsaiKey))
  const pushedFrom = bonsaisA.find((p) => !keysB.has(bonsaiKey(p)))
  const pushedTo = bonsaisB.find((p) => !keysA.has(bonsaiKey(p)))
  for (const p of bonsaisB) {
    if (pushedFrom !== undefined && p === pushedTo) {
      result.push(
        moved(p, { x: pushedFrom.cx, y: pushedFrom.cy }, movementTarget(pushedFrom, p, direction, tile), k),
      )
    } else {
      result.push(p)
    }
  }

  const blossomsA = new Map(a.filter((p) => p.sprite === 'blossom').map((p) => [key(p.cell), p]))
  const blossomsB = new Map(b.filter((p) => p.sprite === 'blossom').map((p) => [key(p.cell), p]))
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
