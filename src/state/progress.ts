// Local learning progress (PD-004, ADR-018): one entry per (levelId, levelRevision).
// Persistence in IndexedDB follows in M6; until then progress lives in memory.
import { createStore } from 'zustand/vanilla'

export type ProgressStatus = 'notStarted' | 'inProgress' | 'completed'

export interface ProgressEntry {
  readonly levelId: string
  readonly levelRevision: number
  readonly status: Exclude<ProgressStatus, 'notStarted'>
  readonly updatedAt: string
  readonly completedAt?: string
}

export interface ProgressState {
  readonly entries: Readonly<Record<string, ProgressEntry>>
}

export const progressKey = (levelId: string, revision: number): string => `${levelId}@${String(revision)}`

export function statusOf(s: ProgressState, levelId: string, revision: number): ProgressStatus {
  return s.entries[progressKey(levelId, revision)]?.status ?? 'notStarted'
}

export function hasRecord(s: ProgressState, levelId: string, revision: number): boolean {
  return s.entries[progressKey(levelId, revision)] !== undefined
}

/** An earlier revision was completed but this one is not: "Neue Version verfügbar – erneut lösen". */
export function newVersionAvailable(s: ProgressState, levelId: string, revision: number): boolean {
  if (statusOf(s, levelId, revision) === 'completed') return false
  return Object.values(s.entries).some(
    (e) => e.levelId === levelId && e.levelRevision < revision && e.status === 'completed',
  )
}

export interface ProgressActions {
  /** Work has begun (program edited, tests run); never downgrades `completed`. */
  markStarted(levelId: string, revision: number): void
  /** All required test worlds passed for exactly this revision. */
  markCompleted(levelId: string, revision: number): void
}

export type ProgressStore = ProgressState & ProgressActions

export function createProgressStore(now: () => string = () => new Date().toISOString()) {
  return createStore<ProgressStore>()((set, get) => ({
    entries: {},
    markStarted: (levelId, revision) => {
      if (hasRecord(get(), levelId, revision)) return
      const entry: ProgressEntry = {
        levelId,
        levelRevision: revision,
        status: 'inProgress',
        updatedAt: now(),
      }
      set({ entries: { ...get().entries, [progressKey(levelId, revision)]: entry } })
    },
    markCompleted: (levelId, revision) => {
      if (statusOf(get(), levelId, revision) === 'completed') return
      const time = now()
      const entry: ProgressEntry = {
        levelId,
        levelRevision: revision,
        status: 'completed',
        updatedAt: time,
        completedAt: time,
      }
      set({ entries: { ...get().entries, [progressKey(levelId, revision)]: entry } })
    },
  }))
}
