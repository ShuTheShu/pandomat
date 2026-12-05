// Sprite catalogue and normative size metrics (visual-guidelines.md "Größen und Anker pro logischer Zelle").
// Widths are the visible sprite width as a fraction of the cell edge T; each SVG has a tight viewBox,
// so the box width equals the visible width. Heights follow the viewBox aspect ratio.
import type { PandaOutfit } from '../core/outfits'

export const PANDA_VIEWS = ['north', 'east', 'south'] as const
export type PandaView = (typeof PANDA_VIEWS)[number]
/** Poses of the panda sprites (tools/generate-panda-sprites.mjs); `idle` is the plain view. */
export const PANDA_POSES = ['idle', 'stepA', 'stepB', 'bend', 'happy', 'sad'] as const
export type PandaPose = (typeof PANDA_POSES)[number]
export type PandaSpriteId = `panda-${PandaView}` | `panda-${PandaView}-${Exclude<PandaPose, 'idle'>}`

/**
 * Shapes of the rock and the bonsai (PD-067, PD-068): which one a rock or bonsai gets depends on the
 * garden style (`garden.ts`); the first is the original shape and the id the UI shows as the tool icon.
 */
export const ROCK_SPRITES = [
  'rock',
  'rock-flat',
  'rock-pair',
  'rock-tall',
  'rock-cairn',
  'rock-fern',
] as const
export const BONSAI_SPRITES = [
  'bonsai',
  'bonsai-pine',
  'bonsai-maple',
  'bonsai-cherry',
  'bonsai-azalea',
  'bonsai-ginkgo',
] as const
/**
 * Small decoration on the ground (PD-067, PD-068): scenery only, never a game object. Ordered from
 * the calmest to the most colourful; fewer decoration levels use fewer kinds.
 */
export const DECOR_SPRITES = [
  'decor-pebbles',
  'decor-tuft',
  'decor-moss',
  'decor-sprout',
  'decor-petals',
  'decor-flowers',
  'decor-ginkgo',
  'decor-blossom',
] as const
export type RockSpriteId = (typeof ROCK_SPRITES)[number]
export type BonsaiSpriteId = (typeof BONSAI_SPRITES)[number]
export type DecorSpriteId = (typeof DECOR_SPRITES)[number]

export type SpriteId =
  | PandaSpriteId
  | 'blossom'
  | 'blossom-white'
  | RockSpriteId
  | BonsaiSpriteId
  | DecorSpriteId
  /** The end of the word in a bed (PD-072): scenery, never a game object. */
  | 'end-flag'

export function pandaSpriteId(view: PandaView, pose: PandaPose): PandaSpriteId {
  return pose === 'idle' ? `panda-${view}` : `panda-${view}-${pose}`
}

export const PANDA_IDS: readonly PandaSpriteId[] = PANDA_VIEWS.flatMap((view) =>
  PANDA_POSES.map((pose) => pandaSpriteId(view, pose)),
)

// Outfits of the panda (PD-042, `core/outfits.ts`): every outfit has the same views, poses and
// metrics, and the sprite ids above stay the logical ids.
export function isPandaSpriteId(id: SpriteId): id is PandaSpriteId {
  return id.startsWith('panda-')
}

/** File name (without extension) of a sprite in an outfit: `panda-ninja-south-happy` etc. */
export function spriteFileFor(id: SpriteId, outfit: PandaOutfit): string {
  const file = SPRITE_FILES[id]
  return outfit === 'classic' || !isPandaSpriteId(id) ? file : file.replace(/^panda-/, `panda-${outfit}-`)
}

export interface SpriteMetrics {
  /** Visible width relative to the cell edge T. */
  readonly widthOfCell: number
  /** viewBox height / viewBox width of the SVG. */
  readonly aspect: number
  /** Allowed range from the visual guidelines. */
  readonly guideline: readonly [number, number]
  /**
   * Rocks and bonsais: where the sprite touches the ground (the centre of its shadow), as a
   * fraction of its height from the top. All shapes of one kind stand on one line (`GROUND_LINE`).
   */
  readonly footY?: number
}

const PANDA: SpriteMetrics = { widthOfCell: 0.74, aspect: 96 / 88, guideline: [0.65, 0.78] }
const ROCK_RANGE = [0.6, 0.72] as const
const BONSAI_RANGE = [0.72, 0.88] as const
/**
 * Small decoration: the size at the middle decoration level; `garden.ts` scales a piece between
 * 0.16 and 0.3 of the cell, so it never competes with a game object.
 */
const DECOR: SpriteMetrics = { widthOfCell: 0.24, aspect: 1, guideline: [0.16, 0.3] }

