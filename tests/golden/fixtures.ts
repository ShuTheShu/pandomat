// Typed loaders for the normative fixtures. Fixtures are never adapted to the implementation.
import { readFileSync } from 'node:fs'
import type {
  AcceptorStage,
  ActionId,
  Automaton,
  Level,
  SensorId,
  Word,
  WordSymbol,
  World,
} from '../../src/core/types'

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
  readonly rules?: { readonly maxActionsPerRule?: number }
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

export const engineCases = (): readonly EngineCase[] =>
  (load('fixtures/golden/engine-cases.json') as { cases: EngineCase[] }).cases

export const automatonCases = (): readonly AutomatonCase[] =>
  (load('fixtures/golden/automaton-cases.json') as { cases: AutomatonCase[] }).cases

export const seedLevels = (): readonly Level[] =>
  (load('src/content/levels/builtin-levels.json') as { levels: Level[] }).levels

export const referenceSolutions = (): readonly ReferenceSolution[] =>
  (load('fixtures/levels/seed-reference-automata.json') as { solutions: ReferenceSolution[] }).solutions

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
