// Coordinates, torus topology and world validation (game-semantics §1, §2, §8; PD-001, PD-007).
import { error, type Diagnostic } from './diagnostics'
import { LIMITS } from './limits'
import type { Cell, Direction, World } from './types'

const VECTORS: Readonly<Record<Direction, Cell>> = {
  north: { x: 0, y: -1 },
  east: { x: 1, y: 0 },
  south: { x: 0, y: 1 },
  west: { x: -1, y: 0 },
}

const LEFT_OF: Readonly<Record<Direction, Direction>> = {
  north: 'west',
  west: 'south',
  south: 'east',
  east: 'north',
}

const RIGHT_OF: Readonly<Record<Direction, Direction>> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
}

/** `wrap(n, m) = ((n % m) + m) % m` – every result lies inside the grid. */
export function wrap(n: number, m: number): number {
  return ((n % m) + m) % m
}

export function turnLeft(direction: Direction): Direction {
  return LEFT_OF[direction]
}

export function turnRight(direction: Direction): Direction {
  return RIGHT_OF[direction]
}

/** Neighbouring cell in `direction`, wrapped on the torus. */
export function neighbor(world: Pick<World, 'width' | 'height'>, cell: Cell, direction: Direction): Cell {
  const v = VECTORS[direction]
  return { x: wrap(cell.x + v.x, world.width), y: wrap(cell.y + v.y, world.height) }
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y
}

export function containsCell(cells: readonly Cell[], cell: Cell): boolean {
  return cells.some((c) => sameCell(c, cell))
}

function inBounds(world: World, cell: Cell): boolean {
  return (
    Number.isInteger(cell.x) &&
    Number.isInteger(cell.y) &&
    cell.x >= 0 &&
    cell.y >= 0 &&
    cell.x < world.width &&
    cell.y < world.height
  )
}

function validSize(n: number): boolean {
  return Number.isInteger(n) && n >= LIMITS.worldMinSize && n <= LIMITS.worldMaxSize
}

const LAYERS = ['rocks', 'bonsais', 'blossoms'] as const

/** All world errors (diagnostics-and-run-status.md §4). Decorations are not checked for occupancy. */
export function validateWorld(world: World): Diagnostic[] {
  const target = { kind: 'world' } as const
  const diagnostics: Diagnostic[] = []
  if (!validSize(world.width) || !validSize(world.height)) {
    diagnostics.push(
      error('WORLD_SIZE_OUT_OF_RANGE', target, {
        width: world.width,
        height: world.height,
        min: LIMITS.worldMinSize,
        max: LIMITS.worldMaxSize,
      }),
    )
  }
  if ((world.decoration?.length ?? 0) > LIMITS.decorationMax) {
    diagnostics.push(
      error('LIMIT_EXCEEDED', target, {
        limit: 'decorationMax',
        actual: world.decoration?.length ?? 0,
        max: LIMITS.decorationMax,
      }),
    )
  }
  if (!inBounds(world, world.panda)) {
    diagnostics.push(
      error('OBJECT_OUT_OF_BOUNDS', target, { layer: 'panda', x: world.panda.x, y: world.panda.y }),
    )
  }
  for (const layer of LAYERS) {
    const seen: Cell[] = []
    for (const cell of world[layer]) {
      if (!inBounds(world, cell)) {
        diagnostics.push(error('OBJECT_OUT_OF_BOUNDS', target, { layer, x: cell.x, y: cell.y }))
      }
      if (containsCell(seen, cell)) {
        diagnostics.push(error('DUPLICATE_OBJECT', target, { layer, x: cell.x, y: cell.y }))
      }
      seen.push(cell)
    }
  }
  const overlap = (code: Diagnostic['code'], a: readonly Cell[], b: readonly Cell[]): void => {
    for (const cell of a) {
      if (containsCell(b, cell)) diagnostics.push(error(code, target, { x: cell.x, y: cell.y }))
    }
  }
  overlap('OVERLAP_PANDA_ROCK', [world.panda], world.rocks)
  overlap('OVERLAP_PANDA_BONSAI', [world.panda], world.bonsais)
  overlap('OVERLAP_ROCK_BONSAI', world.rocks, world.bonsais)
  overlap('OVERLAP_ROCK_BLOSSOM', world.rocks, world.blossoms)
  return diagnostics
}
