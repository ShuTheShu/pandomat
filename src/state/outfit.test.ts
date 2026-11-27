// „Dein Panda“ (PD-042): the outfit is a preference of the active profile.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readText, setPreferenceScope } from '../platform/preferences'
import { createOutfitStore, OUTFIT_PREFERENCE } from './outfit'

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

describe('panda outfit (PD-042)', () => {
  it('starts with the classic panda', () => {
    expect(createOutfitStore().getState().outfit).toBe('classic')
  })

  it('remembers the choice for the profile', () => {
    createOutfitStore().getState().setOutfit('ninja')
    expect(readText(OUTFIT_PREFERENCE)).toBe('ninja')
    expect(createOutfitStore().getState().outfit).toBe('ninja')
  })

  it('keeps each profile its own outfit', () => {
    createOutfitStore().getState().setOutfit('karate')
    setPreferenceScope('profile-lena:')
    expect(createOutfitStore().getState().outfit).toBe('classic')
    createOutfitStore().getState().setOutfit('ninja')
    setPreferenceScope('')
    expect(createOutfitStore().getState().outfit).toBe('karate')
  })

  it('falls back to the classic panda for an unknown stored value', () => {
    localStorage.setItem(`panda-garden:${OUTFIT_PREFERENCE}`, 'astronaut-from-the-future')
    expect(createOutfitStore().getState().outfit).toBe('classic')
  })
})
