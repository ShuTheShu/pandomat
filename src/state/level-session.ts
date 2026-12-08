// Working on one level in learn mode: program, selected test world, debugger on that world,
// "Alle Gärten testen" and hints (PD-002, PD-004, level-and-project-model.md §3).
import { createStore, type StoreApi } from 'zustand/vanilla'
import { canonicalAutomaton, canonicalJson } from '../core/canonical'
import { readWord } from '../core/acceptor'
import {
  followColumnsOf,
  followDone,
  followOpenCell,
  followOpenWord,
  followProgress,
  toggledSet,
} from '../core/follow-run'
import { stateTable, tableProgress } from '../core/state-table'
import type { Diagnostic } from '../core/diagnostics'
import {
  acceptorContextOf,
  levelRequirements,
  programRulesOf,
  testCasesOf,
  wordTestCase,
} from '../core/level'
import { LIMITS } from '../core/limits'
import { t } from '../i18n'
import {
  levelMode,
  taskType,
  type ActionId,
  type Automaton,
  type Level,
  type Question,
  type SensorId,
  type TestCase,
  type Word,
} from '../core/types'
import {
  checkDistinguish,
  distinguishPrograms,
  verdictOn,
  type DistinguishAnswer,
  type DistinguishResult,
} from '../simulation/distinguish'

/** For the UI, which must not import the simulation layer (ADR-019). */
export { distinguishPrograms, verdictOn }
import { checkQuestion, type QuestionResult } from '../simulation/prediction'
import {
  checkDirectAttempt,
  checkLevel,
  checkTestCase,
  checkWord,
  openCasesOf,
  type LevelCheckResult,
  type TestCaseResult,
} from '../simulation/level-checker'
import { isTerminal, runViewOf } from '../simulation/run'
import { allRunKeys, triedRunKey, triedRunOf } from './runs'
import { stuckHelp, type HelpTopic } from '../core/help'
import { sensorsAvailableAt } from './learn-path'
import { findLevel, type LevelLibraryStore } from './level-library'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
  currentProgram,
  patternProgram,
  programBlocked,
  type ProgramDocument,
  type ProgramEditorStore,
} from './program-editor'
import { programEditorStateFrom } from './projects'
import type { ProgressStore } from './progress'
import { createSimulationStore, type SimulationStore } from './simulation'

export interface TestRun {
  /** Results belong to exactly this program (semantic form, ADR-020) and level revision. */
  readonly automatonKey: string
  readonly levelRevision: number
  readonly check: LevelCheckResult
}

/** Result of one test world for one program (semantic form) and level revision. */
export type { TestCaseResult }

export interface WorldResult {
  readonly automatonKey: string
  readonly levelRevision: number
  readonly result: TestCaseResult
}

