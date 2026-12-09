import type { LevelGuide } from './guide'

// Domain types of the v1 model (game-semantics.md, level-and-project-model.md, fixtures/schemas).
// The serialized JSON form and the in-memory form are identical; all data is immutable.

export const DIRECTIONS = ['north', 'east', 'south', 'west'] as const
export type Direction = (typeof DIRECTIONS)[number]

/** Canonical sensor order (ADR-020). */
export const SENSORS = [
  'rockFront',
  'rockLeft',
  'rockRight',
  'bonsaiFront',
  'onBlossom',
  'blossomKind',
] as const
export type SensorId = (typeof SENSORS)[number]

export const ACTIONS = ['move', 'turnLeft', 'turnRight', 'pickBlossom', 'placeBlossom'] as const
export type ActionId = (typeof ACTIONS)[number]

export interface Cell {
  readonly x: number
  readonly y: number
}

export interface Panda extends Cell {
  readonly direction: Direction
}

export interface DecorationItem {
  readonly kind: string
  readonly x: number
  readonly y: number
  readonly variant?: string
}

/** Kinds of blossom (PD-012). `pink` is the standard cherry blossom and is omitted in files. */
export const BLOSSOM_KINDS = ['pink', 'white'] as const
export type BlossomKind = (typeof BLOSSOM_KINDS)[number]

export interface Blossom extends Cell {
  /** Missing = `pink`. */
  readonly kind?: BlossomKind
}

export interface World {
  readonly width: number
  readonly height: number
  readonly topology: 'torus'
  readonly panda: Panda
  readonly rocks: readonly Cell[]
  readonly bonsais: readonly Cell[]
  readonly blossoms: readonly Blossom[]
  readonly decoration?: readonly DecorationItem[]
}

/** Answer of the sensor "Bambus?" (`blossomKind`): no blossom or the kind under the panda. */
export type BlossomReading = 'none' | BlossomKind
/** Five sensors answer yes/no; `blossomKind` answers `none`, `pink` or `white` (PD-012). */
export type SensorValue = boolean | BlossomReading
export type ConditionValue = SensorValue | 'any'
export type Conditions = Readonly<Partial<Record<SensorId, ConditionValue>>>
export type SensorValues = Readonly<Partial<Record<SensorId, SensorValue>>>

export interface AutomatonState {
  readonly id: string
  readonly name: string
  readonly selectedSensors: readonly SensorId[]
  /** Acceptors only (PD-012): Ja-Zustand; missing = not decided yet („Mit Falle“) or no („Ohne Falle“). */
  readonly accepting?: boolean
}

export interface Transition {
  readonly id: string
  readonly from: string
  readonly to: string
  readonly conditions: Conditions
  readonly actions: readonly ActionId[]
}

/** Mealy automaton (default) or acceptor (DEA, PD-012). */
export type AutomatonKind = 'mealy' | 'acceptor'

export interface Automaton {
  /** Missing = `mealy`. */
  readonly kind?: AutomatonKind
  readonly startStateId: string
  readonly states: readonly AutomatonState[]
  readonly transitions: readonly Transition[]
}

export type SuccessCriterion =
  | { readonly type: 'haltedNormally' }
  /** With `kind`: no blossom of that kind remains (PD-012). */
  | { readonly type: 'noBlossomsRemaining'; readonly kind?: BlossomKind }
  | { readonly type: 'pandaAt' | 'bonsaiAt'; readonly x: number; readonly y: number }
  /** No blossom of any kind on the cell (ADR-149). */
  | { readonly type: 'noBlossomAt'; readonly x: number; readonly y: number }
  | { readonly type: 'blossomAt'; readonly x: number; readonly y: number; readonly kind?: BlossomKind }
  | { readonly type: 'pandaFacing'; readonly direction: Direction }

export interface TestCase {
  readonly id: string
  readonly name: string
  readonly role: 'main' | 'additional'
  readonly required: boolean
  readonly visibility: 'visible'
  readonly world: World
  readonly successCriteria: { readonly all: readonly SuccessCriterion[] }
  readonly maxSteps: number
}

