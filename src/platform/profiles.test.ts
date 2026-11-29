// Local profiles in localStorage and IndexedDB (PD-014, ADR-042): broken or missing storage never
// loses the first profile, and deleting a profile's database reports what happened.
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  databaseName,
  DEFAULT_PROFILE_ID,
  deleteProfileDatabase,
  findOrphanedProfileIds,
  readActiveProfileId,
  readProfiles,
  reloadApp,
  writeActiveProfileId,
  writeProfiles,
  type ProfileInfo,
} from './profiles'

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

const FIRST: ProfileInfo = { id: DEFAULT_PROFILE_ID, name: '', createdAt: '' }
const lena: ProfileInfo = { id: 'lena', name: 'Lena', createdAt: '2026-11-01T10:00:00.000Z' }

/** Opens (and so creates) a database; the caller closes it. */
function openDatabase(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onsuccess = () => {
      resolve(request.result)
    }
    request.onerror = () => {
      reject(request.error ?? new Error('open failed'))
    }
  })
}

let storage: Storage

beforeEach(() => {
  storage = memoryStorage()
  vi.stubGlobal('localStorage', storage)
  globalThis.indexedDB = new IDBFactory()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('profile list', () => {
  it('ignores broken entries and duplicates and keeps the first profile in front', () => {
    storage.setItem(
      'pandomat:profiles',
      JSON.stringify([
        lena,
        { ...lena, name: 'Lena again' },
        { id: 'bad id!', name: '', createdAt: '' },
        { id: 'long', name: 'x'.repeat(31), createdAt: '' },
        { id: 'no-date', name: '' },
        null,
        'lena',
      ]),
    )
    expect(readProfiles()).toEqual([FIRST, lena])
  })

  it('keeps the stored order when the first profile is in the list', () => {
    writeProfiles([lena, FIRST])
    expect(readProfiles()).toEqual([lena, FIRST])
  })

  it('falls back to the first profile when the list is not JSON or not a list', () => {
    storage.setItem('pandomat:profiles', '{not json')
    expect(readProfiles()).toEqual([FIRST])
    storage.setItem('pandomat:profiles', '{"id":"lena"}')
    expect(readProfiles()).toEqual([FIRST])
  })

  it('remembers the active profile only while it is listed', () => {
    writeProfiles([FIRST, lena])
    writeActiveProfileId('lena')
    expect(readActiveProfileId()).toBe('lena')
    expect(readActiveProfileId([FIRST])).toBe(DEFAULT_PROFILE_ID)
  })

  it('without localStorage only the first profile exists and stays active', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(() => {
      writeProfiles([FIRST, lena])
      writeActiveProfileId('lena')
    }).not.toThrow()
    expect(readProfiles()).toEqual([FIRST])
    expect(readActiveProfileId([FIRST, lena])).toBe(DEFAULT_PROFILE_ID)
  })
})

describe('orphaned profile databases', () => {
  it('finds only profile databases with a valid id that are not listed', async () => {
    const names = [
      'pandomat',
      'pandomat-profile-lena',
      'pandomat-profile-lost-1',
      'pandomat-profile-bad id',
      'other',
    ]
    const opened = await Promise.all(names.map(openDatabase))
    for (const db of opened) db.close()
    expect(await findOrphanedProfileIds([FIRST, lena])).toEqual(['lost-1'])
  })

  it('finds nothing in browsers without indexedDB.databases', async () => {
    vi.spyOn(indexedDB, 'databases').mockRejectedValue(new TypeError('not supported'))
    expect(await findOrphanedProfileIds([FIRST])).toEqual([])
  })

  it('skips databases the browser lists without a name', async () => {
    vi.spyOn(indexedDB, 'databases').mockResolvedValue([
      { version: 1 },
      { name: 'pandomat-profile-x', version: 1 },
    ])
    expect(await findOrphanedProfileIds([FIRST])).toEqual(['x'])
  })
})

describe('deleting a profile database', () => {
  it('deletes the database of the profile', async () => {
    ;(await openDatabase(databaseName('lena'))).close()
    expect(await deleteProfileDatabase('lena')).toBe('deleted')
    const left = await indexedDB.databases()
    expect(left.map((d) => d.name)).not.toContain('pandomat-profile-lena')
  })

  it('reports "blocked" while another tab still has the database open', async () => {
    const other = await openDatabase(databaseName('lena'))
    expect(await deleteProfileDatabase('lena')).toBe('blocked')
    other.close()
  })

  it('reports "failed" when the browser refuses the deletion', async () => {
    vi.spyOn(indexedDB, 'deleteDatabase').mockImplementation(() => {
      const request = {} as IDBOpenDBRequest
      queueMicrotask(() => {
        request.onerror?.call(request, new Event('error'))
      })
      return request
    })
    expect(await deleteProfileDatabase('lena')).toBe('failed')
  })

  it('reports "failed" without IndexedDB', async () => {
    vi.stubGlobal('indexedDB', undefined)
    expect(await deleteProfileDatabase('lena')).toBe('failed')
  })
})

describe('reloadApp', () => {
  it('loads the page again (the new active profile opens its database)', () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    reloadApp()
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