export interface LevelSessionState {
  readonly selectedTestCaseId: string
  readonly results: TestRun | undefined
  /** Latest result per test world: from "Diesen Garten testen", any run that ends, or "Alle Gärten testen". */
  readonly worldResults: Readonly<Record<string, WorldResult>>
  /** Validation errors that prevented "Alle Gärten testen". */
  readonly testErrors: readonly Diagnostic[]
  readonly hintsShown: number
  /** Acceptor levels: the learner's own word ("Eigenes Wort testen"); never counts for completion. */
  readonly customWord: Word | undefined
  /** Step-by-step guide (PD-013): confirmed info steps. */
  readonly guideConfirmed: readonly number[]
  /** "Hilfe" (ADR-047): open or closed, and the question chosen in it. */
  readonly helpOpen: boolean
  readonly helpTopic: HelpTopic | undefined
  /**
   * „Anleitung ausblenden“ (ADR-102): the learner hid the step-by-step card of a guide level and
   * tries alone; „Anleitung zeigen“ brings it back. Only for this visit, like `helpOpen`.
   */
  readonly guideHidden: boolean
  /** Demo or "Ich komme gar nicht weiter" in this visit (ADR-048): much help encourages trying alone. */
  readonly strongHelp: number
  /** „Was passiert?“ (ADR-098): the learner's answers by question id. */
  readonly answers: Readonly<Record<string, string>>
  /**
   * The question being answered (ADR-104): its world is shown, and a tap on that world answers it
   * when it asks for a cell.
   */
  readonly questionId: string | undefined
  /** Results of the last „Prüfen“; a result disappears as soon as its answer changes. */
  readonly checked: Readonly<Record<string, QuestionResult>>
  /** „Ich weiß es nicht – zeig es mir“ was used in this visit (ADR-104: once for the whole card). */
  readonly revealed: boolean
  /** „Prüfen“ was pressed once in this visit: from then on the runs of the given program are shown. */
  readonly answersChecked: boolean
  /** „Gleich oder verschieden?“ (ADR-099): which acceptor the world shows, and the last answer. */
  readonly distinguishSide: 0 | 1
  readonly distinguishResult:
    { readonly answer: DistinguishAnswer; readonly result: DistinguishResult } | undefined
  /** „Baue weiter“ (ADR-097): where the start program came from. */
  readonly startSource: StartSource | undefined
  /** „Lauf finden“ (PD-079): the words for which the learner chose a run to Ja in this visit. */
  readonly foundRuns: readonly string[]
  /**
   * „Finde alle Läufe“ (PD-088): per word, the runs played so far in this visit (`triedRunKey`). A
   * word goes into `foundRuns` once every run of it is here.
   */
  readonly playedRuns: Readonly<Record<string, readonly string[]>>
  /**
   * „Zustandstabelle“ (PD-083): the answers as they were at the last „Prüfen“. The rows shown and the
   * marks follow them, so a cell changed since then counts as not checked.
   */
  readonly tableChecked: Readonly<Record<string, string>>
  /**
   * „Mitlaufen“ (PD-085): the answers as they were at the last „Prüfen“; the columns confirmed and
   * the debugger follow them.
   */
  readonly followChecked: Readonly<Record<string, string>>
  /** „Mitlaufen“: the arrows of the open column are lit in the graph (a hint, until the next „Prüfen“). */
  readonly followHint: boolean
}

/** `previous`: the learner's own program of the previous level; `example`: the level's program. */
export type StartSource = 'previous' | 'example'

/** Id of the learner's own word among the test worlds of an acceptor level. */
export const CUSTOM_WORD_ID = 'eigenes-wort'

export interface LevelSessionActions {
  selectTestCase(id: string): void
  /** "Diesen Garten testen": restarts the debugger run on the selected world and plays it animated. */
  testSelected(): void
  /** Checks every world headless; runs by itself once the chosen world passed (PD-051). */
  testAll(): void
  /** Direct-control levels (ADR-035): "Fertig" ends the attempt on the selected world. */
  finishDirect(): void
  revealHint(): void
  /** Acceptor levels: selects the learner's own word for the debugger. */
  tryWord(word: Word): void
  confirmGuideStep(index: number): void
  /**
   * Opens "Hilfe", with a question when given. The first "Gib mir einen Tipp" reveals the first hint;
   * "Ich komme gar nicht weiter" without a guide reveals every hint up to the most concrete one.
   */
  askHelp(topic?: HelpTopic, options?: { readonly count?: boolean }): void
  closeHelp(): void
  /** Guide levels (ADR-102): hides or shows the step-by-step card; the guide stays in „Hilfe“. */
  hideGuide(): void
  showGuide(): void
  /** The demo of this level started (it runs in a session of its own). */
  noteDemo(): void
  setAnswer(questionId: string, answer: string): void
  selectQuestion(questionId: string): void
  /**
   * „Prüfen“ (ADR-104): checks every answer at once, but only once every question has one; then
   * plays the run of the shown world.
   */
  checkAnswers(): void
  /**
   * „Zustandstabelle“ (PD-083): checks every cell filled in; new rows appear for the sets the correct
   * cells reach, and a complete table completes the level.
   */
  checkTable(): void
  /**
   * „Mitlaufen“ (PD-085): checks the open column (or the end) of the shown word; the debugger then
   * stands at the last right column, and every word done completes the level.
   */
  checkFollow(): void
  /** „Mitlaufen“: ticks or unticks a state in the open column of the shown word (graph or table). */
  toggleFollowState(stateId: string): void
  /** „Mitlaufen“: lights the arrows the open column follows (PD-085, „Zeig mir die Pfeile“). */
  showFollowHint(): void
  /** „Ich weiß es nicht – zeig es mir“: plays the run without answers; counts once as strong help. */
  revealRun(): void
  /** Distinguish levels: shows the run of the first or second acceptor on the current word. */
  showSide(side: 0 | 1): void
  answerDistinguish(kind: DistinguishAnswer['kind']): void
}

