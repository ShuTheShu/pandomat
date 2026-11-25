// Typed loaders for the normative fixtures. Fixtures are never adapted to the implementation.
import { readFileSync } from 'node:fs'
import type { ActionId, Automaton, Level, SensorId, World } from '../../src/core/types'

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
