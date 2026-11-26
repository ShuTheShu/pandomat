// Pure world editing commands (requirements §C, game-semantics §8, ADR-022). Every command keeps
// the occupancy rules: Panda/Rock, Panda/Bonsai, Rock/Blossom and Rock/Bonsai never share a cell;
// Panda/Blossom and Bonsai/Blossom may. A rejected edit returns a diagnostic and no new world.
import { error, type Diagnostic, type DiagnosticCode } from './diagnostics'
import { LIMITS } from './limits'
import type { Blossom, BlossomKind, Cell, Direction, World } from './types'
import { containsCell, sameCell, turnLeft, turnRight } from './world'

export type WorldObjectKind = 'rock' | 'bonsai' | 'blossom'

export type EditResult =
  { readonly ok: true; readonly world: World } | { readonly ok: false; readonly diagnostic: Diagnostic }

const LAYER: Readonly<Record<WorldObjectKind, 'rocks' | 'bonsais' | 'blossoms'>> = {
  rock: 'rocks',
  bonsai: 'bonsais',
  blossom: 'blossoms',
}

const target = { kind: 'world' } as const
const reject = (code: DiagnosticCode, cell: Cell): EditResult => ({
  ok: false,
  diagnostic: error(code, target, { x: cell.x, y: cell.y }),
})

