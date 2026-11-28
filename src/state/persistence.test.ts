import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addState } from '../core/automaton-commands'
import { createWorld } from '../core/world-commands'
import { openRepository, type LoadedData, type Repository } from '../persistence/database'
import { createLevelLibrary } from './level-library'
import { connectPersistence } from './persistence-sync'
import { currentAutomaton } from './program-editor'
import { createProgressStore, mergeProgress, type ProgressEntry } from './progress'
import { createProjectLibrary, levelProjectFor } from './projects'
import { createStorageController } from './storage'
import { createWorkspace } from './workspace'
import { currentWorld } from './world-editor'

const L01 = 'L01-vor-dem-felsen'

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('storage controller (autosave)', () => {
  it('debounces writes by one second and keeps only the latest write per document', async () => {
    vi.useFakeTimers()
    const written: string[] = []
    const storage = createStorageController({ mode: 'writable' })
    storage.schedule('a', () => {
      written.push('a1')
      return Promise.resolve()
    })
    storage.schedule('a', () => {
      written.push('a2')
      return Promise.resolve()
    })
    storage.schedule('b', () => {
      written.push('b')
      return Promise.resolve()
    })
    expect(storage.store.getState().status).toBe('pending')
    await vi.advanceTimersByTimeAsync(999)
    expect(written).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(written).toEqual(['a2', 'b'])
    expect(storage.store.getState().status).toBe('saved')
  })

  it('flushes immediately, keeps failed writes and retries them', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    let fail = true
    let writes = 0
    const storage = createStorageController({ mode: 'writable' })
    storage.schedule('a', () => {
      writes++
      return fail ? Promise.reject(new Error('quota')) : Promise.resolve()
    })
    // A failed flush says so, so nobody reloads the app over unsaved changes (ADR-062).
    expect(await storage.flush()).toBe(false)
    expect(storage.store.getState().status).toBe('error')
    expect(logged).toHaveBeenCalledWith('Pandomat: saving failed', 'a', expect.any(Error))
    fail = false
    expect(await storage.flush()).toBe(true)
    expect(writes).toBe(2)
    expect(storage.store.getState().status).toBe('saved')
    logged.mockRestore()
  })

  it('a newer change replaces a failed write instead of retrying the old one', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const written: string[] = []
    const storage = createStorageController({ mode: 'writable' })
    storage.schedule('a', () => Promise.reject(new Error('quota')))
    expect(await storage.flush()).toBe(false)
    storage.schedule('a', () => {
      written.push('a2')
      return Promise.resolve()
    })
    expect(await storage.flush()).toBe(true)
    expect(written).toEqual(['a2'])
    expect(storage.store.getState().status).toBe('saved')
    logged.mockRestore()
  })

  it('an explicit flush also writes what changed while it was writing', async () => {
    vi.useFakeTimers()
    const written: string[] = []
    const storage = createStorageController({ mode: 'writable' })
    storage.schedule('a', () => {
      written.push('a')
      storage.schedule('b', () => {
        written.push('b')
        return Promise.resolve()
      })
      return Promise.resolve()
    })
    expect(await storage.flush()).toBe(true)
    expect(written).toEqual(['a', 'b'])
    expect(storage.store.getState().status).toBe('saved')
  })

  it('restarts the debounce with every change and reports an empty flush as saved', async () => {
    vi.useFakeTimers()
    const written: string[] = []
    const storage = createStorageController({ mode: 'writable' })
    const write = (name: string) => () => {
      written.push(name)
      return Promise.resolve()
    }
    storage.schedule('a', write('a'))
    await vi.advanceTimersByTimeAsync(800)
    storage.schedule('b', write('b'))
    await vi.advanceTimersByTimeAsync(800)
    expect(written).toEqual([])
    await vi.advanceTimersByTimeAsync(200)
    expect(written).toEqual(['a', 'b'])
    expect(await storage.flush()).toBe(true)
  })

  it('asks for persistent storage once, after the first successful write', async () => {
    const request = vi.fn(() => Promise.resolve(true))
    const storage = createStorageController({ mode: 'writable', requestPersistence: request })
    storage.schedule('a', () => Promise.resolve())
    await storage.flush()
    storage.schedule('b', () => Promise.resolve())
    await storage.flush()
    expect(request).toHaveBeenCalledTimes(1)
    expect(storage.store.getState().persisted).toBe(true)
  })

  it('never writes in read-only or unavailable mode', async () => {
    for (const mode of ['readOnly', 'unavailable'] as const) {
      const write = vi.fn(() => Promise.resolve())
      const storage = createStorageController({ mode })
      storage.schedule('a', write)
      await storage.flush()
      expect(write).not.toHaveBeenCalled()
      expect(storage.store.getState().status).toBe('saved')
    }
  })
})

