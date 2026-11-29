// Local profiles and "Lernpfad zurücksetzen" (PD-014, ADR-042).
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorld } from '../core/world-commands'
import { openRepository } from '../persistence/database'
import { clearPreferenceScope, readFlag, setPreferenceScope, writeFlag } from '../platform/preferences'
import {
  databaseName,
  DEFAULT_PROFILE_ID,
  findOrphanedProfileIds,
  preferenceScopeOf,
  PROFILES_MAX,
  type DeleteOutcome,
  readActiveProfileId,
  readProfiles,
  writeActiveProfileId,
  writeProfiles,
} from '../platform/profiles'
import { createLevelLibrary } from './level-library'
import { connectPersistence } from './persistence-sync'
import { createProfilesStore, normalizedName } from './profiles'
import { createProgressStore } from './progress'
import { createProjectLibrary, emptyProgram, projectDocument } from './projects'
import { createStorageController } from './storage'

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
  globalThis.indexedDB = new IDBFactory()
  setPreferenceScope('')
})
afterEach(() => {
  vi.unstubAllGlobals()
  setPreferenceScope('')
})

describe('profile list in localStorage', () => {
  it('always contains the first profile, which keeps the original database', () => {
    expect(readProfiles()).toEqual([{ id: DEFAULT_PROFILE_ID, name: '', createdAt: '' }])
    expect(databaseName(DEFAULT_PROFILE_ID)).toBe('pandomat')
    expect(databaseName('abc')).toBe('pandomat-profile-abc')
    expect(preferenceScopeOf(DEFAULT_PROFILE_ID)).toBe('')
    localStorage.setItem('pandomat:profiles', '{broken')
    expect(readProfiles()).toHaveLength(1)
    localStorage.setItem('pandomat:profiles', JSON.stringify([{ id: 'x y', name: 1 }, 'junk']))
    expect(readProfiles()).toHaveLength(1)
  })

  it('falls back to the first profile when the active one is unknown', () => {
    writeProfiles([...readProfiles(), { id: 'lena', name: 'Lena', createdAt: '2026-11-26' }])
    writeActiveProfileId('lena')
    expect(readActiveProfileId()).toBe('lena')
    writeActiveProfileId('gone')
    expect(readActiveProfileId()).toBe(DEFAULT_PROFILE_ID)
  })

  it('keeps learning preferences per profile and device preferences for everyone', () => {
    writeFlag('onboarding-seen', true)
    writeFlag('reduce-motion', true, 'device')
    setPreferenceScope(preferenceScopeOf('lena'))
    expect(readFlag('onboarding-seen')).toBe(false)
    expect(readFlag('reduce-motion', 'device')).toBe(true)
    writeFlag('onboarding-seen', true)
    expect(readFlag('onboarding-seen')).toBe(true)
    clearPreferenceScope(preferenceScopeOf('lena'))
    expect(readFlag('onboarding-seen')).toBe(false)
    setPreferenceScope('')
    expect(readFlag('onboarding-seen')).toBe(true)
  })

  it('lists profiles again whose database exists but whose entry was lost', async () => {
    const opened = await openRepository({ name: databaseName('lost-1') })
    if (opened.mode === 'writable') opened.repository.close()
    expect(await findOrphanedProfileIds(readProfiles())).toEqual(['lost-1'])
  })
})

