// Local library in IndexedDB (ADR-011, ADR-018, ADR-026, security-and-recovery.md): one object
// store per record kind, one transaction per document, the last versions of projects and custom
// levels, a quarantine for records that fail validation, and a read-only mode when the database
// was written by a newer app version.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Diagnostic } from '../core/diagnostics'
import type { Level } from '../core/types'
import type { ProgressRecord, ProjectDocument, ReferenceSolution } from './documents'
import { readValue } from './import'

export const DB_NAME = 'pandomat'
/** Version 1 of the database layout; a later version must add a backup before migrating (ADR-032). */
export const DB_VERSION = 1
/** Versions kept per project and custom level ("Frühere Version wiederherstellen"). */
export const VERSIONS_KEPT = 5
/** A new version is recorded at most this often while a document is being edited. */
export const VERSION_INTERVAL_MS = 2 * 60 * 1000

export type VersionedKind = 'project' | 'level'

export interface StoredVersion {
  readonly id?: number
  /** `project:<id>` or `level:<id>` */
  readonly documentKey: string
  readonly savedAt: string
  readonly document: ProjectDocument | Level
}

export interface QuarantineEntry {
  readonly id?: number
  readonly store: string
  readonly value: unknown
  readonly diagnostics: readonly Diagnostic[]
  readonly quarantinedAt: string
}

interface PandomatDB extends DBSchema {
  projects: { key: string; value: ProjectDocument }
  levels: { key: string; value: Level }
  references: { key: string; value: ReferenceSolution }
  progress: { key: [string, number]; value: ProgressRecord }
  versions: { key: number; value: StoredVersion; indexes: { byDocument: string } }
  quarantine: { key: number; value: QuarantineEntry }
  meta: { key: string; value: unknown }
}

const DATA_STORES = ['projects', 'levels', 'references', 'progress'] as const

export interface LoadedData {
  readonly projects: readonly ProjectDocument[]
  readonly levels: readonly Level[]
  readonly references: readonly ReferenceSolution[]
  readonly progress: readonly ProgressRecord[]
  readonly meta: Readonly<Record<string, unknown>>
  readonly quarantine: readonly QuarantineEntry[]
}

export interface Repository {
  load(): Promise<LoadedData>
  putProject(project: ProjectDocument): Promise<void>
  deleteProject(id: string): Promise<void>
  putLevel(level: Level): Promise<void>
  deleteLevel(id: string): Promise<void>
  putReference(reference: ReferenceSolution): Promise<void>
  deleteReference(levelId: string): Promise<void>
  putProgress(record: ProgressRecord): Promise<void>
  deleteProgress(levelId: string, levelRevision: number): Promise<void>
  setMeta(key: string, value: unknown): Promise<void>
  versions(kind: VersionedKind, id: string): Promise<StoredVersion[]>
  /** Moves a record that cannot be used into the quarantine (e.g. a custom level with a built-in id). */
  quarantine(store: string, value: unknown, diagnostics: readonly Diagnostic[]): Promise<void>
  clearQuarantine(): Promise<void>
  close(): void
}

export type OpenResult =
  | { readonly mode: 'writable'; readonly repository: Repository; readonly data: LoadedData }
  | { readonly mode: 'readOnly'; readonly data: LoadedData; readonly databaseVersion: number }
  | { readonly mode: 'unavailable'; readonly reason: string }

export interface OpenOptions {
  readonly name?: string
  readonly now?: () => string
}

/** Validates one stored record; standalone references and progress use the backup schema. */
function validateRecord(store: string, value: unknown): readonly Diagnostic[] {
  const backup = (part: Record<string, unknown>) => ({
    format: 'pandomat-backup',
    schemaVersion: 1,
    createdAt: '2000-01-01T00:00:00Z',
    projects: [],
    customLevels: [],
    progress: [],
    ...part,
  })
  const candidate =
    store === 'projects' || store === 'levels'
      ? value
      : store === 'references'
        ? backup({ referenceSolutions: [value] })
        : backup({ progress: [value] })
  const expected = store === 'projects' ? 'project' : store === 'levels' ? 'level' : 'backup'
  const result = readValue(candidate, { expected: [expected], mode: 'stored' })
  return result.ok ? [] : result.diagnostics
}

