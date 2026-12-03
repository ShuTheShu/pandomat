// „Garten“ (PD-068): the garden style is a device preference.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readText, setPreferenceScope } from '../platform/preferences'
import { DEFAULT_GARDEN_STYLE } from '../core/garden-style'
import { createGardenStyleStore, GARDEN_STYLE_PREFERENCE } from './garden-style'

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => {
      map.clear()
    },
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => {
      map.delete(k)
    },
    setItem: (k, v) => {
      map.set(k, v)
    },
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage())
  setPreferenceScope('')
})

afterEach(() => {
  vi.unstubAllGlobals()
  setPreferenceScope('')
})

describe('garden style store (PD-068)', () => {
  it('starts with the defaults', () => {
    expect(createGardenStyleStore().getState().style).toEqual(DEFAULT_GARDEN_STYLE)
  })

  it('changes one part, keeps the others and stores the style for the device', () => {
    const store = createGardenStyleStore()
    store.getState().setStyle({ decor: 5 })
    store.getState().setStyle({ bonsais: 4 })
    expect(store.getState().style).toEqual({ ...DEFAULT_GARDEN_STYLE, decor: 5, bonsais: 4 })
    // Another profile on the same device sees the same garden.
    setPreferenceScope('p2:')
    expect(JSON.parse(readText(GARDEN_STYLE_PREFERENCE, 'device') ?? '{}')).toMatchObject({
      decor: 5,
      bonsais: 4,
    })
    expect(createGardenStyleStore().getState().style.decor).toBe(5)
  })
})
