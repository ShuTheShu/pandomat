// Sprite catalogue and normative size metrics (visual-guidelines.md "Größen und Anker pro logischer Zelle").
// Widths are the visible sprite width as a fraction of the cell edge T; each SVG has a tight viewBox,
// so the box width equals the visible width. Heights follow the viewBox aspect ratio.

export const PANDA_VIEWS = ['north', 'east', 'south'] as const
export type PandaView = (typeof PANDA_VIEWS)[number]
/** Poses of the panda sprites (tools/generate-panda-sprites.mjs); `idle` is the plain view. */
export const PANDA_POSES = ['idle', 'stepA', 'stepB', 'bend', 'happy'] as const
export type PandaPose = (typeof PANDA_POSES)[number]
export type PandaSpriteId = `panda-${PandaView}` | `panda-${PandaView}-${Exclude<PandaPose, 'idle'>}`

export type SpriteId = PandaSpriteId | 'blossom' | 'blossom-white' | 'rock' | 'bonsai'

export function pandaSpriteId(view: PandaView, pose: PandaPose): PandaSpriteId {
  return pose === 'idle' ? `panda-${view}` : `panda-${view}-${pose}`
}

const PANDA_IDS: readonly PandaSpriteId[] = PANDA_VIEWS.flatMap((view) =>
  PANDA_POSES.map((pose) => pandaSpriteId(view, pose)),
)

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
  blossom: { widthOfCell: 0.38, aspect: 1, guideline: [0.34, 0.42] },
  // Same box as the pink blossom: one blossom size everywhere (AGENTS.md, PD-012).
  'blossom-white': { widthOfCell: 0.38, aspect: 1, guideline: [0.34, 0.42] },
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
