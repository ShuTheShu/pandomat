// „Garten“ in the settings (PD-068): how varied rocks, bonsais, bamboo and the ground decoration
// look. A device preference like „Bewegung reduzieren“: it changes only pictures.
import { createStore } from 'zustand/vanilla'
import { readText, writeText } from '../platform/preferences'
import { parseGardenStyle, type GardenStyle } from '../core/garden-style'

export const GARDEN_STYLE_PREFERENCE = 'garden-style'

export interface GardenStyleStore {
  readonly style: GardenStyle
  setStyle(change: Partial<GardenStyle>): void
}

export function createGardenStyleStore() {
  return createStore<GardenStyleStore>()((set, get) => ({
    style: parseGardenStyle(readText(GARDEN_STYLE_PREFERENCE, 'device')),
    setStyle: (change) => {
      const style = { ...get().style, ...change }
      writeText(GARDEN_STYLE_PREFERENCE, JSON.stringify(style), 'device')
      set({ style })
    },
  }))
}