export type LevelSessionStore = LevelSessionState & LevelSessionActions

export interface LevelSession {
  readonly levelId: string
  readonly program: StoreApi<ProgramEditorStore>
  /** Distinguish levels: the second acceptor (read-only); `program` holds the first. */
  readonly secondProgram?: StoreApi<ProgramEditorStore>
  readonly simulation: StoreApi<SimulationStore>
  readonly session: StoreApi<LevelSessionStore>
  /**
   * Ends the session when it is dropped: stops its simulation and leaves the level library, which
   * lives as long as the app (otherwise every dropped session stayed reachable through its listener).
   */
  readonly dispose: () => void
}

const keys = new WeakMap<Automaton, string>()
/** Semantic canonical form: renaming states or moving nodes keeps results valid (ADR-020). */
export function automatonKey(automaton: Automaton): string {
  let key = keys.get(automaton)
  if (key === undefined) {
    key = canonicalJson(canonicalAutomaton(automaton, { semantic: true }))
    keys.set(automaton, key)
  }
  return key
}

/**
 * A steered action sequence as a program without sensors (ADR-035): one state per 20 actions (the
 * format limit per rule, PD-011), each with one unconditional rule. Used as the reference solution
 * of a custom direct-control level, so solvability is checked by the same engine as every other
 * level. Sequences longer than 1000 actions (50 states × 20) give an invalid program; solvability
 * then stays unconfirmed.
 */
export function actionSequenceAutomaton(actions: readonly ActionId[]): Automaton {
  const size = LIMITS.actionsPerTransitionMax
  const chunks = Array.from({ length: Math.max(1, Math.ceil(actions.length / size)) }, (_, i) =>
    actions.slice(i * size, (i + 1) * size),
  )
  return {
    startStateId: 'S1',
    states: chunks.map((_, i) => ({
      id: `S${String(i + 1)}`,
      name: t('program.partName', { n: i + 1 }),
      selectedSensors: [],
    })),
    transitions: chunks.map((chunk, i) => ({
      id: `t${String(i + 1)}`,
      from: `S${String(i + 1)}`,
      to: i === chunks.length - 1 ? 'STOP' : `S${String(i + 2)}`,
      conditions: {},
      actions: chunk,
    })),
  }
}

/** The result of a test world if it belongs to the current program and level revision. */
export function currentWorldResult(
  worldResults: LevelSessionState['worldResults'],
  testCaseId: string,
  automaton: Automaton,
  level: Level,
): TestCaseResult | undefined {
  const entry = worldResults[testCaseId]
  if (entry === undefined) return undefined
  return entry.automatonKey === automatonKey(automaton) && entry.levelRevision === level.revision
    ? entry.result
    : undefined
}

/** Results are valid only for the current program semantics and level revision. */
export function resultsCurrent(results: TestRun | undefined, automaton: Automaton, level: Level): boolean {
  return results?.automatonKey === automatonKey(automaton) && results.levelRevision === level.revision
}

/** The sensor "Bambus?" is offered once white blossoms are in play (PD-012, concept §2.4). */
export function usesWhiteBlossoms(level: Level): boolean {
  return (
    level.acceptor?.alphabet.includes('white') === true ||
    level.testCases.some((tc) => tc.world.blossoms.some((b) => b.kind === 'white'))
  )
}

export function selectedTestCase(level: Level, id: string, customWord?: Word): TestCase {
  if (id === CUSTOM_WORD_ID && customWord !== undefined && level.acceptor !== undefined) {
    return wordTestCase(CUSTOM_WORD_ID, customWord, false)
  }
  const testCases = testCasesOf(level)
  const tc = testCases.find((x) => x.id === id) ?? testCases.find((x) => x.role === 'main') ?? testCases[0]
  if (tc === undefined) throw new Error(`level ${level.id} has no test worlds`)
  return tc
}

/**
 * Every required test world passed with this program, (acceptors) no case is open, and no lock or
 * state limit is broken (PD-034).
 */
