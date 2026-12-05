// The look of the garden beyond the game objects (PD-067, PD-068): which shape a rock or bonsai has,
// whether it and the bamboo face the other way, the tone of each sand cell and the small decoration
// on the ground. Pure and deterministic: the same level in the same garden style always looks the
// same. Nothing here has a meaning in the game.
import type { Cell, World } from '../core/types'
import type { GardenStyle, ObjectVariety } from '../core/garden-style'
import type { SpritePlacement } from './layout'
import {
  BONSAI_SPRITES,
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

/** Grass around a bed (PD-072): only the beds of the symbols are soil, the rest is not the word. */
const GRASS_TONES = [0xa9c97c, 0xa4c576, 0xaecd83, 0x9fc071] as const

export function grassTone(cell: Cell): number {
  return pick(GRASS_TONES, gardenHash(3, cell.x, cell.y), GRASS_TONES[0])
}

/** Soil of the bed of one symbol (PD-072): a dark rim and a lighter inside with two furrows. */
export const BED_SOIL = { rim: 0x6f4b2e, inside: 0x8a6342, furrow: 0x5f3f25 } as const

/**
 * A patch of decoration: what grows or lies together in one part of the garden. The themes are
 * ordered from the calmest; lower decoration levels use only the first ones. `kinds` are weights.
 */
export const DECOR_THEMES = {
  /** A bed of gravel, small and close. */
  gravel: {
    radius: 0.9,
    kinds: [
      ['decor-pebbles', 5],
      ['decor-tuft', 1],
    ],
  },
  /** Moss cushions with seedlings. */
  moss: {
    radius: 1.1,
    kinds: [
      ['decor-moss', 4],
      ['decor-sprout', 2],
      ['decor-tuft', 1],
    ],
  },
  /** Grass and small white flowers. */
  meadow: {
    radius: 1.3,
    kinds: [
      ['decor-tuft', 3],
      ['decor-flowers', 3],
      ['decor-sprout', 1],
    ],
  },
  /** Under a cherry tree: petals drift wide, a few whole blossoms. */
  cherry: {
    radius: 1.6,
    kinds: [
      ['decor-petals', 3],
      ['decor-blossom', 2],
    ],
  },
  /** Fallen ginkgo leaves between a few pebbles. */
  ginkgo: {
    radius: 1.3,
    kinds: [
      ['decor-ginkgo', 4],
      ['decor-pebbles', 1],
    ],
  },
} as const satisfies Record<string, DecorTheme>

interface DecorTheme {
  /** Reach of the patch around its centre, in cells, at level 3. */
  readonly radius: number
  /** Kinds with weights. */
  readonly kinds: readonly (readonly [DecorSpriteId, number])[]
}

export type DecorThemeId = keyof typeof DECOR_THEMES
export const DECOR_THEME_IDS = Object.keys(DECOR_THEMES) as [DecorThemeId, ...DecorThemeId[]]
/** Single calm pieces between the patches. */
export const LOOSE_DECOR: readonly DecorSpriteId[] = ['decor-pebbles', 'decor-tuft']

/**
 * Pieces that lie flat on the ground and may point in any direction. The others grow upright
 * (grass, seedling, moss): they only lean a little and may face the other way (PD-069).
 */
export const LYING_DECOR: ReadonlySet<DecorSpriteId> = new Set([
  'decor-pebbles',
  'decor-petals',
  'decor-blossom',
  'decor-ginkgo',
  'decor-flowers',
])

/** How far an upright piece leans at most, in radians (about 9°). */
export const UPRIGHT_LEAN = 0.15

function turn(sprite: DecorSpriteId, k: number, side: number): { rotation: number; mirrored: boolean } {
  return LYING_DECOR.has(sprite)
    ? { rotation: k * 2 * Math.PI, mirrored: false }
    : { rotation: (2 * k - 1) * UPRIGHT_LEAN, mirrored: side < 0.5 }
}

export interface DecorStage {
  /** Distance between the patch places in cells: the board is a grid of places, each moved a bit. */
  readonly spacing: number
  /** Chance that a place gets a patch. */
  readonly chance: number
  /** Pieces per patch, from and to. */
  readonly pieces: readonly [number, number]
  /** Factor on the theme's radius. */
  readonly spread: number
  /** Share of cells with one loose calm piece outside the patches. */
  readonly loose: number
  /** How many themes, the calmest first (`DECOR_THEMES`). */
  readonly themes: number
  /** Size of a piece as a fraction of the cell. */
  readonly size: readonly [number, number]
}

/** The five decoration levels of the settings: more and larger patches of more themes. Level 1: none. */
export const DECOR_STAGES: Readonly<Record<2 | 3 | 4 | 5, DecorStage>> = {
  2: { spacing: 3.5, chance: 0.6, pieces: [3, 5], spread: 0.8, loose: 0.05, themes: 2, size: [0.18, 0.24] },
  3: { spacing: 3, chance: 0.85, pieces: [6, 9], spread: 0.9, loose: 0.1, themes: 4, size: [0.22, 0.3] },
  4: { spacing: 2.6, chance: 1, pieces: [11, 15], spread: 1, loose: 0.2, themes: 5, size: [0.26, 0.36] },
  5: { spacing: 2.2, chance: 1, pieces: [16, 22], spread: 1.1, loose: 0.35, themes: 5, size: [0.3, 0.42] },
}

export interface DecorPatch {
  readonly theme: DecorThemeId
  /** Centre and reach in cells. */
  readonly x: number
  readonly y: number
  readonly radius: number
}

/**
 * Where the patches of a garden lie: on a grid of places over the whole board, each moved by the
 * seed, so every part of the garden gets some. Neighbouring places never share a theme when there
 * are three or more, so one corner has cherry petals and another gravel.
 */
export function decorPatches(size: Size, look: GardenLook): DecorPatch[] {
  const level = look.style.decor
  if (level === 1) return []
  const stage = DECOR_STAGES[level]
  const themes = DECOR_THEME_IDS.slice(0, stage.themes)
  const { seed } = look
  const cols = Math.max(1, Math.round(size.width / stage.spacing))
  const rows = Math.max(1, Math.round(size.height / stage.spacing))
  const start = Math.floor(gardenHash(seed, 51) * themes.length)
  // A row step of 2 keeps vertical and diagonal neighbours apart when there are three or more themes.
  const rowStep = themes.length >= 3 ? 2 : 1
  const result: DecorPatch[] = []
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      // The first place always has a patch, so even a small garden shows the chosen level.
      if ((i > 0 || j > 0) && gardenHash(seed, 52, i, j) >= stage.chance) continue
      const theme = themes[(start + i + rowStep * j) % themes.length] ?? 'gravel'
      result.push({
        theme,
        x: ((i + 0.2 + 0.6 * gardenHash(seed, 53, i, j)) * size.width) / cols,
        y: ((j + 0.2 + 0.6 * gardenHash(seed, 54, i, j)) * size.height) / rows,
        radius: DECOR_THEMES[theme].radius * stage.spread,
      })
    }
  return result
}

