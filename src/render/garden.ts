// The look of the garden beyond the game objects (PD-067): which shape a rock or bonsai has, the
// tone of each sand cell and the small decoration in some corners. Pure and deterministic, so the
// same world always looks the same; nothing here has a meaning in the game.
import type { Cell, World } from '../core/types'
import {
  BONSAI_SPRITES,
  DECOR_SPRITES,
  ROCK_SPRITES,
  SPRITE_METRICS,
  type BonsaiSpriteId,
  type DecorSpriteId,
  type RockSpriteId,
} from './sprites'

type Size = Pick<World, 'width' | 'height'>

/** A number in [0, 1) from integers (MurmurHash3, x86 32-bit): the same input, the same value. */
export function gardenHash(...values: readonly number[]): number {
  const rotl = (x: number, r: number) => (x << r) | (x >>> (32 - r))
  let h = 0x9747b28c
  for (const v of values) {
    let k = Math.imul(v | 0, 0xcc9e2d51)
    k = Math.imul(rotl(k, 15), 0x1b873593)
    h = (Math.imul(rotl(h ^ k, 13), 5) + 0xe6546b64) | 0
  }
  h ^= values.length * 4
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 2 ** 32
}

function pick<T>(list: readonly [T, ...T[]], k: number): T {
  return list[Math.floor(k * list.length)] ?? list[0]
}

/** Rocks never move, so the cell chooses the shape. */
export function rockSprite(cell: Cell, size: Size): RockSpriteId {
  return pick(ROCK_SPRITES, gardenHash(1, cell.x, cell.y, size.width, size.height))
}

/**
 * A bonsai keeps its shape while it is pushed: the shape follows its place in `world.bonsais`,
 * which a push keeps (`core/actions.ts`). The shapes take turns from a start that depends on the
 * world size, so the bonsais of one garden differ and a single bonsai is not always the same.
 */
export function bonsaiSprite(index: number, size: Size): BonsaiSpriteId {
  const start = Math.floor(gardenHash(2, size.width, size.height) * BONSAI_SPRITES.length)
  return BONSAI_SPRITES[(start + index) % BONSAI_SPRITES.length] ?? BONSAI_SPRITES[0]
}

/** Four close sand tones: each cell has one, the board looks like sand instead of a checkerboard. */
export const SAND_TONES = [0xf3e2bf, 0xf1deb8, 0xf4e5c6, 0xefdbb3] as const

export function sandTone(cell: Cell): number {
  return pick(SAND_TONES, gardenHash(3, cell.x, cell.y))
}

export interface DecorPlacement {
  readonly sprite: DecorSpriteId
  readonly cell: Cell
  /** Centre in board pixels; the board's cell (0,0) starts at (0,0). */
  readonly cx: number
  readonly cy: number
  readonly size: number
}

/** Share of cells with a piece of decoration. */
export const DECOR_SHARE = 0.4
/** Centres of the four corner spots, as fractions of the cell. */
const CORNERS: readonly [Cell, ...Cell[]] = [
  { x: 0.22, y: 0.2 },
  { x: 0.78, y: 0.2 },
  { x: 0.22, y: 0.82 },
  { x: 0.78, y: 0.82 },
]

/**
 * At most one small piece per cell, in one of its corners, chosen from the cell and the world size.
 * It does not depend on the objects: it lies on the ground and is simply covered where something
 * stands on it, and a moving panda or bonsai never makes it jump.
 */
export function groundDecor(size: Size, tile: number): DecorPlacement[] {
  const result: DecorPlacement[] = []
  for (let y = 0; y < size.height; y++)
    for (let x = 0; x < size.width; x++) {
      if (gardenHash(4, x, y, size.width, size.height) >= DECOR_SHARE) continue
      const corner = pick(CORNERS, gardenHash(5, x, y, size.width, size.height))
      const sprite = pick(DECOR_SPRITES, gardenHash(6, x, y, size.width, size.height))
      result.push({
        sprite,
        cell: { x, y },
        cx: (x + corner.x) * tile,
        cy: (y + corner.y) * tile,
        size: SPRITE_METRICS[sprite].widthOfCell * tile,
      })
    }
  return result
}