describe('profiles store', () => {
  const setup = (deleteDatabase?: (id: string) => Promise<DeleteOutcome>) => {
    const flush = vi.fn(() => Promise.resolve(true))
    const reload = vi.fn()
    let n = 0
    const store = createProfilesStore({
      profiles: readProfiles(),
      activeId: DEFAULT_PROFILE_ID,
      flush,
      reload,
      newId: () => `p${String(++n)}`,
      now: () => '2026-11-26T10:00:00.000Z',
      ...(deleteDatabase === undefined ? {} : { deleteDatabase }),
    })
    return { store, flush, reload }
  }

  it(`refuses a profile beyond ${String(PROFILES_MAX)} and keeps the list`, () => {
    const { store } = setup()
    for (let i = 1; i < PROFILES_MAX; i++)
      expect(store.getState().create(`Kind ${String(i)}`)).toBe(`p${String(i)}`)
    expect(store.getState().problem).toBeUndefined()
    expect(store.getState().create('Noch eins')).toBeUndefined()
    expect(store.getState().problem).toBe('limit')
    expect(readProfiles()).toHaveLength(PROFILES_MAX)
  })

  it('refuses to rename a profile to the name of another one, ignoring case and spaces', () => {
    const { store } = setup()
    store.getState().create('Lena')
    store.getState().create('Tom')
    store.getState().rename('p2', '  LENA ')
    expect(store.getState().problem).toBe('name')
    expect(readProfiles().map((p) => p.name)).toEqual(['', 'Lena', 'Tom'])
    // Its own name in other letters is fine, and a valid change clears the problem.
    store.getState().rename('p2', 'TOM')
    expect(store.getState().problem).toBeUndefined()
    expect(readProfiles().map((p) => p.name)).toEqual(['', 'Lena', 'TOM'])
  })

  it.each(['blocked', 'failed'] as const)(
    'keeps a profile, its database and its preferences when deleting the database is %s',
    async (outcome) => {
      const { store } = setup(() => Promise.resolve(outcome))
      store.getState().create('Lena')
      setPreferenceScope(preferenceScopeOf('p1'))
      writeFlag('onboarding-seen', true)
      setPreferenceScope('')
      await store.getState().remove('p1')
      expect(store.getState().problem).toBe(outcome)
      expect(readProfiles().map((p) => p.id)).toEqual([DEFAULT_PROFILE_ID, 'p1'])
      expect(localStorage.getItem('pandomat:profile-p1:onboarding-seen')).toBe('true')
    },
  )

  it('ignores switching to the active or an unknown profile', async () => {
    const { store, flush, reload } = setup()
    await store.getState().switchTo(DEFAULT_PROFILE_ID)
    await store.getState().switchTo('nobody')
    expect(flush).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
  })

  it('creates and renames profiles with unique names', () => {
    const { store } = setup()
    expect(store.getState().create('  Lena  ')).toBe('p1')
    expect(store.getState().create('lena')).toBeUndefined()
    expect(store.getState().problem).toBe('name')
    expect(store.getState().create('')).toBeUndefined()
    store.getState().rename(DEFAULT_PROFILE_ID, 'Tom')
    expect(readProfiles().map((p) => p.name)).toEqual(['Tom', 'Lena'])
    expect(normalizedName('x'.repeat(31), [])).toBeUndefined()
  })

  it('switches by saving first and loading the app again', async () => {
    const { store, flush, reload } = setup()
    store.getState().create('Lena')
    await store.getState().switchTo('p1')
    expect(flush).toHaveBeenCalled()
    expect(flush.mock.invocationCallOrder[0]).toBeLessThan(reload.mock.invocationCallOrder[0] ?? 0)
    expect(readActiveProfileId()).toBe('p1')
  })

  it('does not switch when the changes could not be saved: a reload would lose them (ADR-062)', async () => {
    const { store, flush, reload } = setup()
    store.getState().create('Lena')
    flush.mockResolvedValueOnce(false)
    await store.getState().switchTo('p1')
    expect(reload).not.toHaveBeenCalled()
    expect(readActiveProfileId()).toBe(DEFAULT_PROFILE_ID)
    expect(store.getState().problem).toBe('unsaved')
  })

  it('deletes other profiles with their database and preferences, never the active or first one', async () => {
    const { store } = setup()
    store.getState().create('Lena')
    const opened = await openRepository({ name: databaseName('p1') })
    if (opened.mode === 'writable') opened.repository.close()
    setPreferenceScope(preferenceScopeOf('p1'))
    writeFlag('onboarding-seen', true)
    setPreferenceScope('')
    await store.getState().remove(DEFAULT_PROFILE_ID)
    expect(store.getState().problem).toBe('active')
    await store.getState().remove('p1')
    expect(store.getState().profiles.map((p) => p.id)).toEqual([DEFAULT_PROFILE_ID])
    expect(localStorage.getItem('pandomat:profile-p1:onboarding-seen')).toBeNull()
    expect(await findOrphanedProfileIds(readProfiles())).toEqual([])
  })
})

describe('Lernpfad zurücksetzen', () => {
  it('removes progress records from the database and keeps sandbox projects', async () => {
    const opened = await openRepository({ name: 'reset-test' })
    if (opened.mode !== 'writable') throw new Error('no database')
    const progress = createProgressStore(() => '2026-11-26T10:00:00.000Z')
    const library = createLevelLibrary({ progress })
    const projects = createProjectLibrary()
    const storage = createStorageController({ mode: 'writable' })
    connectPersistence({ progress, library, projects }, opened.repository, storage)
    progress.getState().markCompleted('L01-vor-dem-felsen', 1)
    progress.getState().markStarted('L02-eine-bluete', 1)
    projects
      .getState()
      .upsert(projectDocument({ id: 'sand', title: 'S', program: emptyProgram(), world: createWorld(5, 5) }))
    await storage.flush()
    expect((await opened.repository.load()).progress).toHaveLength(2)
    progress.getState().reset()
    await storage.flush()
    const after = await opened.repository.load()
    expect(after.progress).toEqual([])
    expect(after.projects.map((p) => p.id)).toEqual(['sand'])
    opened.repository.close()
  })
})
