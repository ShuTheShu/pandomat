// „Dein Panda“ (PD-042): the panda's outfit is a choice of the learner, stored as a preference of the
// active profile. It changes only pictures – never programs, progress or files – and every outfit is
// available from the start (no unlocking: requirements rule out artificial rewards).
import { createStore } from 'zustand/vanilla'
import { readText, writeText } from '../platform/preferences'
import { DEFAULT_OUTFIT, isPandaOutfit, type PandaOutfit } from '../core/outfits'

export const OUTFIT_PREFERENCE = 'panda-outfit'

export interface OutfitStore {
  readonly outfit: PandaOutfit
  setOutfit(outfit: PandaOutfit): void
}

export function createOutfitStore() {
  const stored = readText(OUTFIT_PREFERENCE)
  return createStore<OutfitStore>()((set) => ({
    // An unknown value (an outfit of a newer version, a damaged entry) falls back to the classic panda.
    outfit: isPandaOutfit(stored) ? stored : DEFAULT_OUTFIT,
    setOutfit: (outfit) => {
      writeText(OUTFIT_PREFERENCE, outfit)
      set({ outfit })
    },
  }))
}
