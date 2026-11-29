import 'fake-indexeddb/auto'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { openDB } from 'idb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorld } from '../core/world-commands'
import { BUILTIN_LEVELS } from '../content/levels'
import {
  DB_NAME,
  DB_VERSION,
  openRepository,
  VERSION_INTERVAL_MS,
  VERSIONS_KEPT,
  type Repository,
} from './database'
import type { ProjectDocument } from './documents'

const L01 = BUILTIN_LEVELS[0]!
const project = (title: string): ProjectDocument => ({
  format: 'pandomat-project',
  schemaVersion: 1,
  id: 'project-1',
  title,
  world: createWorld(8, 8),
  automaton: {
    startStateId: 's1',
    states: [{ id: 's1', name: 'Zustand 1', selectedSensors: [] }],
    transitions: [],
  },
})

/** A controllable clock: each call returns the current time; `advance` moves it forward. */
function clock(start = Date.parse('2026-11-25T10:00:00Z')) {
  let t = start
  return { now: () => new Date(t).toISOString(), advance: (ms: number) => (t += ms) }
}

async function writable(now?: () => string): Promise<Repository> {
  const opened = await openRepository(now === undefined ? {} : { now })
  if (opened.mode !== 'writable') throw new Error(`expected writable, got ${opened.mode}`)
  return opened.repository
}

beforeEach(() => {
  // A fresh, empty IndexedDB per test.
  globalThis.indexedDB = new IDBFactory()
})

