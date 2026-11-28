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

export type SpriteId = PandaSpriteId | 'blossom' | 'blossom-white' | 'rock' | 'bonsai'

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
}

const PANDA: SpriteMetrics = { widthOfCell: 0.74, aspect: 96 / 88, guideline: [0.65, 0.78] }

export const SPRITE_METRICS: Readonly<Record<SpriteId, SpriteMetrics>> = {
  // All directions and poses share one box: identical size on rotation and animation (visual guidelines).
  ...(Object.fromEntries(PANDA_IDS.map((id) => [id, PANDA])) as Record<PandaSpriteId, SpriteMetrics>),
  // Bamboo since PD-041, larger than the old blossom (owner: „größer und auffälliger“), still clearly
  // smaller than the panda.
  blossom: { widthOfCell: 0.48, aspect: 1, guideline: [0.44, 0.5] },
  // Same box as the pink blossom: one blossom size everywhere (AGENTS.md, PD-012).
  'blossom-white': { widthOfCell: 0.48, aspect: 1, guideline: [0.44, 0.5] },
  rock: { widthOfCell: 0.66, aspect: 78 / 84, guideline: [0.6, 0.72] },
  bonsai: { widthOfCell: 0.8, aspect: 94 / 80, guideline: [0.72, 0.88] },
}

/** Sprite file name (without extension) in src/assets/sprites. */
export const SPRITE_FILES: Readonly<Record<SpriteId, string>> = {
  ...(Object.fromEntries(PANDA_IDS.map((id) => [id, id])) as Record<PandaSpriteId, string>),
  blossom: 'blossom',
  'blossom-white': 'blossom-white',
  rock: 'rock',
  bonsai: 'bonsai',
}
