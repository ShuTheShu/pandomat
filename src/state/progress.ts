// Local learning progress (PD-004, ADR-018): one entry per (levelId, levelRevision).
// Stored in IndexedDB through persistence-sync.ts.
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

/** Combines two records of the same key without ever losing a completion (backup import). */
export function mergeProgress(a: ProgressEntry | undefined, b: ProgressEntry): ProgressEntry {
  if (a === undefined) return b
  if (a.status === 'completed') return a
  return b.status === 'completed' ? b : a
}

export interface ProgressActions {
  /** Work has begun (program edited, tests run); never downgrades `completed`. */
  markStarted(levelId: string, revision: number): void
  /** All required test worlds passed for exactly this revision. */
  markCompleted(levelId: string, revision: number): void
  /** Merges an imported record (never loses a completion); returns whether anything changed. */
  merge(entry: ProgressEntry): boolean
  /** "Lernpfad zurücksetzen" (PD-014): forgets every entry of this profile. */
  reset(): void
  /** "Level neu beginnen" (ADR-043): forgets the entries of one level, every revision. */
  forget(levelId: string): void
}

export type ProgressStore = ProgressState & ProgressActions

export function createProgressStore(
  now: () => string = () => new Date().toISOString(),
  initial: readonly ProgressEntry[] = [],
) {
  const entries = Object.fromEntries(initial.map((e) => [progressKey(e.levelId, e.levelRevision), e]))
  return createStore<ProgressStore>()((set, get) => ({
    entries,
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
    merge: (entry) => {
      const key = progressKey(entry.levelId, entry.levelRevision)
      const local = get().entries[key]
      const merged = mergeProgress(local, entry)
      if (merged === local) return false
      set({ entries: { ...get().entries, [key]: merged } })
      return true
    },
    reset: () => {
      set({ entries: {} })
    },
    forget: (levelId) => {
      const kept = Object.entries(get().entries).filter(([, e]) => e.levelId !== levelId)
      if (kept.length !== Object.keys(get().entries).length) set({ entries: Object.fromEntries(kept) })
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
