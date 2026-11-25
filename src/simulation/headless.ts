// Fast headless execution to completion (level checker, CI reference runs). No history is kept.
import type { Diagnostic } from '../core/diagnostics'
import { STOP_STATE_ID } from '../core/limits'
import type { Automaton, World } from '../core/types'
import { executeStep } from './step'

export type FinalStatus = 'haltedNormally' | 'error' | 'stepLimitExceeded'

interface HeadlessBase {
  /** Number of successfully executed steps. */
  readonly steps: number
  readonly stateId: string
  readonly world: World
}

export type HeadlessResult =
  | (HeadlessBase & { readonly status: Exclude<FinalStatus, 'error'> })
  | (HeadlessBase & { readonly status: 'error'; readonly diagnostic: Diagnostic })

/**
 * Runs from the start state until STOP, a runtime error or `maxSteps` (PD-005): reaching STOP in step
 * `maxSteps` is a normal end; otherwise the run ends with `stepLimitExceeded` before step `maxSteps + 1`.
 * The automaton must be structurally valid (validateAutomaton); this function does not validate.
 */
export function runToCompletion(automaton: Automaton, world: World, maxSteps: number): HeadlessResult {
  let stateId = automaton.startStateId
  let current = world
  let steps = 0
  for (;;) {
    if (stateId === STOP_STATE_ID) return { status: 'haltedNormally', steps, stateId, world: current }
    if (steps >= maxSteps) return { status: 'stepLimitExceeded', steps, stateId, world: current }
    const outcome = executeStep(automaton, stateId, current, steps + 1)
    if (!outcome.ok)
      return { status: 'error', steps, stateId, world: current, diagnostic: outcome.diagnostic }
    current = outcome.world
    stateId = outcome.record.toStateId
    steps += 1
  }
}
