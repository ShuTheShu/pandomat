// One atomic Mealy step (game-semantics §6): read selected sensors once, find exactly one
// transition, apply its actions to a working copy, commit or roll back completely.
import { applyActions } from '../core/actions'
import { findState, outgoingTransitions, transitionMatches } from '../core/automaton'
import { error, type Diagnostic } from '../core/diagnostics'
import { STOP_STATE_ID } from '../core/limits'
import { readSensors } from '../core/sensors'
import type { SetStep } from '../core/nfa'
import type { ActionId, Automaton, SensorValues, World } from '../core/types'

/** Metadata of an executed step, kept in the history (ADR-028). */
export interface StepRecord {
  /** 1-based index of this step. */
  readonly step: number
  readonly fromStateId: string
  readonly toStateId: string
  readonly transitionId: string
  readonly sensorValues: SensorValues
  readonly actions: readonly ActionId[]
  /**
   * Nondeterministic acceptors following all runs (PD-079): the step from one set of states to the
   * next. Then `fromStateId` and `toStateId` are the first states of the sets ('' when empty) and
   * `transitionId` the first rule that fired.
   */
  readonly set?: SetStep
}

/**
 * A step whose action failed (PD-049): the rule, the failing action and where the panda got stuck.
 * Only for showing it; the run itself keeps the world before the step (PD-005).
 */
export interface FailedStep {
  readonly step: number
  readonly fromStateId: string
  readonly transitionId: string
  readonly sensorValues: SensorValues
  readonly actions: readonly ActionId[]
  /** Index of the action that failed; the actions before it were carried out. */
  readonly actionIndex: number
  /** The world after the actions before the failing one. */
  readonly world: World
}

export type StepOutcome =
  | { readonly ok: true; readonly world: World; readonly record: StepRecord }
  | { readonly ok: false; readonly diagnostic: Diagnostic; readonly failed?: FailedStep }

/**
 * Executes step number `step` from `stateId` (a normal state of a structurally valid automaton).
 * Runtime diagnostics carry the step context `{ step, stateId, transitionId?, actionIndex? }`.
 */
export function executeStep(automaton: Automaton, stateId: string, world: World, step: number): StepOutcome {
  const state = findState(automaton, stateId)
  if (state === undefined || stateId === STOP_STATE_ID) {
    throw new Error(`executeStep: ${stateId} is not a normal state of the automaton`)
  }
  const sensorValues = readSensors(world, state.selectedSensors)
  const matching = outgoingTransitions(automaton, stateId).filter((t) =>
    transitionMatches(t, state.selectedSensors, sensorValues),
  )
  const target = { kind: 'state', id: stateId } as const
  const [transition, ...others] = matching
  if (transition === undefined) {
    return {
      ok: false,
      diagnostic: error('NO_MATCHING_TRANSITION', target, { step, stateId, ...sensorValues }),
    }
  }
  if (others.length > 0) {
    const transitionIds = matching.map((t) => t.id).join(',')
    return { ok: false, diagnostic: error('AMBIGUOUS_TRANSITION', target, { step, stateId, transitionIds }) }
  }
  const result = applyActions(world, transition.actions)
  if (!result.ok) {
    return {
      ok: false,
      diagnostic: error(
        result.failure.code,
        { kind: 'transition', id: transition.id },
        {
          ...result.failure.params,
          step,
          stateId,
          transitionId: transition.id,
          actionIndex: result.actionIndex,
        },
      ),
      failed: {
        step,
        fromStateId: stateId,
        transitionId: transition.id,
        sensorValues,
        actions: transition.actions,
        actionIndex: result.actionIndex,
        world: result.stuck,
      },
    }
  }
  return {
    ok: true,
    world: result.world,
    record: {
      step,
      fromStateId: stateId,
      toStateId: transition.to,
      transitionId: transition.id,
      sensorValues,
      actions: transition.actions,
    },
  }
}
