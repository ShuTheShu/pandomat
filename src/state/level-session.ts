// Working on one level in learn mode: program, selected test world, debugger on that world,
// "Alle Welten testen" and hints (PD-002, PD-004, level-and-project-model.md §3).
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Diagnostic } from '../core/diagnostics'
import type { Automaton, Level, TestCase } from '../core/types'
import { checkLevel, type LevelCheckResult } from '../simulation/level-checker'
import { findLevel, type LevelLibraryStore } from './level-library'
import { createProgramEditorStore, currentAutomaton, type ProgramEditorStore } from './program-editor'
import type { ProgressStore } from './progress'
import { createSimulationStore, type SimulationStore } from './simulation'

export interface TestRun {
  /** Results belong to exactly this automaton object and level revision. */
  readonly automaton: Automaton
  readonly levelRevision: number
  readonly check: LevelCheckResult
}

export interface LevelSessionState {
  readonly selectedTestCaseId: string
  readonly results: TestRun | undefined
  /** Validation errors that prevented "Alle Welten testen". */
  readonly testErrors: readonly Diagnostic[]
  readonly hintsShown: number
}

export interface LevelSessionActions {
  selectTestCase(id: string): void
  testAll(): void
  revealHint(): void
}

export type LevelSessionStore = LevelSessionState & LevelSessionActions

export interface LevelSession {
  readonly levelId: string
  readonly program: StoreApi<ProgramEditorStore>
  readonly simulation: StoreApi<SimulationStore>
  readonly session: StoreApi<LevelSessionStore>
}

/** Results are valid only for the current automaton and level revision. */
export function resultsCurrent(results: TestRun | undefined, automaton: Automaton, level: Level): boolean {
  return results?.automaton === automaton && results.levelRevision === level.revision
}

export function selectedTestCase(level: Level, id: string): TestCase {
  const tc =
    level.testCases.find((x) => x.id === id) ??
    level.testCases.find((x) => x.role === 'main') ??
    level.testCases[0]
  if (tc === undefined) throw new Error(`level ${level.id} has no test worlds`)
  return tc
}

export function createLevelSession(
  levelId: string,
  library: StoreApi<LevelLibraryStore>,
  progress: StoreApi<ProgressStore>,
): LevelSession {
  const level = (): Level => {
    const entry = findLevel(library.getState(), levelId)
    if (entry === undefined) throw new Error(`level session: unknown level ${levelId}`)
    return entry.level
  }
  const program = createProgramEditorStore()
  const started = () => {
    progress.getState().markStarted(levelId, level().revision)
  }

  const session = createStore<LevelSessionStore>()((set, get) => ({
    selectedTestCaseId: selectedTestCase(level(), 'main').id,
    results: undefined,
    testErrors: [],
    hintsShown: 0,
    selectTestCase: (id) => {
      if (id === get().selectedTestCaseId) return
      set({ selectedTestCaseId: selectedTestCase(level(), id).id })
      simulation.getState().reset()
    },
    testAll: () => {
      started()
      const automaton = currentAutomaton(program.getState())
      const current = level()
      const result = checkLevel(current, automaton)
      if (!result.ok) {
        set({ testErrors: result.errors, results: undefined })
        return
      }
      set({ testErrors: [], results: { automaton, levelRevision: current.revision, check: result.check } })
      if (result.check.completed) progress.getState().markCompleted(levelId, current.revision)
    },
    revealHint: () => {
      set({ hintsShown: Math.min(get().hintsShown + 1, level().hints?.length ?? 0) })
    },
  }))

  const testCase = () => selectedTestCase(level(), session.getState().selectedTestCaseId)
  const simulation = createSimulationStore({
    world: () => testCase().world,
    automaton: () => currentAutomaton(program.getState()),
    maxSteps: () => testCase().maxSteps,
  })

  program.subscribe((state, previous) => {
    if (currentAutomaton(state) !== currentAutomaton(previous)) {
      started()
      simulation.getState().markStale()
    }
  })
  simulation.subscribe((state, previous) => {
    if (state.run !== undefined && previous.run === undefined) started()
  })
  // A changed custom level (new revision or edited test worlds) invalidates a running simulation.
  library.subscribe((state, previous) => {
    if (findLevel(state, levelId)?.level !== findLevel(previous, levelId)?.level)
      simulation.getState().markStale()
  })
  return { levelId, program, simulation, session }
}