export type LevelMode = 'program' | 'direct' | 'acceptor'

/**
 * Stored values of an acceptor's `stage` (PD-012). Since PD-076 they only carry the level rule:
 * `classic` is „Ohne Falle“, every other value „Mit Falle“ (`trapOfStage`). Kept so that files of
 * every version stay readable without a format change (ADR-133).
 */
export const ACCEPTOR_STAGES = ['explicit', 'readsForward', 'acceptingStates', 'classic'] as const
export type AcceptorStage = (typeof ACCEPTOR_STAGES)[number]
/**
 * The level rule of an acceptor (PD-076): „Mit Falle“ (`required`: a No needs a trap state, nothing
 * may stay open) or „Ohne Falle“ (`optional`: a rule may say „Nein“ at once).
 */
export const ACCEPTOR_TRAPS = ['required', 'optional'] as const
export type AcceptorTrap = (typeof ACCEPTOR_TRAPS)[number]
/**
 * Nondeterministic acceptors (PD-079): `nextStates` allows several rules for one symbol (an NFA),
 * `jumps` also rules that switch state without reading (an ε-NFA). Missing: a DFA as before.
 */
export const NONDETERMINISMS = ['nextStates', 'jumps'] as const
export type Nondeterminism = (typeof NONDETERMINISMS)[number]
/**
 * How the debugger follows the runs of a nondeterministic acceptor (PD-079): the learner chooses one
 * run („Selbst wählen“) or the automaton follows all runs at once („Alle Läufe“).
 */
export const RUN_VIEWS = ['choose', 'all'] as const
export type RunView = (typeof RUN_VIEWS)[number]
/** A symbol of a word: an empty bed cell or a blossom of one kind. */
export type WordSymbol = BlossomReading
export type Word = readonly WordSymbol[]
export type Verdict = 'accept' | 'reject'

export interface WordEntry {
  readonly id: string
  readonly word: Word
  readonly expected: Verdict
}

/** Language, level rule (stored as `stage`) and example words of an acceptor level; the first word is the main word. */
export interface AcceptorSpec {
  /** Always `none` plus at least one blossom kind, in canonical order. */
  readonly alphabet: readonly WordSymbol[]
  /** Read only through `trapOfStage` (ADR-133). */
  readonly stage: AcceptorStage
  readonly words: readonly WordEntry[]
  /** Several next states or jumps (PD-079); only with the level rule „Ohne Falle“. Missing: a DFA. */
  readonly nondeterminism?: Nondeterminism
  /** How the debugger starts with a nondeterministic program; missing = `all`. */
  readonly runView?: RunView
  /**
   * „Was passiert?“ with several runs (PD-079, 1.2 and 1.3): the debugger stays open while the
   * learner answers – trying the runs is how to answer – but only in the start view until „Prüfen“.
   */
  readonly tryRuns?: boolean
  /**
   * A given automaton shown read-only beside the task (the conversions, PD-079). It never runs as
   * the learner's program; it may be nondeterministic and use jumps.
   */
  readonly given?: Automaton
  /**
   * The given automaton is shown as its filled „Zustandstabelle“ (PD-083): one row per set of
   * states, the row names „A+B“ as the states to build. Needs `given`. With `'jumps'` it is the
   * filled „Sprungtabelle“ (PD-098) instead, one row per state; the given automaton has jumps.
   */
  readonly givenTable?: true | 'jumps'
  /**
   * „Muster schreiben“ (PD-081): the learner writes a pattern instead of building an automaton; this
   * is the reference pattern (stored letters, `pattern.ts`). The learner's pattern must fit exactly
   * the same words – the whole language, not only the example words. Needs „Ohne Falle“ and several
   * next states, the rules of the position automaton the pattern runs as.
   */
  readonly writePattern?: string
  /** A pattern shown read-only beside a build task (path 4, chapter 3: patterns become automata). */
  readonly givenPattern?: string
}

/** A level without `mode` is solved by a program. */
export const levelMode = (level: { readonly mode?: LevelMode }): LevelMode => level.mode ?? 'program'

