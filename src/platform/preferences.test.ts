// Local preferences (PD-009, PD-014, ADR-042): learning preferences per profile, device preferences
// for everyone, and no failure when localStorage is missing or full.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearPreferenceScope,
  readFlag,
  readText,
  setPreferenceScope,
  writeFlag,
  writeText,
} from './preferences'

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

/** Private mode or disabled storage: every access throws. */
function brokenStorage(): Storage {
  const fail = (): never => {
    throw new DOMException('denied', 'SecurityError')
  }
  return {
    get length(): number {
      return fail()
    },
    clear: fail,
    getItem: fail,
    key: fail,
    removeItem: fail,
    setItem: fail,
  }
}

let storage: Storage

beforeEach(() => {
  storage = memoryStorage()
  vi.stubGlobal('localStorage', storage)
  setPreferenceScope('')
})
afterEach(() => {
  vi.unstubAllGlobals()
  setPreferenceScope('')
})

describe('preference scopes (ADR-042)', () => {
  it('keeps profile preferences under the active profile and device preferences for everyone', () => {
    setPreferenceScope('profile-b:')
    writeFlag('onboarding-seen', true)
    writeText('outfit', 'hat')
    writeFlag('reduce-motion', true, 'device')
    expect(storage.getItem('pandomat:profile-b:onboarding-seen')).toBe('true')
    expect(storage.getItem('pandomat:profile-b:outfit')).toBe('hat')
    expect(storage.getItem('pandomat:reduce-motion')).toBe('true')

    setPreferenceScope('')
    expect(readFlag('onboarding-seen')).toBe(false)
    expect(readText('outfit')).toBeUndefined()
    expect(readFlag('reduce-motion', 'device')).toBe(true)
    setPreferenceScope('profile-b:')
    expect(readFlag('onboarding-seen')).toBe(true)
    expect(readText('outfit')).toBe('hat')
  })

  it('reads a flag as set only when it was stored as true', () => {
    writeFlag('seen', false)
    expect(storage.getItem('pandomat:seen')).toBe('false')
    expect(readFlag('seen')).toBe(false)
    storage.setItem('pandomat:seen', 'yes')
    expect(readFlag('seen')).toBe(false)
  })

  it('clears every preference of a deleted profile and nothing else', () => {
    storage.setItem('pandomat:profile-b:seen', 'true')
    storage.setItem('pandomat:profile-b:outfit', 'hat')
    storage.setItem('pandomat:profile-c:seen', 'true')
    storage.setItem('pandomat:seen', 'true')
    storage.setItem('other-app:profile-b:seen', 'true')
    clearPreferenceScope('profile-b:')
    expect(storage.getItem('pandomat:profile-b:seen')).toBeNull()
    expect(storage.getItem('pandomat:profile-b:outfit')).toBeNull()
    expect(storage.getItem('pandomat:profile-c:seen')).toBe('true')
    expect(storage.getItem('pandomat:seen')).toBe('true')
    expect(storage.getItem('other-app:profile-b:seen')).toBe('true')
  })

  it('never clears the unscoped preferences of the first profile', () => {
    storage.setItem('pandomat:seen', 'true')
    storage.setItem('pandomat:profile-b:seen', 'true')
    clearPreferenceScope('')
    expect(storage.length).toBe(2)
  })
})

describe('without localStorage (private mode)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', brokenStorage())
  })

  it('reads nothing and writes without throwing', () => {
    expect(() => {
      writeFlag('seen', true)
      writeText('outfit', 'hat')
      clearPreferenceScope('profile-b:')
    }).not.toThrow()
    expect(readFlag('seen')).toBe(false)
    expect(readText('outfit')).toBeUndefined()
  })
})
