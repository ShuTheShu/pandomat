// Live workspaces: the active sandbox project and one session per level. Every change of a world or
// program is written back to the project library, which the autosave persists.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { stageOfTrap } from '../core/acceptor'
import { isAcceptor } from '../core/automaton'
import { blockAutomaton, parsePatternText } from '../core/pattern'
import { levelMode, type Automaton, type Level } from '../core/types'
import { t } from '../i18n'
import { checkLevel } from '../simulation/level-checker'
import { automatonKey, createLevelSession, type LevelSession, type StartSource } from './level-session'
import { findLevel, type LevelLibraryStore } from './level-library'
import { bedContext, createBedStore, DEFAULT_BED, PATTERN_BED } from './bed'
import {
  createProgramEditorStore,
  currentProgram,
  initialProgramEditorState,
  patternProgram,
} from './program-editor'
import type { ProgressStore } from './progress'
import {
  emptyProgram,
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

/** The kinds of sandbox projects: a program with a garden, an acceptor, a pattern (PD-081). */
export type SandboxKind = 'mealy' | 'acceptor' | 'pattern'

export interface Workspace {
  /** The sandbox shown under "Sandbox"; replaced when another project is opened. */
  readonly sandbox: StoreApi<SandboxWorkspace>
  openSandboxProject(id: string): void
  /** Starts an empty sandbox project (saved on its first change); returns its id. */
  newSandboxProject(kind?: SandboxKind): string
  /**
   * „Automat bauen“ (PD-081, concept §4.4): the block automaton of the sandbox pattern as a new
   * acceptor project with jumps, opened at once; its id, or undefined while the pattern does not parse.
   */
  automatonFromPattern(): string | undefined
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
  /**
   * „Mit dem Beispielprogramm neu beginnen“ (ADR-097): a „Baue weiter“ level starts again from its
   * own example program instead of the learner's program of the previous level.
   */
  restartWithExample(levelId: string): void
}

export interface WorkspaceDeps {
  readonly library: StoreApi<LevelLibraryStore>
  readonly progress: StoreApi<ProgressStore>
  readonly projects: StoreApi<ProjectLibraryStore>
}

/** Everything about a level that shapes its session: kind of task, given programs, locks, limits. */
function taskShape(level: Level): string {
  return JSON.stringify([
    level.task,
    level.start,
    level.locks,
    level.maxStates,
    level.offerSplit,
    level.allowedSensors,
  ])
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
  function buildSandbox(id: string, kind: SandboxKind = 'mealy'): SandboxWorkspace {
    disconnectSandbox()
    const stored = projects.getState().projects[id]
    const newBed = kind === 'acceptor' ? DEFAULT_BED : kind === 'pattern' ? PATTERN_BED : undefined
    const bedState = stored?.acceptor ?? (stored === undefined ? newBed : undefined)
    const bed = bedState === undefined ? undefined : createBedStore(bedState)
    const newProgram = (context: ReturnType<typeof bedContext>) =>
      kind === 'pattern'
        ? programEditorStateFrom(patternProgram('', context), context)
        : initialProgramEditorState(context)
    const sandbox =
      bed !== undefined
        ? createSandbox(
            createWorldEditorStore(),
            createProgramEditorStore(
              stored === undefined
                ? newProgram(bedContext(bed.getState()))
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
            : {
                acceptor: {
                  alphabet: b.alphabet,
                  stage: b.stage,
                  word: b.word,
                  ...(b.nondeterminism === undefined ? {} : { nondeterminism: b.nondeterminism }),
                },
              }),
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

  /** Writes the level project; fields not given keep their saved value. */
  function writeLevelProject(
    levelId: string,
    level: Level,
    fields: {
      readonly program?: ReturnType<typeof currentProgram>
      readonly start?: Automaton
      readonly answers?: Readonly<Record<string, string>>
      readonly foundRuns?: readonly string[]
    },
  ): void {
    const existing = levelProjectFor(projects.getState(), levelId)
    const id = existing?.id ?? newProjectId()
    sessionProjects.set(levelId, id)
    const start = fields.start ?? existing?.start
    // Answers and found runs belong to one revision of the level (PD-079, ADR-138): a new revision,
    // whose questions or table may have changed, starts empty.
    const sameRevision = existing?.level?.revision === level.revision
    const answers = fields.answers ?? (sameRevision ? existing.answers : undefined)
    const foundRuns = fields.foundRuns ?? (sameRevision ? existing.foundRuns : undefined)
    const open = sessions.get(levelId)
    const program =
      fields.program ??
      (existing !== undefined
        ? programFromProject(existing)
        : open !== undefined
          ? currentProgram(open.program.getState())
          : { automaton: start ?? emptyProgram().automaton, layout: {} })
    projects.getState().upsert(
      projectDocument({
        id,
        title: existing?.title ?? level.metadata.title,
        program,
        level: { id: level.id, revision: level.revision },
        ...(start === undefined ? {} : { start }),
        ...(answers === undefined ? {} : { answers }),
        ...(foundRuns === undefined ? {} : { foundRuns }),
      }),
    )
  }

  function saveLevelProgram(levelId: string) {
    return (program: ReturnType<typeof currentProgram>, level: Level) => {
      writeLevelProject(levelId, level, { program })
    }
  }

  /**
   * The start program of a „Baue weiter“ level (ADR-097): the saved snapshot; else the learner's
   * program of the previous level if it passes there today; else the level's example program.
   */
  function resolveStart(level: Level): { start: Automaton; source: StartSource } | undefined {
    const start = level.start
    if (start?.purpose !== 'continue' || start.fromLevel === undefined) return undefined
    const saved = levelProjectFor(projects.getState(), level.id)?.start
    const previous = levelProjectFor(projects.getState(), start.fromLevel)
    if (saved !== undefined) {
      // A snapshot equal to the example counts as the example, unless it is the learner's own
      // program of the previous level: then it was taken over, on every visit alike.
      const isExample = automatonKey(saved) === automatonKey(start.automaton)
      const own = previous !== undefined && automatonKey(previous.automaton) === automatonKey(saved)
      return { start: saved, source: isExample && !own ? 'example' : 'previous' }
    }
    const previousLevel = findLevel(library.getState(), start.fromLevel)?.level
    if (previousLevel !== undefined && previous !== undefined) {
      const sameKind = (levelMode(level) === 'acceptor') === isAcceptor(previous.automaton)
      const check = sameKind
        ? checkLevel(
            previousLevel,
            previous.automaton,
            previous.start === undefined ? {} : { start: previous.start },
          )
        : undefined
      if (check?.ok === true && check.check.completed) {
        // Saved at once, so a later change of the previous level does not change this start.
        writeLevelProject(level.id, level, {
          start: previous.automaton,
          program: { automaton: previous.automaton, layout: {} },
        })
        return { start: previous.automaton, source: 'previous' }
      }
    }
    return { start: start.automaton, source: 'example' }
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
    automatonFromPattern: () => {
      const { sandbox } = sandboxStore.getState()
      const bed = sandbox.bed?.getState()
      const pattern = currentProgram(sandbox.program.getState()).pattern
      if (bed === undefined || pattern === undefined) return undefined
      const parsed = parsePatternText(pattern, bed.alphabet)
      if (!parsed.ok) return undefined
      const id = newProjectId()
      projects.getState().upsert(
        projectDocument({
          id,
          title: t('pattern.sandbox.builtTitle', { pattern }),
          program: { automaton: blockAutomaton(parsed.node), layout: {} },
          acceptor: {
            alphabet: bed.alphabet,
            stage: stageOfTrap('optional'),
            word: bed.word,
            nondeterminism: 'jumps',
          },
        }),
      )
      workspace.openSandboxProject(id)
      return id
    },
    levelSession: (levelId) => {
      let session = sessions.get(levelId)
      if (session === undefined) {
        const level = findLevel(library.getState(), levelId)?.level
        const resolved = level === undefined ? undefined : resolveStart(level)
        const stored = levelProjectFor(projects.getState(), levelId)
        if (stored !== undefined) sessionProjects.set(levelId, stored.id)
        session = createLevelSession(levelId, library, progress, {
          ...(stored === undefined ? {} : { initialProgram: programFromProject(stored) }),
          ...(stored?.answers === undefined || stored.level?.revision !== level?.revision
            ? {}
            : { initialAnswers: stored.answers }),
          ...(stored?.foundRuns === undefined || stored.level?.revision !== level?.revision
            ? {}
            : { initialFoundRuns: stored.foundRuns }),
          ...(resolved === undefined ? {} : { start: resolved.start, startSource: resolved.source }),
          onProgramChange: saveLevelProgram(levelId),
          onAnswersChange: (answers, current) => {
            writeLevelProject(levelId, current, { answers })
          },
          onFoundRunsChange: (foundRuns, current) => {
            writeLevelProject(levelId, current, { foundRuns })
          },
        })
        sessions.set(levelId, session)
      }
      return session
    },
    dropAllLevelSessions: () => {
      for (const levelId of [...sessions.keys()]) workspace.dropLevelSession(levelId)
    },
    dropLevelSession: (levelId) => {
      sessions.get(levelId)?.dispose()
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
    restartWithExample: (levelId) => {
      const level = findLevel(library.getState(), levelId)?.level
      const example = level?.start?.automaton
      if (level === undefined || example === undefined) return
      for (const project of Object.values(projects.getState().projects))
        if (project.level?.id === levelId) projects.getState().remove(project.id)
      workspace.dropLevelSession(levelId)
      writeLevelProject(levelId, level, { start: example, program: { automaton: example, layout: {} } })
      sessionProjects.delete(levelId)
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

  // A new kind of task, start program, locks or questions need a new session (read-only, locks,
  // start program): an open one is dropped and built again on the next visit (PD-034).
  library.subscribe((state, previous) => {
    for (const levelId of [...sessions.keys()]) {
      const before = findLevel(previous, levelId)?.level
      const after = findLevel(state, levelId)?.level
      if (
        before !== after &&
        (after === undefined || before === undefined || taskShape(before) !== taskShape(after))
      )
        workspace.dropLevelSession(levelId)
    }
  })

  // A removed project must not be written back by a still-open editor.
  projects.subscribe((state, previous) => {
    for (const id of Object.keys(previous.projects)) if (!(id in state.projects)) workspace.reloadProject(id)
  })
  return workspace
}
