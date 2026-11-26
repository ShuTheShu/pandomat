// Exchange and storage documents (level-and-project-model.md §1 and §8, fixtures/schemas/*).
// Worlds, levels and automata reuse the core types; these wrap them for files and storage.
import type { AcceptorStage, Automaton, Level, Word, WordSymbol, World } from '../core/types'

export interface LevelRef {
  readonly id: string
  readonly revision: number
}

/** `.pgworld.json` */
export interface WorldFile {
  readonly format: 'panda-garden-world'
  readonly schemaVersion: 1
  readonly title?: string
  readonly world: World
}

export interface GraphNodePosition {
  readonly x: number
  readonly y: number
}

/**
 * `.pgproject.json` and the stored working state: a sandbox project has a world, a level project
 * references its level. The graph layout is UI data and never part of the automaton (ADR-022).
 */
export interface ProjectDocument {
  readonly format: 'panda-garden-project'
  readonly schemaVersion: 1
  readonly id: string
  readonly title: string
  readonly updatedAt?: string
  readonly level?: LevelRef
  readonly world?: World
  /** Sandbox acceptor projects (PD-012): the word to try replaces the world. */
  readonly acceptor?: {
    readonly alphabet: readonly WordSymbol[]
    readonly stage: AcceptorStage
    readonly word: Word
  }
  readonly automaton: Automaton
  /** „Baue weiter“ level projects: the start program the learner began with (ADR-097). */
  readonly start?: Automaton
  /** „Was passiert?“ level projects: the learner's answers by question id (ADR-098). */
  readonly answers?: Readonly<Record<string, string>>
  readonly editor?: {
    readonly graph?: { readonly nodes?: Readonly<Record<string, GraphNodePosition>> }
  }
}

/** `.pgpack.json` – an ordered collection of levels without learning results (PROG-08). */
export interface PackDocument {
  readonly format: 'panda-garden-pack'
  readonly schemaVersion: 1
  readonly id: string
  readonly title: string
  readonly description?: string
  readonly levels: readonly Level[]
}

export interface ProgressRecord {
  readonly levelId: string
  readonly levelRevision: number
  readonly status: 'notStarted' | 'inProgress' | 'completed'
  readonly updatedAt?: string
  readonly completedAt?: string
}

export interface ReferenceSolution {
  readonly levelId: string
  readonly automaton: Automaton
}

/** `.pgbackup.json` – projects, custom levels, reference solutions and progress; not a level pack. */
export interface BackupDocument {
  readonly format: 'panda-garden-backup'
  readonly schemaVersion: 1
  readonly createdAt: string
  readonly appVersion?: string
  readonly projects: readonly ProjectDocument[]
  readonly customLevels: readonly Level[]
  readonly referenceSolutions?: readonly ReferenceSolution[]
  readonly progress: readonly ProgressRecord[]
}

export type DocumentKind = 'world' | 'level' | 'project' | 'pack' | 'backup'

export interface DocumentByKind {
  readonly world: WorldFile
  readonly level: Level
  readonly project: ProjectDocument
  readonly pack: PackDocument
  readonly backup: BackupDocument
}

export type AnyDocument = {
  readonly [K in DocumentKind]: { readonly kind: K; readonly document: DocumentByKind[K] }
}[DocumentKind]

/** `format` value per kind; used to detect the kind of an imported file. */
export const FORMATS = {
  world: 'panda-garden-world',
  level: 'panda-garden-level',
  project: 'panda-garden-project',
  pack: 'panda-garden-pack',
  backup: 'panda-garden-backup',
} as const satisfies Record<DocumentKind, string>

/** Highest schema version this app reads per kind; higher versions are rejected (ADR-021). */
export const SCHEMA_VERSIONS = {
  world: 1,
  level: 1,
  project: 1,
  pack: 1,
  backup: 1,
} as const satisfies Record<DocumentKind, number>

/** File name suffix per kind (level-and-project-model.md §8). */
export const FILE_SUFFIXES = {
  world: '.pgworld.json',
  level: '.pglevel.json',
  project: '.pgproject.json',
  pack: '.pgpack.json',
  backup: '.pgbackup.json',
} as const satisfies Record<DocumentKind, string>
