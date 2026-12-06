// Project library (level-and-project-model.md §1): sandbox projects with their own world and level
// projects holding the learner's program for one level. Projects never change built-in levels.
import { createStore } from 'zustand/vanilla'
import type { AcceptorContext } from '../core/acceptor'
import type { Automaton, World } from '../core/types'
import type { LevelRef, ProjectDocument } from '../persistence/documents'
import { createDocumentHistory } from './document-history'
import {
  currentProgram,
  initialProgramEditorState,
  type ProgramDocument,
  type ProgramEditorState,
} from './program-editor'
import { randomId } from '../platform/ids'

/** Random id for new documents (also outside secure contexts, see platform/ids.ts). */
export { randomId }

export interface ProjectLibraryState {
  readonly projects: Readonly<Record<string, ProjectDocument>>
  /** The sandbox project shown under "Sandbox". */
  readonly activeSandboxId: string | undefined
}

export interface ProjectLibraryActions {
  upsert(project: ProjectDocument): void
  remove(id: string): void
  rename(id: string, title: string): void
  setActiveSandbox(id: string | undefined): void
}

export type ProjectLibraryStore = ProjectLibraryState & ProjectLibraryActions

export const newProjectId = (): string => `project-${randomId()}`

export function createProjectLibrary(
  initial: { readonly projects?: readonly ProjectDocument[]; readonly activeSandboxId?: string } = {},
  now: () => string = () => new Date().toISOString(),
) {
  const projects = Object.fromEntries((initial.projects ?? []).map((p) => [p.id, p]))
  const active = initial.activeSandboxId
  return createStore<ProjectLibraryStore>()((set, get) => ({
    projects,
    activeSandboxId: active !== undefined && isSandboxProject(projects[active]) ? active : undefined,
    upsert: (project) => {
      set({ projects: { ...get().projects, [project.id]: { ...project, updatedAt: now() } } })
    },
    remove: (id) => {
      const rest = Object.fromEntries(Object.entries(get().projects).filter(([key]) => key !== id))
      set({
        projects: rest,
        activeSandboxId: get().activeSandboxId === id ? undefined : get().activeSandboxId,
      })
    },
    rename: (id, title) => {
      const project = get().projects[id]
      const trimmed = title.trim().slice(0, 80)
      if (project === undefined || trimmed === '' || trimmed === project.title) return
      set({ projects: { ...get().projects, [id]: { ...project, title: trimmed, updatedAt: now() } } })
    },
    setActiveSandbox: (id) => {
      set({ activeSandboxId: id })
    },
  }))
}

/** Sandbox projects have a world, or (acceptors, PD-012) a word to try; level projects have neither. */
export function isSandboxProject(project: ProjectDocument | undefined): boolean {
  return project !== undefined && (project.world !== undefined || project.acceptor !== undefined)
}

const byUpdate = (a: ProjectDocument, b: ProjectDocument): number =>
  (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')

/** Newest first; used by the project page. */
export function sortedProjects(s: ProjectLibraryState): ProjectDocument[] {
  return Object.values(s.projects).sort(byUpdate)
}

/** The learner's working state for a level, whatever revision it was saved for. */
export function levelProjectFor(s: ProjectLibraryState, levelId: string): ProjectDocument | undefined {
  return Object.values(s.projects)
    .filter((p) => p.level?.id === levelId)
    .sort(byUpdate)[0]
}

/** The program a new sandbox project starts with ("Zustand 1", no rules). */
export function emptyProgram(): ProgramDocument {
  return currentProgram(initialProgramEditorState())
}

export function programFromProject(project: ProjectDocument): ProgramDocument {
  return {
    automaton: project.automaton,
    layout: project.editor?.graph?.nodes ?? {},
    ...(project.pattern === undefined ? {} : { pattern: project.pattern }),
  }
}

export function programEditorStateFrom(
  program: ProgramDocument,
  acceptor?: AcceptorContext,
): ProgramEditorState {
  return {
    history: createDocumentHistory(program),
    selection: undefined,
    rejection: undefined,
    ...(acceptor === undefined ? {} : { acceptor }),
  }
}

export function projectDocument(fields: {
  readonly id: string
  readonly title: string
  readonly program: ProgramDocument
  readonly world?: World
  readonly level?: LevelRef
  readonly acceptor?: ProjectDocument['acceptor']
  /** „Baue weiter“: the start snapshot (ADR-097). */
  readonly start?: Automaton
  /** „Was passiert?“: the answers (ADR-098). */
  readonly answers?: Readonly<Record<string, string>>
  /** „Lauf finden“: the words with a found run (PD-079). */
  readonly foundRuns?: readonly string[]
}): ProjectDocument {
  const automaton: Automaton = fields.program.automaton
  const nodes = fields.program.layout
  return {
    format: 'pandomat-project',
    schemaVersion: 1,
    id: fields.id,
    title: fields.title,
    ...(fields.level === undefined ? {} : { level: fields.level }),
    ...(fields.world === undefined ? {} : { world: fields.world }),
    ...(fields.acceptor === undefined ? {} : { acceptor: fields.acceptor }),
    automaton,
    ...(fields.program.pattern === undefined ? {} : { pattern: fields.program.pattern }),
    ...(fields.start === undefined ? {} : { start: fields.start }),
    ...(fields.answers === undefined || Object.keys(fields.answers).length === 0
      ? {}
      : { answers: fields.answers }),
    ...(fields.foundRuns === undefined || fields.foundRuns.length === 0
      ? {}
      : { foundRuns: fields.foundRuns }),
    ...(Object.keys(nodes).length === 0 ? {} : { editor: { graph: { nodes } } }),
  }
}