export const SPRITE_METRICS: Readonly<Record<SpriteId, SpriteMetrics>> = {
  // All directions and poses share one box: identical size on rotation and animation (visual guidelines).
  ...(Object.fromEntries(PANDA_IDS.map((id) => [id, PANDA])) as Record<PandaSpriteId, SpriteMetrics>),
  // Bamboo since PD-041, larger than the old blossom (owner: „größer und auffälliger“), still clearly
  // smaller than the panda.
  blossom: { widthOfCell: 0.48, aspect: 1, guideline: [0.44, 0.5] },
  // Same box as the pink blossom: one blossom size everywhere (AGENTS.md, PD-012).
  'blossom-white': { widthOfCell: 0.48, aspect: 1, guideline: [0.44, 0.5] },
  // The four rocks and three bonsais: widths from the visual guidelines, aspect from the viewBox,
  // footY from the shadow centre in the SVG (PD-067).
  rock: { widthOfCell: 0.66, aspect: 78 / 84, guideline: ROCK_RANGE, footY: 72 / 78 },
  'rock-flat': { widthOfCell: 0.72, aspect: 50 / 90, guideline: ROCK_RANGE, footY: 45 / 50 },
  'rock-pair': { widthOfCell: 0.7, aspect: 64 / 86, guideline: ROCK_RANGE, footY: 60 / 64 },
  'rock-tall': { widthOfCell: 0.6, aspect: 88 / 72, guideline: ROCK_RANGE, footY: 84 / 88 },
  'rock-cairn': { widthOfCell: 0.62, aspect: 62 / 76, guideline: ROCK_RANGE, footY: 56 / 62 },
  'rock-fern': { widthOfCell: 0.7, aspect: 66 / 84, guideline: ROCK_RANGE, footY: 60 / 66 },
  bonsai: { widthOfCell: 0.8, aspect: 94 / 80, guideline: BONSAI_RANGE, footY: 90 / 94 },
  'bonsai-pine': { widthOfCell: 0.84, aspect: 92 / 92, guideline: BONSAI_RANGE, footY: 88 / 92 },
  'bonsai-maple': { widthOfCell: 0.8, aspect: 96 / 84, guideline: BONSAI_RANGE, footY: 92 / 96 },
  'bonsai-cherry': { widthOfCell: 0.8, aspect: 96 / 84, guideline: BONSAI_RANGE, footY: 92 / 96 },
  'bonsai-azalea': { widthOfCell: 0.82, aspect: 90 / 88, guideline: BONSAI_RANGE, footY: 86 / 90 },
  'bonsai-ginkgo': { widthOfCell: 0.76, aspect: 96 / 80, guideline: BONSAI_RANGE, footY: 92 / 96 },
  ...(Object.fromEntries(DECOR_SPRITES.map((id) => [id, DECOR])) as Record<DecorSpriteId, SpriteMetrics>),
  // Tall and thin at the right edge of the end-of-word cell, so the panda standing there hides little.
  'end-flag': { widthOfCell: 0.4, aspect: 85 / 51, guideline: [0.34, 0.46] },
}

/**
 * The line every rock and every bonsai stands on, as a fraction of the cell from its top: where the
 * original shape touches the ground when it is centred, so that shape keeps its place.
 */
export const GROUND_LINE = { rocks: groundOf('rock'), bonsais: groundOf('bonsai') } as const

function groundOf(id: 'rock' | 'bonsai'): number {
  const m = SPRITE_METRICS[id]
  return 0.5 + ((m.footY ?? 0.5) - 0.5) * m.widthOfCell * m.aspect
}

/** Vertical anchor (fraction of the cell) that puts a rock or bonsai on its ground line. */
export function groundedAnchorY(id: RockSpriteId | BonsaiSpriteId): number {
  const m = SPRITE_METRICS[id]
  const line = (ROCK_SPRITES as readonly string[]).includes(id) ? GROUND_LINE.rocks : GROUND_LINE.bonsais
  // Rounded so the original shapes stay exactly in the cell centre.
  return Math.round((line - ((m.footY ?? 0.5) - 0.5) * m.widthOfCell * m.aspect) * 1e9) / 1e9
}

/** Sprite file name (without extension) in src/assets/sprites. */
export const SPRITE_FILES: Readonly<Record<SpriteId, string>> = {
  ...(Object.fromEntries(PANDA_IDS.map((id) => [id, id])) as Record<PandaSpriteId, string>),
  blossom: 'blossom',
  'blossom-white': 'blossom-white',
  'end-flag': 'end-flag',
  ...(Object.fromEntries(
    [...ROCK_SPRITES, ...BONSAI_SPRITES, ...DECOR_SPRITES].map((id) => [id, id]),
  ) as Record<RockSpriteId | BonsaiSpriteId | DecorSpriteId, string>),
}

/** Seamless grain tile of the sand (PD-067), 47 × 47 units, laid over the cells at `TILE / 100`. */
export const SAND_GRAIN_FILE = 'ground-sand-grain'
export const SAND_GRAIN_SIZE = 47