type AnyDB = IDBPDatabase<PandomatDB>
type DataStore = (typeof DATA_STORES)[number]

/**
 * Moves the invalid records of one store into the quarantine. Keeping and deleting a record happen
 * in one transaction (ADR-064): if the quarantine cannot be written (quota, damaged store), the
 * whole transaction is aborted and the record stays where it was.
 */
async function quarantineInvalid(
  db: AnyDB,
  store: DataStore,
  now: () => string,
  valid: unknown[],
): Promise<void> {
  const tx = db.transaction([store, 'quarantine'], 'readwrite')
  try {
    let cursor = await tx.objectStore(store).openCursor()
    while (cursor !== null) {
      const diagnostics = validateRecord(store, cursor.value)
      if (diagnostics.length === 0) valid.push(cursor.value)
      else {
        await tx
          .objectStore('quarantine')
          .add({ store, value: cursor.value, diagnostics, quarantinedAt: now() })
        await cursor.delete()
      }
      cursor = await cursor.continue()
    }
    await tx.done
  } catch (e) {
    // A request that failed has aborted the transaction already; a thrown error has not.
    try {
      tx.abort()
    } catch {
      // Already aborted or finished: nothing was committed by this function.
    }
    await tx.done.catch(() => undefined)
    throw e
  }
}

/** Reads every data store; invalid records are moved to the quarantine (writable) or skipped. */
async function readAll(db: AnyDB, now: () => string, writable: boolean): Promise<LoadedData> {
  const valid: Record<DataStore, unknown[]> = {
    projects: [],
    levels: [],
    references: [],
    progress: [],
  }
  const quarantine: QuarantineEntry[] = []
  for (const store of DATA_STORES) {
    if (!db.objectStoreNames.contains(store)) continue
    if (writable) {
      await quarantineInvalid(db, store, now, valid[store])
      continue
    }
    // Read-only (a newer database): invalid records are only reported, nothing is written.
    const tx = db.transaction(store, 'readonly')
    let cursor = await tx.store.openCursor()
    while (cursor !== null) {
      const diagnostics = validateRecord(store, cursor.value)
      if (diagnostics.length === 0) valid[store].push(cursor.value)
      else quarantine.push({ store, value: cursor.value, diagnostics, quarantinedAt: now() })
      cursor = await cursor.continue()
    }
    await tx.done
  }
  const meta: Record<string, unknown> = {}
  if (db.objectStoreNames.contains('meta')) {
    const tx = db.transaction('meta', 'readonly')
    let cursor = await tx.store.openCursor()
    while (cursor !== null) {
      meta[cursor.key] = cursor.value
      cursor = await cursor.continue()
    }
  }
  const stored = db.objectStoreNames.contains('quarantine') ? await db.getAll('quarantine') : []
  return {
    projects: valid.projects as ProjectDocument[],
    levels: valid.levels as Level[],
    references: valid.references as ReferenceSolution[],
    progress: valid.progress as ProgressRecord[],
    meta,
    quarantine: writable ? stored : [...stored, ...quarantine],
  }
}

