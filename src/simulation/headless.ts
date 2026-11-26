// Fast headless execution to completion (level checker, CI reference runs). No history is kept.
import { DEFAULT_ACCEPTOR_CONTEXT, type AcceptorContext } from '../core/acceptor'
import { isAcceptor } from '../core/automaton'
import { canonicalJson, canonicalWorld } from '../core/canonical'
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

/** A repeated configuration (state, world): the run would go on forever (ADR-098). */
export interface Cycle {
  /** Step after which the repeated configuration was first reached. */
  readonly from: number
  readonly length: number
}

export type HeadlessResult =
  | (HeadlessBase & {
      readonly status: 'stepLimitExceeded'
      /** Only with `detectCycles`: proof that the run never stops; the run ends at the repetition. */
      readonly cycle?: Cycle
    })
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
export interface HeadlessOptions {
  /**
   * Remembers every configuration (state id, canonical world). A repetition proves that the run never
   * stops, so it ends there with `stepLimitExceeded` and `cycle` (ADR-098). Off for level checks.
   */
  readonly detectCycles?: boolean
}

/** Decoration never changes during a run, so it does not need to be part of the key. */
function configurationKey(stateId: string, world: World): string {
  const { panda, rocks, bonsais, blossoms } = canonicalWorld(world)
  return `${stateId}|${canonicalJson({ panda, rocks, bonsais, blossoms })}`
}

export function runToCompletion(
  automaton: Automaton,
  world: World,
  maxSteps: number,
  acceptor: AcceptorContext = DEFAULT_ACCEPTOR_CONTEXT,
  options: HeadlessOptions = {},
): HeadlessResult {
  let stateId = automaton.startStateId
  let current = world
  let steps = 0
  const seen = options.detectCycles === true ? new Map<string, number>() : undefined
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
    if (seen !== undefined) {
      const key = configurationKey(stateId, current)
      const first = seen.get(key)
      if (first !== undefined) {
        const cycle = { from: first, length: steps - first }
        return { status: 'stepLimitExceeded', steps, stateId, world: current, cycle }
      }
      seen.set(key, steps)
    }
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
