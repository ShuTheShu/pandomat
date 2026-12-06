// Typed loaders for the normative fixtures. Fixtures are never adapted to the implementation.
import { readFileSync } from 'node:fs'
import type {
  AcceptorStage,
  ActionId,
  Automaton,
  Level,
  Nondeterminism,
  SensorId,
  Word,
  WordSymbol,
  World,
} from '../../src/core/types'
import type { DistinguishAnswer } from '../../src/simulation/distinguish'

const load = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'))

export interface EngineCase {
  readonly id: string
  readonly category: string
  readonly initial: World
  readonly operation:
    | { readonly type: 'actions'; readonly actions: readonly ActionId[] }
    | { readonly type: 'readSensors'; readonly ids: readonly SensorId[] }
  readonly expected: {
    readonly outcome: 'success' | 'error'
    readonly world?: World
    readonly errorCode?: string
    readonly values?: Readonly<Partial<Record<SensorId, boolean>>>
  }
}

export interface AutomatonCase {
  readonly id: string
  readonly category: 'validation' | 'run'
  readonly description: string
  readonly automaton: Automaton
  /** Rules of a level, e.g. one action per rule (PD-011). */
  readonly rules?: { readonly maxActionsPerRule?: number; readonly sensors?: readonly SensorId[] }
  readonly world?: World
  readonly maxSteps?: number
  readonly expected: {
    readonly errors?: readonly string[]
    readonly warnings?: readonly string[]
    readonly status?: string
    readonly steps?: number
    readonly stateId?: string
    readonly errorCode?: string
    readonly errorStep?: number
    readonly errorActionIndex?: number
    readonly world?: World
  }
}

export interface ReferenceSolution {
  readonly levelId: string
  readonly revision: number
  readonly automaton: Automaton
}

/** The reference answer of a „Gleich oder verschieden?“ level (PD-034, ADR-099). */
export interface ReferenceAnswer {
  readonly levelId: string
  readonly revision: number
  readonly answer: DistinguishAnswer
}

type ReferenceEntry = ReferenceSolution | ReferenceAnswer

const referenceEntries = (): readonly ReferenceEntry[] =>
  (load('fixtures/levels/seed-reference-automata.json') as { solutions: ReferenceEntry[] }).solutions

export const engineCases = (): readonly EngineCase[] =>
  (load('fixtures/golden/engine-cases.json') as { cases: EngineCase[] }).cases

export const automatonCases = (): readonly AutomatonCase[] =>
  (load('fixtures/golden/automaton-cases.json') as { cases: AutomatonCase[] }).cases

export const seedLevels = (): readonly Level[] =>
  (load('src/content/levels/builtin-levels.json') as { levels: Level[] }).levels

/** Reference automata of build levels (PD-003); predict levels need none, distinguish levels store an answer. */
export const referenceSolutions = (): readonly ReferenceSolution[] =>
  referenceEntries().filter((e): e is ReferenceSolution => 'automaton' in e)

export const referenceAnswers = (): readonly ReferenceAnswer[] =>
  referenceEntries().filter((e): e is ReferenceAnswer => 'answer' in e)

export interface AcceptorCase {
  readonly id: string
  readonly category: 'validation' | 'run'
  readonly automaton: Automaton
  readonly alphabet: readonly WordSymbol[]
  readonly stage: AcceptorStage
  readonly word?: Word
  readonly expected: {
    readonly errors?: readonly string[]
    readonly warnings?: readonly string[]
    readonly verdict?: 'accept' | 'reject'
    readonly haltReason?: string
    readonly steps?: number
    readonly errorCode?: string
  }
}

/** fixtures/golden/acceptor-cases.json (PD-012). */
export const acceptorCases = (): readonly AcceptorCase[] =>
  (load('fixtures/golden/acceptor-cases.json') as { cases: AcceptorCase[] }).cases

