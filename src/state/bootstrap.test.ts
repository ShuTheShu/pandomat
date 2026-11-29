// App start (ADR-026, ADR-042): the database and preferences of the active profile are opened before
// anything renders; a newer database opens read-only, a browser without IndexedDB runs in memory.
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorld } from '../core/world-commands'
import { openRepository } from '../persistence/database'
import { DEFAULT_PROFILE_ID, readProfiles, writeActiveProfileId, writeProfiles } from '../platform/profiles'
import { emptyProgram, projectDocument } from './projects'

const garden = (id: string, title: string) =>
  projectDocument({ id, title, program: emptyProgram(), world: createWorld(4, 4) })

/** Stores a project in a profile database, as an earlier visit would have. */
async function storeProject(databaseName: string, id: string, title: string): Promise<void> {
  const opened = await openRepository({ name: databaseName })
  if (opened.mode !== 'writable') throw new Error(opened.mode)
  await opened.repository.putProject(garden(id, title))
  opened.repository.close()
}

/** Raises the version of a database, as a newer app would. */
function upgrade(name: string, version: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version)
    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
    request.onerror = () => {
      reject(request.error ?? new Error('upgrade failed'))
    }
  })
}

function stubStorageManager(persisted: boolean) {
  const manager = {
    persisted: vi.fn(() => Promise.resolve(persisted)),
    persist: vi.fn(() => Promise.resolve(true)),
  }
  Object.defineProperty(navigator, 'storage', { value: manager, configurable: true })
  return manager
}

/** Fresh app-wide stores and a fresh preference scope for each start. */
async function start() {
  vi.resetModules()
  const hooks = await import('./hooks')
  const { bootstrapAppState } = await import('./bootstrap')
  await bootstrapAppState()
  return hooks
}

let started: Awaited<ReturnType<typeof start>> | undefined

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  localStorage.clear()
  started = undefined
})
afterEach(async () => {
  // The hide listener of a start stays registered: leave nothing for it to write.
  await started?.storageController().flush()
  started?.repository()?.close()
  Reflect.deleteProperty(navigator, 'storage')
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('bootstrapAppState', () => {
  it('opens the first profile writable with its stored data and saves when the app is hidden', async () => {
    await storeProject('pandomat', 'project-a', 'Alter Garten')
    const manager = stubStorageManager(false)
    started = await start()
    const hooks = started
    expect(hooks.storageController().store.getState()).toMatchObject({ mode: 'writable', persisted: false })
    expect(Object.keys(hooks.projectLibrary().getState().projects)).toEqual(['project-a'])

    hooks.projectLibrary().getState().rename('project-a', 'Neuer Name')
    expect(hooks.storageController().store.getState().status).toBe('pending')
    window.dispatchEvent(new Event('pagehide'))
    await vi.waitFor(async () => {
      expect((await hooks.repository()?.load())?.projects.map((p) => p.title)).toEqual(['Neuer Name'])
    })
    // After the first save the app asks the browser to keep its data (ADR-026).
    expect(manager.persist).toHaveBeenCalledTimes(1)
  })

  it('opens the database and the preferences of the active profile (ADR-042)', async () => {
    writeProfiles([
      { id: DEFAULT_PROFILE_ID, name: '', createdAt: '' },
      { id: 'lena', name: 'Lena', createdAt: '' },
    ])
    writeActiveProfileId('lena')
    await storeProject('pandomat', 'project-first', 'Garten des ersten Profils')
    await storeProject('pandomat-profile-lena', 'project-lena', 'Lenas Garten')
    localStorage.setItem('pandomat:profile-lena:onboarding-seen', 'true')
    started = await start()
    expect(Object.keys(started.projectLibrary().getState().projects)).toEqual(['project-lena'])
    // Lena has seen the introduction; the first profile's unscoped flag was never set.
    expect(started.onboarding().getState().active).toBe(false)
    expect(started.storageController().store.getState().persisted).toBeUndefined()
  })

  it('lists a profile again whose database exists but whose entry was lost', async () => {
    await storeProject('pandomat-profile-lost-1', 'project-x', 'Vergessener Garten')
    started = await start()
    expect(readProfiles().map((p) => p.id)).toEqual([DEFAULT_PROFILE_ID, 'lost-1'])
    // The lost profile comes back, but the first profile stays active.
    expect(Object.keys(started.projectLibrary().getState().projects)).toEqual([])
  })

  it('opens a database of a newer app version read-only and never writes to it (ADR-032)', async () => {
    await storeProject('pandomat', 'project-a', 'Alter Garten')
    await upgrade('pandomat', 2)
    started = await start()
    const hooks = started
    expect(hooks.storageController().store.getState()).toMatchObject({ mode: 'readOnly', databaseVersion: 2 })
    expect(hooks.repository()).toBeUndefined()
    expect(Object.keys(hooks.projectLibrary().getState().projects)).toEqual(['project-a'])
    hooks.projectLibrary().getState().rename('project-a', 'Neuer Name')
    expect(hooks.storageController().store.getState().status).toBe('saved')
  })

  it('runs in memory and says so when the browser has no IndexedDB', async () => {
    vi.stubGlobal('indexedDB', undefined)
    started = await start()
    expect(started.storageController().store.getState().mode).toBe('unavailable')
    expect(started.repository()).toBeUndefined()
    expect(readProfiles().map((p) => p.id)).toEqual([DEFAULT_PROFILE_ID])
  })
})