export interface LevelMetadata {
  readonly title: string
  readonly description: string
  /** 0 = direct-control level, 1-5 = program levels (ADR-035). */
  readonly difficulty: number
  /** One short line from the panda above the task; never a success rule. */
  readonly story?: string
  /** Acceptor levels: display-only notation of the language for older learners; never evaluated. */
  readonly languageNotation?: string
  readonly author?: string
  readonly tags?: readonly string[]
}

/**
 * Why a level gives a start program (PD-034): „Finde den Fehler“ (`fix`), „Ergänze das Programm“
 * (`complete`) or „Baue weiter“ (`continue`, taken over from a previous level).
 */
export const START_PURPOSES = ['fix', 'complete', 'continue'] as const
export type StartPurpose = (typeof START_PURPOSES)[number]

export interface LevelStart {
  readonly purpose: StartPurpose
  /** The given program; for `continue` the fallback when the learner has no passing program there. */
  readonly automaton: Automaton
  /** `continue`: the didactic predecessor whose program is taken over (ADR-097). */
  readonly fromLevel?: string
}

/** Kinds of change a level may forbid (ADR-096); renaming states and moving nodes are always allowed. */
export const EDIT_KINDS = [
  'addStates',
  'removeStates',
  'sensors',
  'addRules',
  'removeRules',
  'conditions',
  'actions',
  'targets',
  'accepting',
  /** Jumps of an acceptor (PD-079): adding, removing and retargeting them (PD-096). */
  'jumps',
] as const
export type EditKind = (typeof EDIT_KINDS)[number]

export interface EditLocks {
  /** What may change compared with the start program; missing = everything. */
  readonly editable?: readonly EditKind[]
  /** These states (sensors, Ja/Nein and their rules) stay exactly as in the start program. */
  readonly lockedStates?: readonly string[]
  /** These rules stay exactly as in the start program. */
  readonly lockedRules?: readonly string[]
}

/** Questions of a „Was passiert?“ level (PD-034, ADR-098); answers are computed, never stored. */
export const QUESTION_KINDS = [
  'endCell',
  'endFacing',
  'outcome',
  'endState',
  'stateAfter',
  'steps',
  'blossomsLeft',
  'failingWorld',
  'verdict',
  'belongs',
  'statesAfter',
  'runCount',
  'why',
] as const
export type QuestionKind = (typeof QUESTION_KINDS)[number]

export interface Question {
  readonly id: string
  readonly kind: QuestionKind
  /** World or example word the question is about; missing only for `failingWorld`. */
  readonly testCaseId?: string
  /** `stateAfter`: the step number (1 … 30); `statesAfter`: the symbols read (0 … word length). */
  readonly step?: number
}

/**
 * Answers of a „Warum?“ question (PD-089): why the automaton says Ja or Nein to a word. Only
 * `someYes` (Ja) and `noneYes` (Nein) are ever right; the other two are the usual wrong ideas.
 */
export const WHY_ANSWERS = ['someYes', 'everyYes', 'someNotYes', 'noneYes'] as const
export type WhyAnswer = (typeof WHY_ANSWERS)[number]

/** How a run ends, as a „Wie endet der Lauf?“ answer; `neverStops` only with a proven cycle. */
export const RUN_OUTCOMES = ['halts', 'error', 'neverStops'] as const
export type RunOutcome = (typeof RUN_OUTCOMES)[number]