/** Creates the synced stores like the app does, from data loaded out of IndexedDB. */
async function startApp() {
  const opened = await openRepository()
  if (opened.mode !== 'writable') throw new Error(opened.mode)
  const data: LoadedData = opened.data
  const progress = createProgressStore(
    undefined,
    data.progress.filter((p): p is ProgressEntry => p.status !== 'notStarted'),
  )
  const library = createLevelLibrary({
    progress,
    custom: data.levels,
    references: Object.fromEntries(data.references.map((r) => [r.levelId, r.automaton])),
  })
  const projects = createProjectLibrary({ projects: data.projects })
  const storage = createStorageController({ mode: 'writable' })
  connectPersistence({ progress, library, projects }, opened.repository, storage)
  const workspace = createWorkspace({ library, progress, projects })
  const repository: Repository = opened.repository
  return { progress, library, projects, storage, workspace, repository }
}

describe('persistence across restarts (PROG-05, ADR-018)', () => {
  it('keeps progress, custom levels, references and the program of a level', async () => {
    const first = await startApp()
    first.progress.getState().markCompleted(L01, 1)
    const customId = first.library.getState().createCustom()
    const session = first.workspace.levelSession(L01)
    session.program.getState().addState()
    first.library.getState().setReference(customId, currentAutomaton(session.program.getState()))
    await first.storage.flush()
    first.repository.close()

    const second = await startApp()
    expect(second.progress.getState().entries[`${L01}@1`]?.status).toBe('completed')
    expect(second.library.getState().custom.map((l) => l.id)).toEqual([customId])
    expect(second.library.getState().references[customId]).toBeDefined()
    // The learner's program for L01 is back (PROG-02: "Arbeitsstand erhalten").
    const restored = second.workspace.levelSession(L01)
    expect(currentAutomaton(restored.program.getState()).states).toHaveLength(2)
    expect(levelProjectFor(second.projects.getState(), L01)?.level).toEqual({ id: L01, revision: 1 })
    second.repository.close()
  })

  it('deletes removed custom levels and projects from the database', async () => {
    const first = await startApp()
    const id = first.library.getState().createCustom()
    await first.storage.flush()
    first.library.getState().deleteCustom(id)
    await first.storage.flush()
    first.repository.close()
    const second = await startApp()
    expect(second.library.getState().custom).toEqual([])
    second.repository.close()
  })

  it('merging progress never loses a completion', () => {
    const done: ProgressEntry = {
      levelId: L01,
      levelRevision: 1,
      status: 'completed',
      updatedAt: 'x',
      completedAt: 'x',
    }
    const started: ProgressEntry = { levelId: L01, levelRevision: 1, status: 'inProgress', updatedAt: 'y' }
    expect(mergeProgress(done, started)).toBe(done)
    expect(mergeProgress(started, done)).toBe(done)
    expect(mergeProgress(undefined, started)).toBe(started)
  })
})