function allPassed(
  level: Level,
  automaton: Automaton,
  worldResults: LevelSessionState['worldResults'],
  start: Automaton | undefined,
): boolean {
  const passed = testCasesOf(level)
    .filter((x) => x.required)
    .every((x) => currentWorldResult(worldResults, x.id, automaton, level)?.outcome === 'pass')
  const context = acceptorContextOf(level)
  return (
    passed &&
    (context === undefined || openCasesOf(automaton, context).length === 0) &&
    levelRequirements(level, automaton, start).length === 0
  )
}

/** The questions of a predict level. */
export function questionsOf(level: Level): readonly Question[] {
  return level.task?.type === 'predict' ? level.task.questions : []
}

/** Every question of a predict level has an answer: only then is „Prüfen“ possible (ADR-104). */
export function allAnswered(level: Level, answers: LevelSessionState['answers']): boolean {
  return questionsOf(level).every((q) => (answers[q.id] ?? '').trim() !== '')
}

/** „Erst alle, dann Lauf“ (ADR-104): runs of the given program appear after „Prüfen“ or „zeig es mir“. */
export function runUnlocked(s: Pick<LevelSessionState, 'revealed' | 'answersChecked'>): boolean {
  return s.revealed || s.answersChecked
}

/**
 * The debugger of a „Was passiert?“ level is hidden until the run is unlocked (ADR-104) – unless the
 * level lets the learner try the runs while answering (`tryRuns`, PD-079).
 */
export function debuggerHidden(
  level: Level,
  s: Pick<LevelSessionState, 'questionId' | 'revealed' | 'answersChecked'> &
    Partial<Pick<LevelSessionState, 'followChecked'>>,
): boolean {
  // „Mitlaufen“ (PD-085): the debugger would show the next column; it follows the right columns only.
  if (level.task?.type === 'followRun') return !followDone(level, s.followChecked ?? {})
  return s.questionId !== undefined && !runUnlocked(s) && level.acceptor?.tryRuns !== true
}

/** While answering a `tryRuns` level, the debugger keeps the level's start view (PD-079). */
export function runViewLocked(
  level: Level,
  s: Pick<LevelSessionState, 'revealed' | 'answersChecked'>,
): boolean {
  return level.acceptor?.tryRuns === true && !runUnlocked(s)
}

/**
 * The question a tap on the shown world answers (ADR-104): the question being answered if it asks
 * for a cell of this world, otherwise the first cell question about this world.
 */
export function pickQuestion(
  level: Level,
  questionId: string | undefined,
  testCaseId: string,
): Question | undefined {
  const cellQuestions = questionsOf(level).filter((q) => q.kind === 'endCell' && q.testCaseId === testCaseId)
  return cellQuestions.find((q) => q.id === questionId) ?? cellQuestions[0]
}

/** The program a session shows when the learner has none saved (PD-034). */
function givenProgram(level: Level, start: Automaton | undefined): Automaton | undefined {
  const task = level.task
  if (
    task?.type === 'predict' ||
    task?.type === 'findRun' ||
    task?.type === 'stateTable' ||
    task?.type === 'followRun'
  )
    return task.program
  if (task?.type === 'distinguish') return task.programs[0]
  return start ?? level.start?.automaton
}

const fromAutomaton = (automaton: Automaton): ProgramDocument => ({ automaton, layout: {} })

export interface LevelSessionOptions {
  /** The learner's saved working state for this level. */
  readonly initialProgram?: ProgramDocument
  /** Called after every change of the program document (automaton or layout) for autosave. */
  readonly onProgramChange?: (program: ProgramDocument, level: Level) => void
  /** „Baue weiter“: the resolved start program (ADR-097); default: the level's own start program. */
  readonly start?: Automaton
  readonly startSource?: StartSource
  /** „Was passiert?“: saved answers, and a callback to save new ones. */
  readonly initialAnswers?: Readonly<Record<string, string>>
  readonly onAnswersChange?: (answers: Readonly<Record<string, string>>, level: Level) => void
  /** „Lauf finden“: the words found before (PD-079), and a callback to save new ones. */
  readonly initialFoundRuns?: readonly string[]
  readonly onFoundRunsChange?: (foundRuns: readonly string[], level: Level) => void
}

