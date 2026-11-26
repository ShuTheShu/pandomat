// Connects the in-memory stores to the IndexedDB repository: every changed or removed document is
// queued on the storage controller (autosave), nothing is written for unchanged documents.
import type { StoreApi } from 'zustand/vanilla'
import type { Automaton, Level } from '../core/types'
import type { Repository } from '../persistence/database'
import type { ProgressRecord, ProjectDocument } from '../persistence/documents'
import type { LevelLibraryStore } from './level-library'
import type { ProgressStore } from './progress'
import type { ProjectLibraryStore } from './projects'
import type { StorageController } from './storage'

export const META_KEYS = {
  lastBackupAt: 'lastBackupAt',
  activeSandboxId: 'activeSandboxId',
  dataNoticeDismissed: 'dataNoticeDismissed',
  persistenceRequestedAt: 'persistenceRequestedAt',
} as const

export interface SyncedStores {
  readonly progress: StoreApi<ProgressStore>
  readonly library: StoreApi<LevelLibraryStore>
  readonly projects: StoreApi<ProjectLibraryStore>
}

/** Calls `changed` for new or replaced values and `removed` for keys that disappeared. */
function diff<T>(
  next: Readonly<Record<string, T>>,
  previous: Readonly<Record<string, T>>,
  changed: (key: string, value: T) => void,
  removed: (key: string) => void,
): void {
  if (next === previous) return
  for (const [key, value] of Object.entries(next)) if (previous[key] !== value) changed(key, value)
  for (const key of Object.keys(previous)) if (!(key in next)) removed(key)
}

const byId = (levels: readonly Level[]): Record<string, Level> =>
  Object.fromEntries(levels.map((l) => [l.id, l]))

/** Subscribes the stores to the repository; returns a function that disconnects them. */
export function connectPersistence(
  stores: SyncedStores,
  repository: Repository,
  storage: StorageController,
): () => void {
  const unsubscribers = [
    stores.progress.subscribe((state, previous) => {
      diff(
        state.entries,
        previous.entries,
        (key, entry) => {
          const record: ProgressRecord = { ...entry }
          storage.schedule(`progress:${key}`, () => repository.putProgress(record))
        },
        // Only "Lernpfad zurücksetzen" removes progress entries (PD-014).
        (key) => {
          const old = previous.entries[key]
          if (old !== undefined)
            storage.schedule(`progress:${key}`, () =>
              repository.deleteProgress(old.levelId, old.levelRevision),
            )
        },
      )
    }),
    stores.library.subscribe((state, previous) => {
      diff<Level>(
        byId(state.custom),
        byId(previous.custom),
        (id, level) => {
          storage.schedule(`level:${id}`, () => repository.putLevel(level))
        },
        (id) => {
          storage.schedule(`level:${id}`, () => repository.deleteLevel(id))
        },
      )
      diff<Automaton>(
        state.references,
        previous.references,
        (levelId, automaton) => {
          storage.schedule(`reference:${levelId}`, () => repository.putReference({ levelId, automaton }))
        },
        (levelId) => {
          storage.schedule(`reference:${levelId}`, () => repository.deleteReference(levelId))
        },
      )
    }),
    stores.projects.subscribe((state, previous) => {
      diff<ProjectDocument>(
        state.projects,
        previous.projects,
        (id, project) => {
          storage.schedule(`project:${id}`, () => repository.putProject(project))
        },
        (id) => {
          storage.schedule(`project:${id}`, () => repository.deleteProject(id))
        },
      )
      if (state.activeSandboxId !== previous.activeSandboxId) {
        const value = state.activeSandboxId
        storage.schedule(`meta:${META_KEYS.activeSandboxId}`, () =>
          repository.setMeta(META_KEYS.activeSandboxId, value ?? null),
        )
      }
    }),
    storage.store.subscribe((state, previous) => {
      if (state.lastBackupAt !== previous.lastBackupAt && state.lastBackupAt !== undefined) {
        const value = state.lastBackupAt
        storage.schedule(`meta:${META_KEYS.lastBackupAt}`, () =>
          repository.setMeta(META_KEYS.lastBackupAt, value),
        )
      }
      if (state.dataNoticeDismissed && !previous.dataNoticeDismissed)
        storage.schedule(`meta:${META_KEYS.dataNoticeDismissed}`, () =>
          repository.setMeta(META_KEYS.dataNoticeDismissed, true),
        )
    }),
  ]
  return () => {
    for (const unsubscribe of unsubscribers) unsubscribe()
  }
}