function createRepository(db: AnyDB, now: () => string): Repository {
  async function putVersioned(kind: VersionedKind, document: ProjectDocument | Level): Promise<void> {
    const store = kind === 'project' ? 'projects' : 'levels'
    const documentKey = `${kind}:${document.id}`
    const tx = db.transaction([store, 'versions'], 'readwrite')
    if (kind === 'project') await tx.objectStore('projects').put(document as ProjectDocument)
    else await tx.objectStore('levels').put(document as Level)
    const versions = tx.objectStore('versions')
    const existing = await versions.index('byDocument').getAll(documentKey)
    const latest = existing.at(-1)
    const time = now()
    if (latest === undefined || Date.parse(time) - Date.parse(latest.savedAt) >= VERSION_INTERVAL_MS) {
      await versions.add({ documentKey, savedAt: time, document })
      for (const old of [...existing, { id: undefined }].slice(0, -VERSIONS_KEPT))
        if (old.id !== undefined) await versions.delete(old.id)
    }
    await tx.done
  }

  async function deleteVersioned(kind: VersionedKind, id: string): Promise<void> {
    const store = kind === 'project' ? 'projects' : 'levels'
    const tx = db.transaction([store, 'versions'], 'readwrite')
    await tx.objectStore(store).delete(id)
    const versions = tx.objectStore('versions')
    for (const key of await versions.index('byDocument').getAllKeys(`${kind}:${id}`))
      await versions.delete(key)
    await tx.done
  }

  return {
    load: () => readAll(db, now, true),
    putProject: (project) => putVersioned('project', project),
    deleteProject: (id) => deleteVersioned('project', id),
    putLevel: (level) => putVersioned('level', level),
    deleteLevel: (id) => deleteVersioned('level', id),
    putReference: async (reference) => {
      await db.put('references', reference)
    },
    deleteReference: (levelId) => db.delete('references', levelId),
    putProgress: async (record) => {
      await db.put('progress', record)
    },
    deleteProgress: (levelId, levelRevision) => db.delete('progress', [levelId, levelRevision]),
    setMeta: async (key, value) => {
      await db.put('meta', value, key)
    },
    versions: async (kind, id) => {
      const all = await db.getAllFromIndex('versions', 'byDocument', `${kind}:${id}`)
      return all.reverse()
    },
    quarantine: async (store, value, diagnostics) => {
      await db.add('quarantine', { store, value, diagnostics, quarantinedAt: now() })
    },
    clearQuarantine: () => db.clear('quarantine'),
    close: () => {
      db.close()
    },
  }
}

const reasonOf = (e: unknown): string => (e instanceof Error ? e.message : String(e))

function isVersionError(e: unknown): boolean {
  return typeof e === 'object' && e !== null && 'name' in e && e.name === 'VersionError'
}

/**
 * Opens (and creates or migrates) the database before the workspaces render (ADR-026). A newer
 * database is opened read-only so its data can still be shown and exported.
 */
export async function openRepository(options: OpenOptions = {}): Promise<OpenResult> {
  const name = options.name ?? DB_NAME
  const now = options.now ?? (() => new Date().toISOString())
  if (typeof indexedDB === 'undefined') return { mode: 'unavailable', reason: 'IndexedDB fehlt' }
  let db: AnyDB
  try {
    db = await openDB<PandomatDB>(name, DB_VERSION, {
      upgrade(database, oldVersion) {
        if (oldVersion < 1) {
          database.createObjectStore('projects', { keyPath: 'id' })
          database.createObjectStore('levels', { keyPath: 'id' })
          database.createObjectStore('references', { keyPath: 'levelId' })
          database.createObjectStore('progress', { keyPath: ['levelId', 'levelRevision'] })
          database
            .createObjectStore('versions', { keyPath: 'id', autoIncrement: true })
            .createIndex('byDocument', 'documentKey')
          database.createObjectStore('quarantine', { keyPath: 'id', autoIncrement: true })
          database.createObjectStore('meta')
        }
      },
    })
  } catch (e) {
    if (!isVersionError(e)) return { mode: 'unavailable', reason: reasonOf(e) }
    const newer = (await openDB(name)) as unknown as AnyDB
    try {
      return { mode: 'readOnly', databaseVersion: newer.version, data: await readAll(newer, now, false) }
    } finally {
      newer.close()
    }
  }
  const repository = createRepository(db, now)
  try {
    return { mode: 'writable', repository, data: await repository.load() }
  } catch (e) {
    // The stored data stays untouched (see quarantineInvalid); the app runs in memory and says so.
    db.close()
    return { mode: 'unavailable', reason: reasonOf(e) }
  }
}