export function createLevelSession(
  levelId: string,
  library: StoreApi<LevelLibraryStore>,
  progress: StoreApi<ProgressStore>,
  options: LevelSessionOptions = {},
): LevelSession {
  const level = (): Level => {
    const entry = findLevel(library.getState(), levelId)
    if (entry === undefined) throw new Error(`level session: unknown level ${levelId}`)
    return entry.level
  }
  const acceptor = acceptorContextOf(level())
  const type = taskType(level())
  const build = type === 'build'
  const startAutomaton = build ? (options.start ?? level().start?.automaton) : undefined
  const given = givenProgram(level(), startAutomaton)
  // Build levels show the saved program; predict and distinguish levels always the given one.
  // „Muster schreiben“ (PD-081): the learner writes a pattern, starting with an empty one.
  const writing = build && level().acceptor?.writePattern !== undefined
  const givenDoc = writing
    ? patternProgram('', acceptor)
    : given === undefined
      ? undefined
      : fromAutomaton(given)
  const savedDoc =
    writing && options.initialProgram?.pattern === undefined ? undefined : options.initialProgram
  const initialDoc = build ? (savedDoc ?? givenDoc) : givenDoc
  const initial =
    initialDoc === undefined
      ? initialProgramEditorState(acceptor)
      : programEditorStateFrom(initialDoc, acceptor)
  const sensors = offeredSensors(sensorsAvailableAt(levelId), level().allowedSensors)
  const locks = level().locks
  const editorExtras = {
    rules: programRulesOf(level()),
    hideBlossomKind: !usesWhiteBlossoms(level()),
    ...(sensors === undefined ? {} : { availableSensors: sensors }),
    ...(build ? {} : { readOnly: true }),
    ...(startAutomaton === undefined
      ? {}
      : { start: { automaton: startAutomaton, ...(locks === undefined ? {} : { locks }) } }),
    ...(level().offerSplit === false ? { offerSplit: false } : {}),
  }
  const program = createProgramEditorStore({ ...initial, ...editorExtras })
  const task = level().task
  const secondProgram =
    task?.type === 'distinguish'
      ? createProgramEditorStore({
          ...programEditorStateFrom(fromAutomaton(task.programs[1]), acceptor),
          ...editorExtras,
        })
      : undefined
  const firstQuestion = questionsOf(level())[0]
  // „Mitlaufen“ opens on the first word that is not done yet (saved answers count as checked).
  const followFirst = type === 'followRun' ? followOpenWord(level(), options.initialAnswers ?? {}) : undefined
  const started = () => {
    progress.getState().markStarted(levelId, level().revision)
  }

  const distinguish = type === 'distinguish'
  // The table replaces the example words (PD-083): the bed shows the learner's own word.
  const ownWordOnly = distinguish || type === 'stateTable'
  const tableOf = () => {
    const current = level()
    return current.task?.type === 'stateTable' && current.acceptor !== undefined
      ? stateTable(current.task.program, current.acceptor.alphabet)
      : undefined
  }
  const session = createStore<LevelSessionStore>()((set, get) => ({
    // A distinguish level has no example words: the world shows the learner's word.
    selectedTestCaseId: ownWordOnly
      ? CUSTOM_WORD_ID
      : (firstQuestion?.testCaseId ?? followFirst ?? selectedTestCase(level(), 'main').id),
    results: undefined,
    worldResults: {},
    testErrors: [],
    hintsShown: 0,
    customWord: ownWordOnly ? [] : undefined,
    guideConfirmed: [],
    helpOpen: false,
    helpTopic: undefined,
    guideHidden: false,
    strongHelp: 0,
    answers: options.initialAnswers ?? {},
    questionId: firstQuestion?.id,
    checked: {},
    revealed: false,
    answersChecked: false,
    distinguishSide: 0,
    distinguishResult: undefined,
    startSource:
      build && level().start?.purpose === 'continue' ? (options.startSource ?? 'example') : undefined,
    foundRuns: options.initialFoundRuns ?? [],
    playedRuns: {},
    // Saved cells count as checked (they were checked before the reload, or are checked now).
    tableChecked: type === 'stateTable' ? (options.initialAnswers ?? {}) : {},
    followChecked: type === 'followRun' ? (options.initialAnswers ?? {}) : {},
    followHint: false,
    setAnswer: (questionId, answer) => {
      if (get().answers[questionId] === answer) return
      const answers = { ...get().answers, [questionId]: answer }
      // A result belongs to exactly the answer that was checked.
      const checked = Object.fromEntries(Object.entries(get().checked).filter(([id]) => id !== questionId))
      set({ answers, checked })
      options.onAnswersChange?.(answers, level())
    },
    selectQuestion: (questionId) => {
      const q = questionsOf(level()).find((x) => x.id === questionId)
      if (q === undefined) return
      set({ questionId })
      if (q.testCaseId !== undefined) get().selectTestCase(q.testCaseId)
    },
    checkAnswers: () => {
      const current = level()
      if (!allAnswered(current, get().answers)) return
      started()
      const results = questionsOf(current).map((q) => checkQuestion(current, q, get().answers[q.id]))
      set({ checked: Object.fromEntries(results.map((r) => [r.questionId, r])), answersChecked: true })
      playShownWorld()
      if (results.every((r) => r.correct)) progress.getState().markCompleted(levelId, current.revision)
    },
    checkTable: () => {
      const table = tableOf()
      if (table === undefined) return
      started()
      const answers = get().answers
      set({ tableChecked: answers })
      if (tableProgress(table, answers).complete) progress.getState().markCompleted(levelId, level().revision)
    },
    checkFollow: () => {
      const current = level()
      started()
      set({ followChecked: get().answers, followHint: false })
      followDebugger()
      if (followDone(current, get().followChecked))
        progress.getState().markCompleted(levelId, current.revision)
    },
    toggleFollowState: (stateId) => {
      const current = level()
      const open = followOpenCell(current, get().selectedTestCaseId, get().followChecked)
      if (open === undefined || open.end || current.task?.type !== 'followRun') return
      const single = current.acceptor?.nondeterminism === undefined
      get().setAnswer(open.id, toggledSet(current.task.program, get().answers[open.id], stateId, single))
    },
    showFollowHint: () => {
      set({ followHint: true })
    },
    revealRun: () => {
      if (get().revealed) return
      started()
      set({ revealed: true, strongHelp: get().strongHelp + 1 })
      playShownWorld()
    },
    showSide: (side) => {
      if (side === get().distinguishSide) return
      set({ distinguishSide: side })
      simulation.getState().reset()
    },
    answerDistinguish: (kind) => {
      started()
      const answer: DistinguishAnswer = kind === 'same' ? { kind } : { kind, word: get().customWord ?? [] }
      const result = checkDistinguish(level(), answer)
      set({ distinguishResult: { answer, result } })
      if (result.correct) progress.getState().markCompleted(levelId, level().revision)
    },
    confirmGuideStep: (index) => {
      if (!get().guideConfirmed.includes(index)) set({ guideConfirmed: [...get().guideConfirmed, index] })
    },
    askHelp: (topic, options) => {
      const hints = level().hints?.length ?? 0
      const hintsShown =
        topic === 'hint' && get().hintsShown === 0
          ? Math.min(1, hints)
          : topic === 'stuck' && stuckHelp({ guide: level().guide !== undefined, hints }) === 'lastHint'
            ? hints
            : get().hintsShown
      // Asking for the next step counts once per question, not per click on the same answer.
      const again = get().helpOpen && get().helpTopic === 'stuck'
      const counted = options?.count !== false && topic === 'stuck' && !again
      const strongHelp = get().strongHelp + (counted ? 1 : 0)
      set({ helpOpen: true, helpTopic: topic ?? get().helpTopic, hintsShown, strongHelp })
    },
    noteDemo: () => {
      set({ strongHelp: get().strongHelp + 1 })
    },
    closeHelp: () => {
      set({ helpOpen: false })
    },
    hideGuide: () => {
      set({ guideHidden: true })
    },
    showGuide: () => {
      set({ guideHidden: false })
    },
    selectTestCase: (id) => {
      if (id === get().selectedTestCaseId) return
      set({ selectedTestCaseId: selectedTestCase(level(), id, get().customWord).id, followHint: false })
      simulation.getState().reset()
      if (taskType(level()) === 'followRun') followDebugger()
    },
    tryWord: (word) => {
      set({ customWord: word.slice(0, LIMITS.wordLengthMax), selectedTestCaseId: CUSTOM_WORD_ID })
      simulation.getState().reset()
    },
    testSelected: () => {
      started()
      const sim = simulation.getState()
      sim.reset()
      // Testing asks the automaton, so it follows all runs; a chosen run answers for itself (PD-079).
      if (taskType(level()) === 'build' && level().acceptor?.nondeterminism !== undefined)
        sim.setRunView('all')
      sim.play()
      set({ testErrors: simulation.getState().startErrors })
    },
    testAll: () => {
      if (taskType(level()) !== 'build') return
      started()
      const blocked = programBlocked(currentProgram(program.getState()), acceptorContextOf(level()))
      if (blocked.length > 0) {
        set({ testErrors: blocked, results: undefined })
        return
      }
      const automaton = currentAutomaton(program.getState())
      const current = level()
      const result = checkLevel(
        current,
        automaton,
        startAutomaton === undefined ? {} : { start: startAutomaton },
      )
      if (!result.ok) {
        set({ testErrors: result.errors, results: undefined })
        return
      }
      const key = automatonKey(automaton)
      const worldResults = { ...get().worldResults }
      for (const r of result.check.results)
        worldResults[r.testCaseId] = { automatonKey: key, levelRevision: current.revision, result: r }
      set({
        testErrors: [],
        worldResults,
        results: { automatonKey: key, levelRevision: current.revision, check: result.check },
      })
      if (result.check.completed) progress.getState().markCompleted(levelId, current.revision)
    },
    finishDirect: () => {
      started()
      const sim = simulation.getState()
      const tc = testCase()
      record(tc, checkDirectAttempt(tc, sim.practice ?? tc.world, sim.practiceActions))
    },
    revealHint: () => {
      set({ hintsShown: Math.min(get().hintsShown + 1, level().hints?.length ?? 0) })
    },
  }))

  const testCase = () =>
    selectedTestCase(level(), session.getState().selectedTestCaseId, session.getState().customWord)
  /** Plays the given program on the shown world: the world of the question being answered. */
  function playShownWorld(): void {
    // „Gehört das Wort dazu?“ levels have no program and so no run.
    if (given === undefined) return
    session.getState().testSelected()
  }
  /** „Mitlaufen“: the debugger stands at the last right column of the shown word (PD-085). */
  function followDebugger(): void {
    const s = session.getState()
    const columns = followColumnsOf(level(), s.selectedTestCaseId)
    if (columns === undefined) return
    simulation.getState().seek(followProgress(columns, s.selectedTestCaseId, s.followChecked).confirmed)
  }
  const runAutomaton = (): Automaton =>
    session.getState().distinguishSide === 1 && secondProgram !== undefined
      ? currentAutomaton(secondProgram.getState())
      : currentAutomaton(program.getState())
  const simulation = createSimulationStore({
    world: () => testCase().world,
    automaton: runAutomaton,
    maxSteps: () => testCase().maxSteps,
    practiceLimit: () => (levelMode(level()) === 'direct' ? testCase().maxSteps : undefined),
    acceptor: () => acceptorContextOf(level()),
    rules: () => programRulesOf(level()),
    runView: () => level().acceptor?.runView,
    blocked: () =>
      session.getState().distinguishSide === 1
        ? []
        : programBlocked(currentProgram(program.getState()), acceptorContextOf(level())),
  })

  program.subscribe((state, previous) => {
    if (currentAutomaton(state) !== currentAutomaton(previous)) {
      started()
      simulation.getState().discardRun()
    }
    if (currentProgram(state) !== currentProgram(previous))
      options.onProgramChange?.(currentProgram(state), level())
  })
  simulation.subscribe((state, previous) => {
    if (state.run !== undefined && previous.run === undefined) started()
    recordFinishedRun(state, previous)
  })

  /**
   * A run that ends (normally, with an error or at the step limit) is a test of its world: the
   * simulation is deterministic, so the result equals the headless check. Manual stops are not
   * results; a program or level change discards the run (ADR-103).
   */
  function recordFinishedRun(state: SimulationStore, previous: SimulationStore): void {
    const run = state.run
    if (run === undefined) return
    const status = run.snapshot.status
    if (!isTerminal(status) || status === 'stoppedByUser') return
    // Only a new snapshot counts (speed changes or animation frames do not end a run again).
    if (previous.run?.snapshot === run.snapshot) return
    const tc = testCase()
    // The learner's own word is only for trying out: it has no expected verdict.
    if (tc.id === CUSTOM_WORD_ID) return
    // „Lauf finden“ (PD-079): a chosen run that ends in a Ja-state finds a run for its word.
    const task = level().task
    if (task?.type === 'findRun') {
      if (runViewOf(run.config) !== 'choose') return
      if (task.all !== true) {
        if (run.snapshot.verdict === 'accept') foundRun(tc.id)
        return
      }
      // „Finde alle Läufe“ (PD-088): done once every run of the word has been played.
      const played = triedRunOf(run)
      if (played === undefined) return
      const before = session.getState().playedRuns[tc.id] ?? []
      const key = triedRunKey(played)
      if (before.includes(key)) return
      const keys = [...before, key]
      session.setState({ playedRuns: { ...session.getState().playedRuns, [tc.id]: keys } })
      const word = readWord(run.config.initialWorld) ?? []
      if (allRunKeys(run.config.automaton, word).every((k) => keys.includes(k))) foundRun(tc.id)
      return
    }
    // Runs of a given program are not tests of the learner's work.
    if (taskType(level()) !== 'build') return
    // A chosen run answers for itself only, not for the automaton (PD-079).
    if (runViewOf(run.config) === 'choose') return
    const automaton = currentAutomaton(program.getState())
    const context = acceptorContextOf(level())
    const entry = level().acceptor?.words.find((w) => w.id === tc.id)
    const result =
      context !== undefined && entry !== undefined
        ? checkWord(automaton, entry, context)
        : checkTestCase(automaton, tc)
    record(tc, result)
    // The chosen world passed: the other worlds are checked at once (PD-051, owner: „Es ist auch ein
    // bisschen unklar, dass man nach bestandener Hauptwelt die anderen Welten testen muss“).
    if (result.outcome === 'pass' && testCasesOf(level()).length > 1) session.getState().testAll()
  }

  /** Marks a word of „Lauf finden“ as found; the level is completed once every word is (PD-079). */
  function foundRun(wordId: string): void {
    const found = session.getState().foundRuns
    if (found.includes(wordId)) return
    const foundRuns = [...found, wordId]
    session.setState({ foundRuns })
    const current = level()
    // Saved at once: a home-screen app on the iPhone is often reloaded between two words.
    options.onFoundRunsChange?.(foundRuns, current)
    if (current.acceptor?.words.every((w) => foundRuns.includes(w.id)) === true)
      progress.getState().markCompleted(levelId, current.revision)
  }

  /**
   * Stores the result of one test world and completes the level once every required world passed
   * with the same program. Direct-control levels have no program to edit, so their (unchanged,
   * empty) program keys the results the same way.
   */
  function record(tc: TestCase, result: TestCaseResult): void {
    const current = level()
    const automaton = currentAutomaton(program.getState())
    const worldResults = {
      ...session.getState().worldResults,
      [tc.id]: { automatonKey: automatonKey(automaton), levelRevision: current.revision, result },
    }
    session.setState({ worldResults })
    // All required worlds passed with this program: the level is completed (same as "Alle Gärten testen").
    if (allPassed(current, automaton, worldResults, startAutomaton))
      progress.getState().markCompleted(levelId, current.revision)
  }
  // A changed custom level (new revision or edited test worlds) invalidates a running simulation.
  const leaveLibrary = library.subscribe((state, previous) => {
    if (findLevel(state, levelId)?.level !== findLevel(previous, levelId)?.level)
      simulation.getState().discardRun()
  })
  const dispose = () => {
    simulation.getState().reset()
    leaveLibrary()
  }
  return {
    levelId,
    program,
    simulation,
    session,
    ...(secondProgram === undefined ? {} : { secondProgram }),
    dispose,
  }
}

/**
 * Sensors the editor offers in a level: those of the learning path so far (ADR-045), and of those
 * only the ones the level allows (`allowedSensors`, PD-037, ADR-105). Undefined: every sensor.
 */
export function offeredSensors(
  path: readonly SensorId[] | undefined,
  allowed: readonly SensorId[] | undefined,
): readonly SensorId[] | undefined {
  if (allowed === undefined) return path
  return path === undefined ? allowed : path.filter((s) => allowed.includes(s))
}
