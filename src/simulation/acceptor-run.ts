// End of an acceptor run (PD-012, concept §3.3): checked before every step and after it. The check is
// not a step. A missing rule ends the run with „Nein“ only in levels „Ohne Falle“ (PD-076).
import { endVerdict, isEndOfWord, rulesOf, type AcceptorContext } from '../core/acceptor'
import { findState } from '../core/automaton'
import { error, type Diagnostic } from '../core/diagnostics'
import type { Automaton, Verdict, World } from '../core/types'

/**
 * Why a run halted normally. Nondeterministic acceptors (PD-079): `noStateLeft` – every run is over
 * before the end of the word; `runOver` – the one chosen run is over („Selbst wählen“).
 */
export type HaltReason = 'stopState' | 'endOfWord' | 'noRule' | 'noStateLeft' | 'runOver'

export type AcceptorEnd =
  | { readonly status: 'haltedNormally'; readonly verdict: Verdict; readonly haltReason: HaltReason }
  | { readonly status: 'error'; readonly diagnostic: Diagnostic }

/** Verdict when the word is completely read in `stateId`; undefined while symbols remain. */
export function endOfWordOutcome(
  automaton: Automaton,
  context: AcceptorContext,
  stateId: string,
  world: World,
  step: number,
): AcceptorEnd | undefined {
  if (!isEndOfWord(world)) return undefined
  const verdict = endVerdict(findState(automaton, stateId), rulesOf(context))
  if (verdict !== undefined) return { status: 'haltedNormally', verdict, haltReason: 'endOfWord' }
  return {
    status: 'error',
    diagnostic: error('UNDECIDED_AT_END_OF_WORD', { kind: 'state', id: stateId }, { step, stateId }),
  }
}

/** In levels „Ohne Falle“ a missing rule says „Nein“; otherwise the runtime error stays. */
export function missingRuleOutcome(context: AcceptorContext, diagnostic: Diagnostic): AcceptorEnd {
  if (diagnostic.code === 'NO_MATCHING_TRANSITION' && rulesOf(context).missingRule === 'reject') {
    return { status: 'haltedNormally', verdict: 'reject', haltReason: 'noRule' }
  }
  return { status: 'error', diagnostic }
}
