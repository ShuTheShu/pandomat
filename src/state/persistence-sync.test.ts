// Autosave wiring (ADR-062): every changed or removed document of the stores reaches IndexedDB,
// unchanged documents are not written, and a disconnected store writes nothing more.
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { createWorld } from '../core/world-commands'
import { openRepository, type Repository } from '../persistence/database'
import { createLevelLibrary } from './level-library'
import { connectPersistence, META_KEYS } from './persistence-sync'
import { createProgressStore } from './progress'
import { createProjectLibrary, emptyProgram, projectDocument } from './projects'
import { createStorageController } from './storage'

const L01 = 'L01-vor-dem-felsen'
const NOW = '2026-11-29T10:00:00.000Z'

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
})

async function connected() {
  const opened = await openRepository({ now: () => NOW })
  if (opened.mode !== 'writable') throw new Error(opened.mode)
  const repository: Repository = opened.repository
  const progress = createProgressStore(() => NOW)
  const library = createLevelLibrary({ progress })
  const projects = createProjectLibrary({}, () => NOW)
  const storage = createStorageController({ mode: 'writable' })
  const disconnect = connectPersistence({ progress, library, projects }, repository, storage)
  return { repository, progress, library, projects, storage, disconnect }
}

const sandboxProject = (id: string) =>
  projectDocument({ id, title: 'Garten', program: emptyProgram(), world: createWorld(4, 4) })

describe('connectPersistence', () => {
  it('writes the reference solution of a custom level and deletes it with the level', async () => {
    const app = await connected()
    const id = app.library.getState().createCustom()
    const reference = emptyProgram().automaton
    app.library.getState().setReference(id, reference)
    await app.storage.flush()
    let stored = await app.repository.load()
    expect(stored.levels.map((l) => l.id)).toEqual([id])
    expect(stored.references).toEqual([{ levelId: id, automaton: reference }])

    app.library.getState().deleteCustom(id)
    await app.storage.flush()
    stored = await app.repository.load()
    expect(stored.levels).toEqual([])
    expect(stored.references).toEqual([])
    app.repository.close()
  })

  it('deletes a removed project and stores that no sandbox is active any more', async () => {
    const app = await connected()
    app.projects.getState().upsert(sandboxProject('project-a'))
    app.projects.getState().setActiveSandbox('project-a')
    await app.storage.flush()
    let stored = await app.repository.load()
    expect(stored.projects.map((p) => p.id)).toEqual(['project-a'])
    expect(stored.meta[META_KEYS.activeSandboxId]).toBe('project-a')

    app.projects.getState().remove('project-a')
    await app.storage.flush()
    stored = await app.repository.load()
    expect(stored.projects).toEqual([])
    expect(stored.meta[META_KEYS.activeSandboxId]).toBeNull()
    app.repository.close()
  })

  it('forgets the progress record of a level that starts anew (ADR-043)', async () => {
    const app = await connected()
    app.progress.getState().markCompleted(L01, 1)
    await app.storage.flush()
    expect((await app.repository.load()).progress).toEqual([
      { levelId: L01, levelRevision: 1, status: 'completed', updatedAt: NOW, completedAt: NOW },
    ])
    app.progress.getState().forget(L01)
    await app.storage.flush()
    expect((await app.repository.load()).progress).toEqual([])
    app.repository.close()
  })

  it('stores the time of the last backup and the dismissed data notice', async () => {
    const app = await connected()
    app.storage.store.setState({ lastBackupAt: NOW, dataNoticeDismissed: true })
    await app.storage.flush()
    const stored = await app.repository.load()
    expect(stored.meta[META_KEYS.lastBackupAt]).toBe(NOW)
    expect(stored.meta[META_KEYS.dataNoticeDismissed]).toBe(true)
    app.repository.close()
  })

  it('writes nothing for state changes that leave every document as it was', async () => {
    const app = await connected()
    app.progress.getState().markStarted(L01, 1)
    await app.storage.flush()
    const saved = app.storage.store.getState().lastSavedAt
    expect(app.storage.store.getState().status).toBe('saved')

    // A rejection, a repeated start, a status change and a cleared backup time are no documents.
    app.library.getState().dismissRejection()
    app.progress.getState().markStarted(L01, 1)
    app.storage.store.setState({ status: 'saved', lastBackupAt: undefined, dataNoticeDismissed: false })
    app.projects.getState().setActiveSandbox(undefined)
    expect(app.storage.store.getState().status).toBe('saved')
    expect(await app.storage.flush()).toBe(true)
    expect(app.storage.store.getState().lastSavedAt).toBe(saved)
    app.repository.close()
  })

  it('writes nothing more once disconnected', async () => {
    const app = await connected()
    app.disconnect()
    app.progress.getState().markCompleted(L01, 1)
    app.library.getState().createCustom()
    app.projects.getState().upsert(sandboxProject('project-a'))
    app.storage.store.setState({ lastBackupAt: NOW })
    expect(app.storage.store.getState().status).toBe('saved')
    await app.storage.flush()
    const stored = await app.repository.load()
    expect(stored.progress).toEqual([])
    expect(stored.levels).toEqual([])
    expect(stored.projects).toEqual([])
    expect(stored.meta).toEqual({})
    app.repository.close()
  })
})
