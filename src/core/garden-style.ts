// How varied the garden looks (PD-068). Pure presentation: no rule of the game depends on it. It
// lives in core only because state (the device preference) and render (the shapes) need the same
// type, like the outfits.

/** Rocks and bonsais: 1 only the original shape, 2 one shape per level, 3 up to three, 4 all. */
export const OBJECT_VARIETIES = [1, 2, 3, 4] as const
export type ObjectVariety = (typeof OBJECT_VARIETIES)[number]

/** Small decoration on the ground: 1 none … 5 the most pieces, the largest and the most kinds. */
export const DECOR_LEVELS = [1, 2, 3, 4, 5] as const
export type DecorLevel = (typeof DECOR_LEVELS)[number]

export interface GardenStyle {
  readonly rocks: ObjectVariety
  readonly bonsais: ObjectVariety
  readonly decor: DecorLevel
  /** Bamboo clumps may face either way, chosen per cell. */
  readonly mirrorBamboo: boolean
}

export const DEFAULT_GARDEN_STYLE: GardenStyle = { rocks: 3, bonsais: 1, decor: 3, mirrorBamboo: true }

const oneOf = <T extends number>(list: readonly T[], value: unknown, fallback: T): T =>
  list.find((v) => v === value) ?? fallback

/** Reads a stored style; unknown or missing parts fall back to the defaults. */
export function parseGardenStyle(text: string | undefined): GardenStyle {
  let raw: unknown
  try {
    raw = text === undefined ? undefined : JSON.parse(text)
  } catch {
    raw = undefined
  }
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const d = DEFAULT_GARDEN_STYLE
  return {
    rocks: oneOf(OBJECT_VARIETIES, r.rocks, d.rocks),
    bonsais: oneOf(OBJECT_VARIETIES, r.bonsais, d.bonsais),
    decor: oneOf(DECOR_LEVELS, r.decor, d.decor),
    mirrorBamboo: typeof r.mirrorBamboo === 'boolean' ? r.mirrorBamboo : d.mirrorBamboo,
  }
}
