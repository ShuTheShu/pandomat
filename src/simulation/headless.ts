// Fast headless execution to completion (level checker, CI reference runs). No history is kept.
import { DEFAULT_ACCEPTOR_CONTEXT, type AcceptorContext } from '../core/acceptor'
import { isAcceptor } from '../core/automaton'
import type { Diagnostic } from '../core/diagnostics'
import { STOP_STATE_ID } from '../core/limits'
import type { Automaton, Verdict, World } from '../core/types'
import { endOfWordOutcome, missingRuleOutcome, type AcceptorEnd, type HaltReason } from './acceptor-run'
import { executeStep } from './step'

export type FinalStatus = 'haltedNormally' | 'error' | 'stepLimitExceeded'

interface HeadlessBase {
  /** Number of successfully executed steps. */
  readonly steps: number
  readonly stateId: string
  readonly world: World
}

export type HeadlessResult =
  | (HeadlessBase & { readonly status: 'stepLimitExceeded' })
  | (HeadlessBase & {
      readonly status: 'haltedNormally'
      /** Acceptors only: the verdict and why the run ended (PD-012). */
      readonly verdict?: Verdict
      readonly haltReason?: HaltReason
    })
  | (HeadlessBase & { readonly status: 'error'; readonly diagnostic: Diagnostic })

/**
 * Runs from the start state until STOP, a runtime error or `maxSteps` (PD-005): reaching STOP in step
 * `maxSteps` is a normal end; otherwise the run ends with `stepLimitExceeded` before step `maxSteps + 1`.
 * The automaton must be structurally valid (validateAutomaton); this function does not validate.
 */
export function runToCompletion(
  automaton: Automaton,
  world: World,
  maxSteps: number,
  acceptor: AcceptorContext = DEFAULT_ACCEPTOR_CONTEXT,
): HeadlessResult {
  let stateId = automaton.startStateId
  let current = world
  let steps = 0
  const acceptorResult = (end: AcceptorEnd): HeadlessResult =>
    end.status === 'error'
      ? { status: 'error', steps, stateId, world: current, diagnostic: end.diagnostic }
      : {
          status: 'haltedNormally',
          steps,
          stateId,
          world: current,
          verdict: end.verdict,
          haltReason: end.haltReason,
        }
  for (;;) {
    if (isAcceptor(automaton)) {
      const end = endOfWordOutcome(automaton, acceptor, stateId, current, steps)
      if (end !== undefined) return acceptorResult(end)
    }
    if (stateId === STOP_STATE_ID) return { status: 'haltedNormally', steps, stateId, world: current }
    if (steps >= maxSteps) return { status: 'stepLimitExceeded', steps, stateId, world: current }
    const outcome = executeStep(automaton, stateId, current, steps + 1)
    if (!outcome.ok) {
      if (isAcceptor(automaton)) return acceptorResult(missingRuleOutcome(acceptor, outcome.diagnostic))
      return { status: 'error', steps, stateId, world: current, diagnostic: outcome.diagnostic }
    }
    current = outcome.world
    stateId = outcome.record.toStateId
    steps += 1
  }
}
