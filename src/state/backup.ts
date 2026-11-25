// Full local backup (`.pgbackup.json`, ADR-018): own projects, custom levels with their reference
// solutions and all progress. A backup is not a level pack.
import type { BackupDocument, ProgressRecord } from '../persistence/documents'
import type { LevelLibraryStore } from './level-library'
import type { ProgressStore } from './progress'
import type { ProjectLibraryStore } from './projects'

export interface BackupSources {
  readonly library: LevelLibraryStore
  readonly projects: ProjectLibraryStore
  readonly progress: ProgressStore
}

export function createBackup(sources: BackupSources, createdAt: string, appVersion?: string): BackupDocument {
  const { library, projects, progress } = sources
  const progressRecords: ProgressRecord[] = Object.values(progress.entries).map((e) => ({ ...e }))
  return {
    format: 'panda-garden-backup',
    schemaVersion: 1,
    createdAt,
    ...(appVersion === undefined ? {} : { appVersion }),
    projects: Object.values(projects.projects),
    customLevels: library.custom,
    referenceSolutions: Object.entries(library.references).map(([levelId, automaton]) => ({
      levelId,
      automaton,
    })),
    progress: progressRecords,
  }
}
