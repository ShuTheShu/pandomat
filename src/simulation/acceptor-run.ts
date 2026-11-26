// End of an acceptor run (PD-012, concept §3.3): checked before every step and after it. The check is
// not a step. Missing rules end the run with a silent "no" only where the help stage allows it.
import { acceptorRules, endVerdict, isEndOfWord, type AcceptorContext } from '../core/acceptor'
import { findState } from '../core/automaton'
import { error, type Diagnostic } from '../core/diagnostics'
import type { Automaton, Verdict, World } from '../core/types'

export type HaltReason = 'stopState' | 'endOfWord' | 'noRule'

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
  const verdict = endVerdict(findState(automaton, stateId), acceptorRules(context.stage))
  if (verdict !== undefined) return { status: 'haltedNormally', verdict, haltReason: 'endOfWord' }
  return {
    status: 'error',
    diagnostic: error('UNDECIDED_AT_END_OF_WORD', { kind: 'state', id: stateId }, { step, stateId }),
  }
}

/** A missing rule is a silent "no" in help stage 4; otherwise the runtime error stays. */
export function missingRuleOutcome(context: AcceptorContext, diagnostic: Diagnostic): AcceptorEnd {
  if (diagnostic.code === 'NO_MATCHING_TRANSITION' && acceptorRules(context.stage).missingRule === 'reject') {
    return { status: 'haltedNormally', verdict: 'reject', haltReason: 'noRule' }
  }
  return { status: 'error', diagnostic }
}