describe('IndexedDB repository (ADR-011, ADR-018, security-and-recovery.md)', () => {
  it('stores and reloads projects, custom levels, references, progress and meta (PROG-05)', async () => {
    const repo = await writable()
    await repo.putProject(project('Garten'))
    await repo.putLevel({ ...L01, id: 'custom-1' })
    await repo.putReference({ levelId: 'custom-1', automaton: project('x').automaton })
    await repo.putProgress({
      levelId: L01.id,
      levelRevision: 1,
      status: 'completed',
      completedAt: '2026-11-25T10:00:00.000Z',
    })
    await repo.putProgress({ levelId: L01.id, levelRevision: 2, status: 'inProgress' })
    await repo.setMeta('lastBackupAt', '2026-11-25T11:00:00.000Z')
    repo.close()

    const reopened = await openRepository()
    expect(reopened.mode).toBe('writable')
    if (reopened.mode !== 'writable') return
    const { data } = reopened
    expect(data.projects.map((p) => p.title)).toEqual(['Garten'])
    expect(data.levels.map((l) => l.id)).toEqual(['custom-1'])
    expect(data.references.map((r) => r.levelId)).toEqual(['custom-1'])
    expect(data.progress.map((p) => `${p.levelId}@${String(p.levelRevision)}:${p.status}`)).toEqual([
      `${L01.id}@1:completed`,
      `${L01.id}@2:inProgress`,
    ])
    expect(data.meta.lastBackupAt).toBe('2026-11-25T11:00:00.000Z')
    expect(data.quarantine).toEqual([])
    reopened.repository.close()
  })

  it('keeps at most five versions, recorded at most every two minutes', async () => {
    const c = clock()
    const repo = await writable(c.now)
    await repo.putProject(project('v1'))
    await repo.putProject(project('v1b')) // within the interval: no new version
    for (let i = 2; i <= 7; i++) {
      c.advance(VERSION_INTERVAL_MS)
      await repo.putProject(project(`v${String(i)}`))
    }
    const versions = await repo.versions('project', 'project-1')
    expect(versions).toHaveLength(VERSIONS_KEPT)
    expect(versions.map((v) => (v.document as ProjectDocument).title)).toEqual(['v7', 'v6', 'v5', 'v4', 'v3'])
    await repo.deleteProject('project-1')
    expect(await repo.versions('project', 'project-1')).toEqual([])
    repo.close()
  })

  it('moves invalid records into the quarantine instead of deleting them', async () => {
    const repo = await writable()
    repo.close()
    // Simulate a damaged record written outside the app.
    const raw = await openDB(DB_NAME, DB_VERSION)
    await raw.put('levels', { ...L01, id: 'custom-broken', revision: 0 })
    await raw.put('progress', { levelId: 'x', levelRevision: 1, status: 'done' })
    await raw.put('levels', { ...L01, id: 'custom-ok' })
    raw.close()

    const opened = await openRepository()
    if (opened.mode !== 'writable') throw new Error(opened.mode)
    expect(opened.data.levels.map((l) => l.id)).toEqual(['custom-ok'])
    expect(opened.data.quarantine.map((q) => q.store).sort()).toEqual(['levels', 'progress'])
    expect(opened.data.quarantine[0]?.diagnostics[0]?.code).toBe('SCHEMA_VIOLATION')
    opened.repository.close()

    // The app starts normally next time; the quarantine survives until it is cleared.
    const again = await openRepository()
    if (again.mode !== 'writable') throw new Error(again.mode)
    expect(again.data.quarantine).toHaveLength(2)
    await again.repository.clearQuarantine()
    again.repository.close()
    const cleared = await openRepository()
    expect(cleared.mode === 'writable' && cleared.data.quarantine).toEqual([])
  })

  // The quarantine cannot be written, e.g. because the storage quota is used up: the browser either
  // throws at once or fails the request later, which aborts the transaction.
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called below with the store as `this`
  const originalAdd = IDBObjectStore.prototype.add
  function throwsAtOnce(): never {
    throw new DOMException('quota used up', 'QuotaExceededError')
  }
  function failsTheRequest(this: IDBObjectStore, value: unknown): IDBRequest<IDBValidKey> {
    // A key that is already taken makes the request fail asynchronously (ConstraintError).
    return originalAdd.call(this, { ...(value as object), id: 1 })
  }

  it.each([
    ['throws at once', throwsAtOnce],
    ['fails the request', failsTheRequest],
  ] as const)(
    'never loses an invalid record when writing the quarantine %s (ADR-064)',
    async (_name, failure) => {
      const repo = await writable()
      await repo.quarantine('levels', { id: 'older' }, [])
      repo.close()
      const raw = await openDB(DB_NAME, DB_VERSION)
      await raw.put('levels', { ...L01, id: 'custom-broken', revision: 0 })
      raw.close()

      const spy = vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(failure)
      try {
        expect((await openRepository()).mode).toBe('unavailable')
      } finally {
        spy.mockRestore()
      }

      // The record was neither kept in the quarantine nor deleted: the next start moves it.
      const opened = await openRepository()
      if (opened.mode !== 'writable') throw new Error(opened.mode)
      expect(opened.data.quarantine.map((q) => (q.value as { id: string }).id)).toEqual([
        'older',
        'custom-broken',
      ])
      opened.repository.close()
    },
  )

  it('opens a database from a newer app version read-only, with its data (ADR-026)', async () => {
    const repo = await writable()
    await repo.putProject(project('Aus der Zukunft'))
    repo.close()
    const newer = await openDB(DB_NAME, DB_VERSION + 1, {
      upgrade(db) {
        db.createObjectStore('somethingNew')
      },
    })
    newer.close()

    const opened = await openRepository()
    expect(opened.mode).toBe('readOnly')
    if (opened.mode !== 'readOnly') return
    expect(opened.databaseVersion).toBe(DB_VERSION + 1)
    expect(opened.data.projects.map((p) => p.title)).toEqual(['Aus der Zukunft'])
  })

  it('only reports invalid records of a newer database and writes nothing (ADR-026, ADR-064)', async () => {
    const repo = await writable()
    repo.close()
    const raw = await openDB(DB_NAME, DB_VERSION)
    await raw.put('levels', { ...L01, id: 'custom-broken', revision: 0 })
    await raw.put('levels', { ...L01, id: 'custom-ok' })
    raw.close()
    const newer = await openDB(DB_NAME, DB_VERSION + 1, {
      upgrade(db) {
        db.createObjectStore('somethingNew')
      },
    })
    newer.close()

    const opened = await openRepository()
    if (opened.mode !== 'readOnly') throw new Error(opened.mode)
    expect(opened.data.levels.map((l) => l.id)).toEqual(['custom-ok'])
    expect(opened.data.quarantine.map((q) => [q.store, (q.value as { id: string }).id])).toEqual([
      ['levels', 'custom-broken'],
    ])
    // The damaged record stays where it is, and the quarantine store stays empty.
    const after = await openDB(DB_NAME)
    expect(await after.get('levels', 'custom-broken')).toBeDefined()
    expect(await after.count('quarantine')).toBe(0)
    after.close()
  })

  it('deletes custom levels, references and progress records it was asked to delete', async () => {
    const repo = await writable()
    await repo.putLevel({ ...L01, id: 'custom-a' })
    await repo.putReference({ levelId: 'custom-a', automaton: project('x').automaton })
    await repo.putProgress({ levelId: 'custom-a', levelRevision: 1, status: 'completed' })
    await repo.putProgress({ levelId: 'custom-a', levelRevision: 2, status: 'inProgress' })
    await repo.deleteLevel('custom-a')
    await repo.deleteReference('custom-a')
    await repo.deleteProgress('custom-a', 1)
    const data = await repo.load()
    expect(data.levels).toEqual([])
    expect(data.references).toEqual([])
    expect(data.progress.map((p) => p.levelRevision)).toEqual([2])
    repo.close()
  })

  it('reports IndexedDB as unavailable instead of failing', async () => {
    const original = globalThis.indexedDB
    // @ts-expect-error simulating a browser without IndexedDB
    delete globalThis.indexedDB
    try {
      expect((await openRepository()).mode).toBe('unavailable')
    } finally {
      globalThis.indexedDB = original
    }
  })
})
