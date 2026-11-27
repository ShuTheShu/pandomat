// Outfits of the panda (PD-042). Pure presentation: no rule of the game depends on them. They live in
// core only because state (the preference) and render (the sprite files) both need the same list.
export const PANDA_OUTFITS = [
  'classic',
  'ninja',
  'karate',
  'girl',
  'ballerina',
  'farmer',
  'knight',
  'football',
  'longhair',
] as const
export type PandaOutfit = (typeof PANDA_OUTFITS)[number]
export const DEFAULT_OUTFIT: PandaOutfit = 'classic'

export function isPandaOutfit(value: unknown): value is PandaOutfit {
  return typeof value === 'string' && (PANDA_OUTFITS as readonly string[]).includes(value)
}
