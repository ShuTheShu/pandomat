// Domain types of the v1 model (game-semantics.md, level-and-project-model.md, fixtures/schemas).
// The serialized JSON form and the in-memory form are identical; all data is immutable.

export const DIRECTIONS = ['north', 'east', 'south', 'west'] as const
export type Direction = (typeof DIRECTIONS)[number]

/** Canonical sensor order (ADR-020). */
export const SENSORS = ['rockFront', 'rockLeft', 'rockRight', 'bonsaiFront', 'onBlossom'] as const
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

export interface World {
  readonly width: number
  readonly height: number
  readonly topology: 'torus'
  readonly panda: Panda
  readonly rocks: readonly Cell[]
  readonly bonsais: readonly Cell[]
  readonly blossoms: readonly Cell[]
  readonly decoration?: readonly DecorationItem[]
}

export type ConditionValue = boolean | 'any'
export type Conditions = Readonly<Partial<Record<SensorId, ConditionValue>>>
export type SensorValues = Readonly<Partial<Record<SensorId, boolean>>>

export interface AutomatonState {
  readonly id: string
  readonly name: string
  readonly selectedSensors: readonly SensorId[]
}

export interface Transition {
  readonly id: string
  readonly from: string
  readonly to: string
  readonly conditions: Conditions
  readonly actions: readonly ActionId[]
}

export interface Automaton {
  readonly startStateId: string
  readonly states: readonly AutomatonState[]
  readonly transitions: readonly Transition[]
}

export type SuccessCriterion =
  | { readonly type: 'haltedNormally' }
  | { readonly type: 'noBlossomsRemaining' }
  | { readonly type: 'pandaAt' | 'blossomAt' | 'bonsaiAt'; readonly x: number; readonly y: number }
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

export interface LevelMetadata {
  readonly title: string
  readonly description: string
  readonly difficulty: number
  readonly author?: string
  readonly tags?: readonly string[]
}

export interface Level {
  readonly format: 'panda-garden-level'
  readonly schemaVersion: 1
  readonly id: string
  readonly revision: number
  readonly metadata: LevelMetadata
  readonly sourceLevel?: { readonly id: string; readonly revision: number }
  readonly testCases: readonly TestCase[]
  readonly hints?: readonly string[]
}
