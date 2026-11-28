// Autosave (security-and-recovery.md "Datenverlust und Wiederherstellung", ADR-026): changes are
// queued per document, written 1 s after the last change and immediately when the app is hidden.
// Each document is written in its own transaction; a failed write is kept and retried.
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { QuarantineEntry } from '../persistence/database'

/**
 * `writable`: IndexedDB in use. `readOnly`: the database belongs to a newer app version.
 * `unavailable`: the browser offers no IndexedDB. `memory`: tests and tools without storage.
 */
export type StorageMode = 'writable' | 'readOnly' | 'unavailable' | 'memory'
export type SaveStatus = 'saved' | 'pending' | 'saving' | 'error'

export interface StorageState {
  readonly mode: StorageMode
  readonly status: SaveStatus
  readonly lastSavedAt: string | undefined
  readonly lastBackupAt: string | undefined
  /** Result of navigator.storage.persist(); undefined while unknown or unsupported. */
  readonly persisted: boolean | undefined
  readonly quarantine: readonly QuarantineEntry[]
  readonly databaseVersion: number | undefined
  readonly dataNoticeDismissed: boolean
}

export type Write = () => Promise<void>

export interface StorageController {
  readonly store: StoreApi<StorageState>
  /** Queues a write; a later write with the same key replaces it. */
  schedule(key: string, write: Write): void
  /**
   * Writes everything queued now (app hidden, before an update reload, before export). Resolves
   * `false` while a write failed: its change exists only in memory, so the app must not reload.
   */
  flush(): Promise<boolean>
}

export interface StorageControllerOptions {
  readonly mode: StorageMode
  readonly initial?: Partial<StorageState>
  readonly debounceMs?: number
  readonly now?: () => string
  /** Asked once after the first successful write (ADR-026). */
  readonly requestPersistence?: () => Promise<boolean | undefined>
  readonly onPersistenceRequested?: () => void
}

export function createStorageController(options: StorageControllerOptions): StorageController {
  const now = options.now ?? (() => new Date().toISOString())
  const debounceMs = options.debounceMs ?? 1000
  const store = createStore<StorageState>()(() => ({
    mode: options.mode,
    status: 'saved',
    lastSavedAt: undefined,
    lastBackupAt: undefined,
    persisted: undefined,
    quarantine: [],
    databaseVersion: undefined,
    dataNoticeDismissed: false,
    ...options.initial,
  }))
  const queue = new Map<string, Write>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<void> = Promise.resolve()
  let persistenceAsked = options.requestPersistence === undefined

  /** True when every queued write succeeded. */
  async function writeQueued(): Promise<boolean> {
    if (queue.size === 0) return true
    const batch = [...queue.entries()]
    queue.clear()
    store.setState({ status: 'saving' })
    const failed: [string, Write][] = []
    for (const [key, write] of batch) {
      try {
        await write()
      } catch (e) {
        // The header shows the failure; the console keeps the cause (quota, closed database …).
        console.error('Pandomat: saving failed', key, e)
        failed.push([key, write])
      }
    }
    for (const [key, write] of failed) if (!queue.has(key)) queue.set(key, write)
    if (failed.length > 0) {
      store.setState({ status: 'error' })
      return false
    }
    store.setState({ status: queue.size > 0 ? 'pending' : 'saved', lastSavedAt: now() })
    if (!persistenceAsked && options.requestPersistence !== undefined) {
      persistenceAsked = true
      // Never awaited: Firefox asks the user, and an unanswered prompt must not block saving or export.
      void options.requestPersistence().then((persisted) => {
        store.setState({ persisted })
      })
      options.onPersistenceRequested?.()
    }
    return true
  }

  /** One batch after the other, so a write never overtakes an older one of the same document. */
  function serialized(task: () => Promise<boolean>): Promise<boolean> {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    const done = running.then(task)
    running = done.then(
      () => undefined,
      () => undefined,
    )
    return done
  }

  /** Explicit flush: also writes what was changed while it was writing, until nothing is left. */
  async function drain(): Promise<boolean> {
    while (queue.size > 0) if (!(await writeQueued())) return false
    return true
  }

  const flush = (): Promise<boolean> => serialized(drain)

  return {
    store,
    schedule: (key, write) => {
      if (options.mode !== 'writable') return
      queue.set(key, write)
      if (store.getState().status !== 'saving') store.setState({ status: 'pending' })
      if (timer !== undefined) clearTimeout(timer)
      // The debounced write takes one batch; changes made meanwhile wait for their own debounce.
      timer = setTimeout(() => {
        void serialized(writeQueued)
      }, debounceMs)
    },
    flush,
  }
}
