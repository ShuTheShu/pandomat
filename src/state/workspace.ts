// Live workspaces: the active sandbox project and one session per level. Every change of a world or
// program is written back to the project library, which the autosave persists.
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Level } from '../core/types'
import { t } from '../i18n'
import { createLevelSession, type LevelSession } from './level-session'
import type { LevelLibraryStore } from './level-library'
import { bedContext, createBedStore, DEFAULT_BED } from './bed'
import { createProgramEditorStore, currentProgram, initialProgramEditorState } from './program-editor'
import type { ProgressStore } from './progress'
import {
  isSandboxProject,
  levelProjectFor,
  newProjectId,
  programEditorStateFrom,
  programFromProject,
  projectDocument,
  type ProjectLibraryStore,
} from './projects'
import { createSandbox, type Sandbox } from './sandbox'
import { createWorldEditorStore, currentWorld, initialWorldEditorState } from './world-editor'

export interface SandboxWorkspace {
  readonly projectId: string
  readonly sandbox: Sandbox
}

export interface Workspace {
  /** The sandbox shown under "Sandbox"; replaced when another project is opened. */
  readonly sandbox: StoreApi<SandboxWorkspace>
  openSandboxProject(id: string): void
  /** Starts an empty sandbox project (saved on its first change); returns its id. */
  newSandboxProject(kind?: 'mealy' | 'acceptor'): string
  levelSession(levelId: string): LevelSession
  dropLevelSession(levelId: string): void
  /** Forgets every level session (programs, results, debugger), e.g. after "Lernpfad zurücksetzen". */
  dropAllLevelSessions(): void
  /** Re-reads a project after it was replaced (restore, import) so no stale editor writes it back. */
  reloadProject(id: string): void
  /**
   * "Level neu beginnen" (ADR-043): one level as if it was never opened. Its program (with
   * versions), its progress and its session (results, revealed hints, guide) are gone.
   */
  resetLevel(levelId: string): void
  /**
   * "Nochmal allein versuchen" (ADR-048): an empty program and a fresh session for the level, but
   * the level stays completed.
   */
  retryLevel(levelId: string): void
}

export interface WorkspaceDeps {
  readonly library: StoreApi<LevelLibraryStore>
  readonly progress: StoreApi<ProgressStore>
  readonly projects: StoreApi<ProjectLibraryStore>
}