function inside(world: World, cell: Cell): boolean {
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

/** New empty world; the panda starts in the centre facing south (face visible). */
export function createWorld(width: number, height: number): World {
  if (!validSize(width) || !validSize(height)) {
    throw new Error(
      `createWorld: size ${width}×${height} outside ${LIMITS.worldMinSize}..${LIMITS.worldMaxSize}`,
    )
  }
  return {
    width,
    height,
    topology: 'torus',
    panda: { x: Math.floor((width - 1) / 2), y: Math.floor((height - 1) / 2), direction: 'south' },
    rocks: [],
    bonsais: [],
    blossoms: [],
  }
}

/** Places an object; placing onto the same kind is a no-op (useful for drag painting). */
export function placeObject(
  world: World,
  kind: WorldObjectKind,
  cell: Cell,
  blossomKind: BlossomKind = 'pink',
): EditResult {
  if (!inside(world, cell)) return reject('OBJECT_OUT_OF_BOUNDS', cell)
  const has = (layer: 'rocks' | 'bonsais' | 'blossoms') => containsCell(world[layer], cell)
  const onPanda = sameCell(world.panda, cell)
  if (kind === 'blossom' && has('blossoms')) {
    // Another kind of blossom on the cell changes its kind (PD-012); the same kind is a no-op.
    const changed = world.blossoms.map((b) => (sameCell(b, cell) ? blossomAt(cell, blossomKind) : b))
    const same = world.blossoms.some((b) => sameCell(b, cell) && (b.kind ?? 'pink') === blossomKind)
    return { ok: true, world: same ? world : { ...world, blossoms: changed } }
  }
  if (has(LAYER[kind])) return { ok: true, world }
  switch (kind) {
    case 'rock':
      if (onPanda) return reject('OVERLAP_PANDA_ROCK', cell)
      if (has('bonsais')) return reject('OVERLAP_ROCK_BONSAI', cell)
      if (has('blossoms')) return reject('OVERLAP_ROCK_BLOSSOM', cell)
      break
    case 'bonsai':
      if (onPanda) return reject('OVERLAP_PANDA_BONSAI', cell)
      if (has('rocks')) return reject('OVERLAP_ROCK_BONSAI', cell)
      break
    case 'blossom':
      if (has('rocks')) return reject('OVERLAP_ROCK_BLOSSOM', cell)
      break
  }
  if (kind === 'blossom')
    return { ok: true, world: { ...world, blossoms: [...world.blossoms, blossomAt(cell, blossomKind)] } }
  const layer = LAYER[kind]
  return { ok: true, world: { ...world, [layer]: [...world[layer], { x: cell.x, y: cell.y }] } }
}

/** A blossom without `kind` for the standard kind, so worlds keep their form (ADR-020). */
function blossomAt(cell: Cell, kind: BlossomKind): Blossom {
  return kind === 'pink' ? { x: cell.x, y: cell.y } : { x: cell.x, y: cell.y, kind }
}

/** Removes rock, bonsai and blossom on a cell (the panda always stays). Empty cells are a no-op. */
export function clearCell(world: World, cell: Cell): EditResult {
  if (!inside(world, cell)) return reject('OBJECT_OUT_OF_BOUNDS', cell)
  const keep = (cells: readonly Cell[]) => cells.filter((c) => !sameCell(c, cell))
  if (
    !containsCell(world.rocks, cell) &&
    !containsCell(world.bonsais, cell) &&
    !containsCell(world.blossoms, cell)
  ) {
    return { ok: true, world }
  }
  return {
    ok: true,
    world: {
      ...world,
      rocks: keep(world.rocks),
      bonsais: keep(world.bonsais),
      blossoms: keep(world.blossoms),
    },
  }
}

/** Moves the panda; a blossom on the target cell stays (it will lie under the panda). */
export function movePanda(world: World, cell: Cell): EditResult {
  if (!inside(world, cell)) return reject('OBJECT_OUT_OF_BOUNDS', cell)
  if (containsCell(world.rocks, cell)) return reject('OVERLAP_PANDA_ROCK', cell)
  if (containsCell(world.bonsais, cell)) return reject('OVERLAP_PANDA_BONSAI', cell)
  if (sameCell(world.panda, cell)) return { ok: true, world }
  return { ok: true, world: { ...world, panda: { ...world.panda, x: cell.x, y: cell.y } } }
}

export function setPandaDirection(world: World, direction: Direction): World {
  return world.panda.direction === direction ? world : { ...world, panda: { ...world.panda, direction } }
}

export function rotatePanda(world: World, turn: 'left' | 'right'): World {
  const direction = turn === 'left' ? turnLeft(world.panda.direction) : turnRight(world.panda.direction)
  return setPandaDirection(world, direction)
}

export interface RemovedObject {
  readonly kind: WorldObjectKind
  readonly cell: Cell
}

export interface ResizePreview {
  readonly width: number
  readonly height: number
  /** Objects that will be deleted (outside the new size, or under the moved panda). */
  readonly removed: readonly RemovedObject[]
  /** New panda cell if the panda lies outside the new size (clamped to the nearest edge cell). */
  readonly pandaMovedTo?: Cell
}

export type ResizeResult =
  | { readonly ok: true; readonly world: World; readonly preview: ResizePreview }
  | { readonly ok: false; readonly diagnostic: Diagnostic }

/**
 * Resizes the world (game-semantics §8): objects outside the new size are removed; a panda outside
 * is clamped to the nearest cell inside, and a rock or bonsai there is removed. The preview lists
 * every effect so the editor can ask for confirmation first.
 */
export function resizeWorld(world: World, width: number, height: number): ResizeResult {
  if (!validSize(width) || !validSize(height)) {
    return {
      ok: false,
      diagnostic: error('WORLD_SIZE_OUT_OF_RANGE', target, {
        width,
        height,
        min: LIMITS.worldMinSize,
        max: LIMITS.worldMaxSize,
      }),
    }
  }
  const fits = (c: Cell) => c.x < width && c.y < height
  const panda = {
    ...world.panda,
    x: Math.min(world.panda.x, width - 1),
    y: Math.min(world.panda.y, height - 1),
  }
  const pandaMoved = !sameCell(panda, world.panda)
  const removed: RemovedObject[] = []
  const filterLayer = (kind: WorldObjectKind): Cell[] =>
    world[LAYER[kind]].filter((c) => {
      const blockedByPanda = kind !== 'blossom' && pandaMoved && sameCell(c, panda)
      const keep = fits(c) && !blockedByPanda
      if (!keep) removed.push({ kind, cell: c })
      return keep
    })
  const resized: World = {
    ...world,
    width,
    height,
    panda,
    rocks: filterLayer('rock'),
    bonsais: filterLayer('bonsai'),
    blossoms: filterLayer('blossom'),
  }
  const preview: ResizePreview = pandaMoved
    ? { width, height, removed, pandaMovedTo: { x: panda.x, y: panda.y } }
    : { width, height, removed }
  return { ok: true, world: resized, preview }
}
