// The look of the garden beyond the game objects (PD-067, PD-068): which shape a rock or bonsai has,
// whether it and the bamboo face the other way, the tone of each sand cell and the small decoration
// on the ground. Pure and deterministic: the same level in the same garden style always looks the
// same. Nothing here has a meaning in the game.
import type { Cell, World } from '../core/types'
import type { GardenStyle, ObjectVariety } from '../core/garden-style'
import type { SpritePlacement } from './layout'
import {
  BONSAI_SPRITES,
  DECOR_SPRITES,
  groundedAnchorY,
  ROCK_SPRITES,
  SPRITE_METRICS,
  type BonsaiSpriteId,
  type DecorSpriteId,
  type RockSpriteId,
} from './sprites'

type Size = Pick<World, 'width' | 'height'>

/** The garden style and the seed of what is shown: a level, or else the world size. */
export interface GardenLook {
  readonly style: GardenStyle
  readonly seed: number
}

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

/** A seed from a text such as a level id (FNV-1a). */
export function gardenSeed(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return h >>> 0
}

/** The seed of a scene without a level: the world size. */
export const sizeSeed = (size: Size): number => gardenSeed(`${size.width}x${size.height}`)

function pick<T>(list: readonly T[], k: number, fallback: T): T {
  return list[Math.floor(k * list.length)] ?? fallback
}

/**
 * The shapes a level may use: 1 the original, 2 one shape, 3 three shapes, 4 all of them. The
 * seed chooses which, so the shapes change from level to level.
 */
export function allowedShapes<T>(
  all: readonly [T, ...T[]],
  variety: ObjectVariety,
  seed: number,
  salt: number,
): T[] {
  if (variety === 1) return [all[0]]
  if (variety === 4) return [...all]
  const order = all
    .map((shape, i) => ({ shape, k: gardenHash(seed, salt, i) }))
    .sort((a, b) => a.k - b.k)
    .map((e) => e.shape)
  return order.slice(0, variety === 2 ? 1 : 3)
}

interface Shape<T> {
  readonly sprite: T
  readonly mirrored: boolean
}

/** Rocks never move, so the cell chooses among the level's shapes; from variety 3 on also the side. */
export function rockShape(cell: Cell, look: GardenLook): Shape<RockSpriteId> {
  const { seed, style } = look
  const shapes = allowedShapes(ROCK_SPRITES, style.rocks, seed, 1)
  return {
    sprite: pick(shapes, gardenHash(seed, 11, cell.x, cell.y), ROCK_SPRITES[0]),
    mirrored: style.rocks >= 3 && gardenHash(seed, 12, cell.x, cell.y) < 0.5,
  }
}

/**
 * A bonsai keeps its shape while it is pushed: its place in `world.bonsais` chooses it. The bonsais
 * of a level take turns through the level's shapes, so they differ as much as the style allows.
 */
export function bonsaiShape(index: number, look: GardenLook): Shape<BonsaiSpriteId> {
  const { seed, style } = look
  const shapes = allowedShapes(BONSAI_SPRITES, style.bonsais, seed, 2)
  const start = Math.floor(gardenHash(seed, 21) * shapes.length)
  return {
    sprite: shapes[(start + index) % shapes.length] ?? BONSAI_SPRITES[0],
    mirrored: style.bonsais >= 3 && gardenHash(seed, 22, index) < 0.5,
  }
}

/** Bamboo keeps its single shape and size; it may only face the other way (PD-068). */
export function bambooMirrored(cell: Cell, look: GardenLook): boolean {
  return look.style.mirrorBamboo && gardenHash(look.seed, 31, cell.x, cell.y) < 0.5
}

/**
 * Gives a placement of the layout its look: rocks and bonsais their shape, standing on the ground
 * line of their kind (`groundedAnchorY`), and the bamboo its side. Everything else is unchanged.
 */