export type LevelTask =
  /**
   * „Was passiert?“: predict what a given program does. `program` may be missing for `belongs` only.
   * With `pattern` („Passt das Wort?“, PD-081) the level shows the pattern instead of the program,
   * and `program` is exactly its position automaton (`patternAutomaton`).
   */
  | {
      readonly type: 'predict'
      readonly program?: Automaton
      readonly pattern?: string
      readonly questions: readonly Question[]
    }
  /** „Gleich oder verschieden?“: find a word on which two acceptors differ, or say they never do. */
  | {
      readonly type: 'distinguish'
      readonly programs: readonly [Automaton, Automaton]
      readonly names: readonly [string, string]
      /** Two patterns instead of two automata (PD-081); `programs` are their position automata. */
      readonly patterns?: readonly [string, string]
    }
  /**
   * „Lauf finden“ (PD-079): choose a run of the given NFA that ends in a Ja-state, for every word.
   * With `all`, „Finde alle Läufe“ (PD-088): play every run of every word, also those to Nein.
   */
  | { readonly type: 'findRun'; readonly program: Automaton; readonly all?: true }
  /**
   * „Zustandstabelle“ (PD-083): fill in the sets of states of the given NFA, one row per set, until
   * the table is complete; new rows appear for the sets the correct cells reach.
   */
  | {
      readonly type: 'stateTable'
      readonly program: Automaton
      /**
       * „Sprungtabelle“ (jump table, PD-098): one fixed row per state instead of one per set – the
       * states reachable without reading, where their rules lead for each symbol, and Ja.
       */
      readonly table?: 'jumps'
    }
  /**
   * „Mitlaufen“ (PD-085): fill in the Lauf-Tabelle of the given acceptor column by column for every
   * example word, then say whether a Ja-state is in the last column. With `showRuns` (several next
   * states only) the rows of the runs stand above the open column: the learner merges them.
   */
  | { readonly type: 'followRun'; readonly program: Automaton; readonly showRuns?: boolean }

export type TaskType = 'build' | LevelTask['type']
/** A level without `task` is built from a program (today's levels). */
export const taskType = (level: { readonly task?: LevelTask }): TaskType => level.task?.type ?? 'build'
/**
 * A „Gehört das Wort dazu?“ quiz without a given program (L61): the learner judges the words by
 * hand. There is no program to show, run or debug.
 */
export const judgesByHand = (level: { readonly task?: LevelTask }): boolean =>
  level.task?.type === 'predict' && level.task.program === undefined

/**
 * A pattern level (PD-081) that shows a pattern instead of rules, or lets the learner write one:
 * „Passt das Wort?“ and „Gleich oder verschieden?“ with patterns, and „Muster schreiben“.
 */
export const showsPattern = (level: {
  readonly task?: LevelTask
  readonly acceptor?: { readonly writePattern?: string }
}): boolean =>
  level.acceptor?.writePattern !== undefined ||
  (level.task?.type === 'predict' && level.task.pattern !== undefined) ||
  (level.task?.type === 'distinguish' && level.task.patterns !== undefined)

export interface Level {
  readonly format: 'pandomat-level'
  readonly schemaVersion: 1
  readonly id: string
  readonly revision: number
  readonly metadata: LevelMetadata
  /** Solved by a program (default) or by steering the panda directly, one action at a time. */
  readonly mode?: LevelMode
  /**
   * Program levels only: at most this many actions per rule (PD-011), usually 1, so that action
   * sequences become chains of states. Missing: up to `LIMITS.actionsPerTransitionMax`.
   */
  readonly maxActionsPerRule?: number
  /**
   * Program levels only: the sensors this level offers (PD-037, ADR-105). A program that selects
   * another one does not start (`SENSOR_NOT_AVAILABLE`). Missing: every sensor.
   */
  readonly allowedSensors?: readonly SensorId[]
  /** At most this many states (a requirement, never a bonus, PD-034): blocks completion, not runs. */
  readonly maxStates?: number
  /** `false`: „In Einzelschritte aufteilen“ is not offered (the learner converts by hand, PD-034). */
  readonly offerSplit?: boolean
  /** Build levels with a given start program (`fix`, `complete`, `continue`). */
  readonly start?: LevelStart
  /** Only with `start`: what the learner may change (ADR-096). */
  readonly locks?: EditLocks
  /** Missing = build a program; otherwise predict or distinguish (PD-034). */
  readonly task?: LevelTask
  readonly sourceLevel?: { readonly id: string; readonly revision: number }
  /** Empty for acceptor levels: their beds are generated from `acceptor.words`. */
  readonly testCases: readonly TestCase[]
  readonly acceptor?: AcceptorSpec
  /** Step-by-step guide: an "Anleitung" level or "Was muss ich jetzt tun?" (PD-013). */
  readonly guide?: LevelGuide
  readonly hints?: readonly string[]
}