function pickWeighted(kinds: readonly (readonly [DecorSpriteId, number])[], k: number): DecorSpriteId {
  const total = kinds.reduce((sum, [, w]) => sum + w, 0)
  let rest = k * total
  for (const [id, w] of kinds) {
    if (rest < w) return id
    rest -= w
  }
  return kinds[kinds.length - 1]?.[0] ?? 'decor-pebbles'
}

export interface DecorPlacement {
  readonly sprite: DecorSpriteId
  /** The theme of the patch the piece belongs to, or `loose`. */
  readonly theme: DecorThemeId | 'loose'
  /** Centre in board pixels; the board's cell (0,0) starts at (0,0). */
  readonly cx: number
  readonly cy: number
  readonly size: number
  /** Radians; any direction for lying pieces, a slight lean for upright ones (`LYING_DECOR`). */
  readonly rotation: number
  /** Upright pieces may face the other way. */
  readonly mirrored: boolean
}

/**
 * The decoration of a garden: patches of one theme each (`decorPatches`), denser in their middle,
 * and a few loose calm pieces between them. Pieces are turned and of different sizes, so that they
 * read as things lying on the ground and never as marks of cells. They do not depend on the
 * objects: they lie under them, and a moving panda or bonsai never makes them jump. Like the
 * world, a patch at the edge continues on the other side; every piece stays inside the board.
 */
export function groundDecor(size: Size, tile: number, look: GardenLook): DecorPlacement[] {
  const level = look.style.decor
  if (level === 1) return []
  const stage = DECOR_STAGES[level]
  const { seed } = look
  const w = size.width * tile
  const h = size.height * tile
  const pieceSize = (k: number) => (stage.size[0] + (stage.size[1] - stage.size[0]) * k) * tile
  /** Wraps a coordinate onto the board, then keeps the whole piece inside it. */
  const place = (v: number, length: number, s: number) =>
    Math.max(s / 2, Math.min(length - s / 2, ((v % length) + length) % length))
  const result: DecorPlacement[] = []
  for (let y = 0; y < size.height; y++)
    for (let x = 0; x < size.width; x++) {
      if (gardenHash(seed, 61, x, y) >= stage.loose) continue
      const k = (salt: number) => gardenHash(seed, salt, x, y)
      const s = pieceSize(k(62))
      const sprite = pick(LOOSE_DECOR, k(63), 'decor-pebbles')
      result.push({
        sprite,
        theme: 'loose',
        cx: place((x + 0.1 + 0.8 * k(64)) * tile, w, s),
        cy: place((y + 0.1 + 0.8 * k(65)) * tile, h, s),
        size: s,
        ...turn(sprite, k(66), k(67)),
      })
    }
  decorPatches(size, look).forEach((patch, n) => {
    const [from, to] = stage.pieces
    const pieces = from + Math.floor(gardenHash(seed, 71, n) * (to - from + 1))
    for (let i = 0; i < pieces; i++) {
      const k = (salt: number) => gardenHash(seed, salt, n, i)
      const s = pieceSize(k(72))
      const angle = k(73) * 2 * Math.PI
      // Denser in the middle than an even disc.
      const distance = patch.radius * k(74) ** 0.85
      const sprite = pickWeighted(DECOR_THEMES[patch.theme].kinds, k(75))
      result.push({
        sprite,
        theme: patch.theme,
        cx: place((patch.x + distance * Math.cos(angle)) * tile, w, s),
        cy: place((patch.y + distance * Math.sin(angle)) * tile, h, s),
        size: s,
        ...turn(sprite, k(76), k(77)),
      })
    }
  })
  return result
}