export function createWorkspace(deps: WorkspaceDeps): Workspace {
  const { library, progress, projects } = deps
  const sessions = new Map<string, LevelSession>()
  /** Level id -> id of the project its session writes to. */
  const sessionProjects = new Map<string, string>()
  let disconnectSandbox: () => void = () => undefined

  function sandboxTitle(): string {
    const count = Object.values(projects.getState().projects).filter(isSandboxProject).length
    return t('projects.newSandboxTitle', { n: count + 1 })
  }

  /** Builds a sandbox for a project id (stored or new) and saves it on every change. */
  function buildSandbox(id: string, kind: 'mealy' | 'acceptor' = 'mealy'): SandboxWorkspace {
    disconnectSandbox()
    const stored = projects.getState().projects[id]
    const bedState =
      stored?.acceptor ?? (stored === undefined && kind === 'acceptor' ? DEFAULT_BED : undefined)
    const bed = bedState === undefined ? undefined : createBedStore(bedState)
    const sandbox =
      bed !== undefined
        ? createSandbox(
            createWorldEditorStore(),
            createProgramEditorStore(
              stored === undefined
                ? initialProgramEditorState(bedContext(bed.getState()))
                : programEditorStateFrom(programFromProject(stored), bedContext(bed.getState())),
            ),
            bed,
          )
        : stored?.world === undefined
          ? createSandbox()
          : createSandbox(
              createWorldEditorStore(initialWorldEditorState(stored.world)),
              createProgramEditorStore(programEditorStateFrom(programFromProject(stored))),
            )
    const save = () => {
      const existing = projects.getState().projects[id]
      const b = bed?.getState()
      projects.getState().upsert(
        projectDocument({
          id,
          title: existing?.title ?? sandboxTitle(),
          program: currentProgram(sandbox.program.getState()),
          ...(b === undefined
            ? { world: currentWorld(sandbox.world.getState()) }
            : { acceptor: { alphabet: b.alphabet, stage: b.stage, word: b.word } }),
        }),
      )
      if (projects.getState().activeSandboxId !== id) projects.getState().setActiveSandbox(id)
    }
    const offBed = bed?.subscribe(save) ?? (() => undefined)
    const offProgram = sandbox.program.subscribe((s, p) => {
      if (currentProgram(s) !== currentProgram(p)) save()
    })
    const offWorld = sandbox.world.subscribe((s, p) => {
      if (currentWorld(s) !== currentWorld(p)) save()
    })
    disconnectSandbox = () => {
      offProgram()
      offWorld()
      offBed()
      sandbox.simulation.getState().reset()
    }
    return { projectId: id, sandbox }
  }

  const sandboxStore = createStore<SandboxWorkspace>()(() =>
    buildSandbox(projects.getState().activeSandboxId ?? newProjectId()),
  )

  function saveLevelProgram(levelId: string) {
    return (program: ReturnType<typeof currentProgram>, level: Level) => {
      const existing = levelProjectFor(projects.getState(), levelId)
      const id = existing?.id ?? newProjectId()
      sessionProjects.set(levelId, id)
      projects.getState().upsert(
        projectDocument({
          id,
          title: existing?.title ?? level.metadata.title,
          program,
          level: { id: level.id, revision: level.revision },
        }),
      )
    }
  }

  const workspace: Workspace = {
    sandbox: sandboxStore,
    openSandboxProject: (id) => {
      if (!isSandboxProject(projects.getState().projects[id])) throw new Error(`not a sandbox project: ${id}`)
      projects.getState().setActiveSandbox(id)
      sandboxStore.setState(buildSandbox(id), true)
    },
    newSandboxProject: (kind = 'mealy') => {
      const id = newProjectId()
      sandboxStore.setState(buildSandbox(id, kind), true)
      return id
    },
    levelSession: (levelId) => {
      let session = sessions.get(levelId)
      if (session === undefined) {
        const stored = levelProjectFor(projects.getState(), levelId)
        if (stored !== undefined) sessionProjects.set(levelId, stored.id)
        session = createLevelSession(levelId, library, progress, {
          ...(stored === undefined ? {} : { initialProgram: programFromProject(stored) }),
          onProgramChange: saveLevelProgram(levelId),
        })
        sessions.set(levelId, session)
      }
      return session
    },
    dropAllLevelSessions: () => {
      for (const levelId of [...sessions.keys()]) workspace.dropLevelSession(levelId)
    },
    dropLevelSession: (levelId) => {
      sessions.get(levelId)?.simulation.getState().reset()
      sessions.delete(levelId)
      sessionProjects.delete(levelId)
    },
    resetLevel: (levelId) => {
      for (const project of Object.values(projects.getState().projects))
        if (project.level?.id === levelId) projects.getState().remove(project.id)
      progress.getState().forget(levelId)
      workspace.dropLevelSession(levelId)
    },
    retryLevel: (levelId) => {
      for (const project of Object.values(projects.getState().projects))
        if (project.level?.id === levelId) projects.getState().remove(project.id)
      workspace.dropLevelSession(levelId)
    },
    reloadProject: (id) => {
      if (sandboxStore.getState().projectId === id) {
        if (!isSandboxProject(projects.getState().projects[id])) workspace.newSandboxProject()
        else sandboxStore.setState(buildSandbox(id), true)
      }
      for (const [levelId, projectId] of [...sessionProjects])
        if (projectId === id) workspace.dropLevelSession(levelId)
    },
  }

  // A removed project must not be written back by a still-open editor.
  projects.subscribe((state, previous) => {
    for (const id of Object.keys(previous.projects)) if (!(id in state.projects)) workspace.reloadProject(id)
  })
  return workspace
}
