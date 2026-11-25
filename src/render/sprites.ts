// Sprite catalogue and normative size metrics (visual-guidelines.md "Größen und Anker pro logischer Zelle").
// Widths are the visible sprite width as a fraction of the cell edge T; each SVG has a tight viewBox,
// so the box width equals the visible width. Heights follow the viewBox aspect ratio.

export type SpriteId = 'panda-north' | 'panda-east' | 'panda-south' | 'blossom' | 'rock' | 'bonsai'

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
  // All four directions share one box: identical size on rotation (visual guidelines).
  'panda-north': PANDA,
  'panda-east': PANDA,
  'panda-south': PANDA,
  blossom: { widthOfCell: 0.38, aspect: 1, guideline: [0.34, 0.42] },
  rock: { widthOfCell: 0.66, aspect: 78 / 84, guideline: [0.6, 0.72] },
  bonsai: { widthOfCell: 0.8, aspect: 94 / 80, guideline: [0.72, 0.88] },
}

/** Sprite file name (without extension) in src/assets/sprites. */
export const SPRITE_FILES: Readonly<Record<SpriteId, string>> = {
  'panda-north': 'panda-north',
  'panda-east': 'panda-east',
  'panda-south': 'panda-south',
  blossom: 'blossom',
  rock: 'rock',
  bonsai: 'bonsai',
}