/** A case of fixtures/golden/nfa-cases.json (PD-079); automata are named entries of `automata`. */
export type NfaCase = {
  readonly id: string
  readonly nondeterminism: Nondeterminism | null
} & (
  | {
      readonly category: 'validation'
      readonly automaton: string
      readonly expected: { readonly errors: readonly string[]; readonly warnings: readonly string[] }
    }
  | {
      readonly category: 'sets'
      readonly automaton: string
      readonly word: Word
      readonly expected: {
        readonly sets: readonly (readonly string[])[]
        readonly verdict: 'accept' | 'reject'
        readonly haltReason: string
        readonly steps: number
        readonly runCount: number
        readonly acceptingRun: readonly string[] | null
      }
    }
  | {
      readonly category: 'choose'
      readonly automaton: string
      readonly word: Word
      readonly choices: readonly string[]
      readonly expected: {
        readonly states: readonly string[]
        readonly steps: number
        readonly verdict: 'accept' | 'reject'
        readonly haltReason: string
      }
    }
  | {
      readonly category: 'equivalence'
      readonly a: string
      readonly b: string
      readonly expected: { readonly word: Word | null }
    }
)

export interface NfaCases {
  readonly alphabet: readonly WordSymbol[]
  readonly stage: AcceptorStage
  readonly automata: Readonly<Record<string, Automaton>>
  readonly cases: readonly NfaCase[]
}

/** fixtures/golden/nfa-cases.json (PD-079). */
export const nfaCases = (): NfaCases => load('fixtures/golden/nfa-cases.json') as NfaCases

/** fixtures/golden/pattern-cases.json (PD-081): words that fit a pattern and errors of broken ones. */
export interface PatternCase {
  readonly id: string
  readonly pattern: string
  readonly alphabet: readonly WordSymbol[]
  readonly fits?: readonly Word[]
  readonly misses?: readonly Word[]
  readonly error?: { readonly code: string; readonly at: number }
}
export interface PatternCases {
  readonly format: 'pandomat-golden-pattern-cases'
  readonly cases: readonly PatternCase[]
}
export const patternCases = (): PatternCases => load('fixtures/golden/pattern-cases.json') as PatternCases

/** An automaton or the name of an entry of `automata` in task-cases.json. */
export type AutomatonRef = Automaton | string

/** A level fragment of task-cases.json: header fields and `testCases: []` are added by the adapter. */
export type LevelFragment = Readonly<Record<string, unknown>>

interface TaskCaseBase {
  readonly id: string
  readonly description?: string
}

export type TaskCase = TaskCaseBase &
  (
    | {
        readonly category: 'predict'
        readonly level: LevelFragment
        readonly expected: Readonly<Record<string, { readonly answer?: string; readonly undefined?: string }>>
      }
    | {
        readonly category: 'cycle'
        readonly automaton: AutomatonRef
        readonly world: World
        readonly maxSteps: number
        readonly expected: {
          readonly status: string
          readonly steps: number
          readonly stateId: string
          readonly panda: World['panda']
          readonly cycle: { readonly from: number; readonly length: number } | null
        }
      }
    | {
        readonly category: 'requirements'
        readonly level: LevelFragment
        readonly automaton: AutomatonRef
        readonly snapshot?: Automaton
        readonly expected: { readonly changes?: readonly string[]; readonly requirements: readonly string[] }
      }
    | {
        readonly category: 'equivalence'
        readonly alphabet: readonly WordSymbol[]
        readonly stage: AcceptorStage
        readonly a: AutomatonRef
        readonly b: AutomatonRef
        readonly expected: { readonly equivalent: boolean; readonly shortest?: Word }
      }
    | {
        readonly category: 'levelValidation'
        readonly level: LevelFragment
        readonly expected: { readonly errors: readonly string[] }
      }
  )

export interface TaskCases {
  readonly automata: Readonly<Record<string, Automaton>>
  readonly cases: readonly TaskCase[]
}

/** fixtures/golden/task-cases.json (PD-034): shared automata and the cases. */
export const taskCases = (): TaskCases => load('fixtures/golden/task-cases.json') as TaskCases