describe('sandbox projects', () => {
  it('an untouched sandbox is not saved; the first change creates and activates a project', async () => {
    const app = await startApp()
    const { projectId, sandbox } = app.workspace.sandbox.getState()
    expect(app.projects.getState().projects).toEqual({})
    sandbox.world.getState().applyTool({ x: 0, y: 0 })
    expect(app.projects.getState().projects[projectId]?.world?.rocks).toEqual([{ x: 0, y: 0 }])
    expect(app.projects.getState().activeSandboxId).toBe(projectId)
    await app.storage.flush()
    app.repository.close()

    const again = await startApp()
    // The active sandbox comes back after a restart (meta is stored separately by the app).
    again.projects.getState().setActiveSandbox(projectId)
    again.workspace.openSandboxProject(projectId)
    expect(currentWorld(again.workspace.sandbox.getState().sandbox.world.getState()).rocks).toEqual([
      { x: 0, y: 0 },
    ])
    again.repository.close()
  })

  it('switching projects keeps each world separate and new projects start empty', async () => {
    const app = await startApp()
    const first = app.workspace.sandbox.getState()
    first.sandbox.world.getState().applyTool({ x: 1, y: 1 })
    const secondId = app.workspace.newSandboxProject()
    const second = app.workspace.sandbox.getState()
    expect(second.projectId).toBe(secondId)
    expect(currentWorld(second.sandbox.world.getState()).rocks).toEqual([])
    second.sandbox.world.getState().applyTool({ x: 2, y: 2 })
    // The old sandbox no longer writes to its project.
    first.sandbox.world.getState().applyTool({ x: 3, y: 3 })
    expect(app.projects.getState().projects[first.projectId]?.world?.rocks).toEqual([{ x: 1, y: 1 }])
    app.workspace.openSandboxProject(first.projectId)
    expect(currentWorld(app.workspace.sandbox.getState().sandbox.world.getState()).rocks).toEqual([
      { x: 1, y: 1 },
    ])
    expect(
      Object.values(app.projects.getState().projects)
        .map((p) => p.title)
        .sort(),
    ).toEqual(['Sandbox-Projekt 1', 'Sandbox-Projekt 2'])
    app.repository.close()
  })

  it('removing the open project starts a new empty sandbox; reloading picks up replaced content', async () => {
    const app = await startApp()
    const { projectId, sandbox } = app.workspace.sandbox.getState()
    sandbox.world.getState().applyTool({ x: 1, y: 1 })
    app.projects.getState().remove(projectId)
    expect(app.workspace.sandbox.getState().projectId).not.toBe(projectId)

    const session = app.workspace.levelSession(L01)
    session.program.getState().addState()
    const project = levelProjectFor(app.projects.getState(), L01)
    if (project === undefined) throw new Error('level project missing')
    const edited = addState(project.automaton, 's9', 'Neu')
    if (!edited.ok) throw new Error('addState failed')
    app.projects.getState().upsert({ ...project, automaton: edited.automaton })
    app.workspace.reloadProject(project.id)
    expect(
      currentAutomaton(app.workspace.levelSession(L01).program.getState()).states.map((s) => s.id),
    ).toContain('s9')
    expect(app.workspace.levelSession(L01)).not.toBe(session)
    app.repository.close()
  })

  it('stores sandbox projects with world, automaton and layout', async () => {
    const app = await startApp()
    const { projectId, sandbox } = app.workspace.sandbox.getState()
    sandbox.program.getState().moveNode('s1', { x: 41.6, y: 10 })
    const stored = app.projects.getState().projects[projectId]
    expect(stored?.editor?.graph?.nodes?.s1).toEqual({ x: 42, y: 10 })
    expect(stored?.world).toEqual(createWorld(8, 8))
    app.repository.close()
  })
})

describe('persistent storage request (found with Firefox)', () => {
  it('an unanswered permission prompt never blocks saving', async () => {
    const pending = new Promise<boolean | undefined>(() => undefined) // the user never answers
    const storage = createStorageController({ mode: 'writable', requestPersistence: () => pending })
    storage.schedule('a', () => Promise.resolve())
    await storage.flush()
    storage.schedule('b', () => Promise.resolve())
    await storage.flush()
    expect(storage.store.getState().status).toBe('saved')
    expect(storage.store.getState().persisted).toBeUndefined()
  })
})