export function dressPlacement(p: SpritePlacement, look: GardenLook, tile: number): SpritePlacement {
  if (p.layer === 'rocks' || p.layer === 'bonsais') {
    const { sprite, mirrored } =
      p.layer === 'rocks' ? rockShape(p.cell, look) : bonsaiShape(p.index ?? 0, look)
    const m = SPRITE_METRICS[sprite]
    const width = m.widthOfCell * tile
    // The layout centres the original shape; the shape moves onto the ground line from there.
    return {
      ...p,
      sprite,
      mirrored,
      width,
      height: width * m.aspect,
      cy: p.cy + (groundedAnchorY(sprite) - 0.5) * tile,
    }
  }
  if (p.sprite === 'blossom' || p.sprite === 'blossom-white')
    return { ...p, mirrored: bambooMirrored(p.cell, look) }
  return p
}

/** Four close sand tones: each cell has one, the board looks like sand instead of a checkerboard. */
export const SAND_TONES = [0xf3e2bf, 0xf1deb8, 0xf4e5c6, 0xefdbb3] as const

export function sandTone(cell: Cell): number {
  return pick(SAND_TONES, gardenHash(3, cell.x, cell.y), SAND_TONES[0])
}

export interface DecorStage {
  /** Share of cells with decoration. */
  readonly share: number
  /** Pieces in such a cell: 1 to this many. */
  readonly pieces: number
  /** How many kinds, the calmest first (`DECOR_SPRITES`). */
  readonly kinds: number
  /** Size of a piece as a fraction of the cell. */
  readonly size: readonly [number, number]
}

/** The five decoration levels of the settings: more pieces, larger and of more kinds. Level 1: none. */
export const DECOR_STAGES: Readonly<Record<2 | 3 | 4 | 5, DecorStage>> = {
  2: { share: 0.2, pieces: 1, kinds: 3, size: [0.16, 0.2] },
  3: { share: 0.35, pieces: 1, kinds: 5, size: [0.18, 0.24] },
  4: { share: 0.5, pieces: 2, kinds: 7, size: [0.2, 0.27] },
  5: { share: 0.7, pieces: 3, kinds: 9, size: [0.22, 0.3] },
}

export interface DecorPlacement {
  readonly sprite: DecorSpriteId
  /** The cell whose turn placed it; the piece itself may reach into a neighbour. */
  readonly cell: Cell
  /** Centre in board pixels; the board's cell (0,0) starts at (0,0). */
  readonly cx: number
  readonly cy: number
  readonly size: number
  /** Radians. */
  readonly rotation: number
}

/**
 * Scattered pieces at free positions, turned and of different sizes, so that they read as things
 * lying on the ground and never as marks of cells. They do not depend on the objects: they lie
 * under them, and a moving panda or bonsai never makes them jump. They stay inside the board.
 */
export function groundDecor(size: Size, tile: number, look: GardenLook): DecorPlacement[] {
  const level = look.style.decor
  if (level === 1) return []
  const stage = DECOR_STAGES[level]
  const kinds = DECOR_SPRITES.slice(0, stage.kinds)
  const { seed } = look
  const result: DecorPlacement[] = []
  for (let y = 0; y < size.height; y++)
    for (let x = 0; x < size.width; x++) {
      if (gardenHash(seed, 41, x, y) >= stage.share) continue
      const pieces = 1 + Math.floor(gardenHash(seed, 42, x, y) * stage.pieces)
      for (let i = 0; i < pieces; i++) {
        const h = (salt: number) => gardenHash(seed, salt, x, y, i)
        const s = (stage.size[0] + (stage.size[1] - stage.size[0]) * h(45)) * tile
        const clamp = (v: number, cells: number) => Math.max(s / 2, Math.min(cells * tile - s / 2, v))
        result.push({
          sprite: pick(kinds, h(47), DECOR_SPRITES[0]),
          cell: { x, y },
          cx: clamp((x - 0.1 + 1.2 * h(43)) * tile, size.width),
          cy: clamp((y - 0.1 + 1.2 * h(44)) * tile, size.height),
          size: s,
          rotation: h(46) * 2 * Math.PI,
        })
      }
    }
  return result
}
