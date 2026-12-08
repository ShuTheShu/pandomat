// Exchange and storage documents (level-and-project-model.md §1 and §8, fixtures/schemas/*).
// Worlds, levels and automata reuse the core types; these wrap them for files and storage.
import type { AcceptorStage, Automaton, Level, Nondeterminism, Word, WordSymbol, World } from '../core/types'

export interface LevelRef {
  readonly id: string
  readonly revision: number
}

/** `.pmworld.json` */
export interface WorldFile {
  readonly format: 'pandomat-world'
  readonly schemaVersion: 1
  readonly title?: string
  readonly world: World
}

export interface GraphNodePosition {
  readonly x: number
  readonly y: number
}

/**
 * `.pmproject.json` and the stored working state: a sandbox project has a world, a level project
 * references its level. The graph layout is UI data and never part of the automaton (ADR-022).
 */
export interface ProjectDocument {
  readonly format: 'pandomat-project'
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
    /** Several next states or jumps (PD-079); missing: a DFA. */
    readonly nondeterminism?: Nondeterminism
    readonly word: Word
  }
  readonly automaton: Automaton
  /** „Muster schreiben“ level projects (PD-081): the learner's pattern; `automaton` is derived from it. */
  readonly pattern?: string
  /** „Baue weiter“ level projects: the start program the learner began with (ADR-097). */
  readonly start?: Automaton
  /** „Was passiert?“ level projects: the learner's answers by question id (ADR-098). */
  readonly answers?: Readonly<Record<string, string>>
  /**
   * „Lauf finden“ level projects before PD-097: the words with a found run to Ja (PD-079). Read but
   * no longer written; the runs are now `answers`, and the levels got a new revision.
   */
  readonly foundRuns?: readonly string[]
  readonly editor?: {
    readonly graph?: { readonly nodes?: Readonly<Record<string, GraphNodePosition>> }
  }
}

/** `.pmpack.json` – an ordered collection of levels without learning results (PROG-08). */
export interface PackDocument {
  readonly format: 'pandomat-pack'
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

/** `.pmbackup.json` – projects, custom levels, reference solutions and progress; not a level pack. */
export interface BackupDocument {
  readonly format: 'pandomat-backup'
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
  world: 'pandomat-world',
  level: 'pandomat-level',
  project: 'pandomat-project',
  pack: 'pandomat-pack',
  backup: 'pandomat-backup',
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
  world: '.pmworld.json',
  level: '.pmlevel.json',
  project: '.pmproject.json',
  pack: '.pmpack.json',
  backup: '.pmbackup.json',
} as const satisfies Record<DocumentKind, string>
