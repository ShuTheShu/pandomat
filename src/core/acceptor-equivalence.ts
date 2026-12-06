// „Gleich oder verschieden?“ (PD-034, ADR-099): do two acceptors give the same answer on every word?
// An acceptor's next state depends only on its state and the symbol, so a breadth-first search over
// pairs of states decides it. The search is the checker's proof method and is never shown to learners.
import { acceptorRules, endVerdict, normalizeAlphabet, type AcceptorContext } from './acceptor'
import { findState, outgoingTransitions, transitionMatches } from './automaton'
import type { Automaton, Verdict, Word, WordSymbol } from './types'

/** Where a run is after a prefix: in a state, in the „Nein“ of a rule („Ohne Falle“), or ended with an error. */
type Position = { readonly state: string } | { readonly sink: 'reject' | 'error' }

/** The answer of an acceptor at the end of a word; `error` means no answer (the run fails). */
export type WordOutcome = Verdict | 'error'

function next(a: Automaton, context: AcceptorContext, p: Position, symbol: WordSymbol): Position {
  if ('sink' in p) return p
  const rule = outgoingTransitions(a, p.state).find((t) =>
    transitionMatches(t, ['blossomKind'], { blossomKind: symbol }),
  )
  if (rule !== undefined) return { state: rule.to }
  return { sink: acceptorRules(context.trap).missingRule === 'reject' ? 'reject' : 'error' }
}

function outcome(a: Automaton, context: AcceptorContext, p: Position): WordOutcome {
  if ('sink' in p) return p.sink
  return endVerdict(findState(a, p.state), acceptorRules(context.trap)) ?? 'error'
}

const key = (p: Position): string => ('sink' in p ? `#${p.sink}` : p.state)

/** The answer of one acceptor on one word, by the same rules as a run (used by tests and the UI). */
export function acceptorOutcome(a: Automaton, context: AcceptorContext, word: Word): WordOutcome {
  let p: Position = { state: a.startStateId }
  for (const symbol of word) p = next(a, context, p, symbol)
  return outcome(a, context, p)
}

export type EquivalenceResult =
  | { readonly equivalent: true }
  /** `shortest`: the shortest word with different answers; among those the first in alphabet order. */
  | { readonly equivalent: false; readonly shortest: Word }

/**
 * Compares two valid acceptors of the same alphabet and level rule. At most 52 × 52 pairs of
 * positions (50 states, „Nein“ and a failed run) are visited, each once.
 */
export function acceptorsEquivalent(a: Automaton, b: Automaton, context: AcceptorContext): EquivalenceResult {
  const alphabet = normalizeAlphabet(context.alphabet)
  const start: [Position, Position, Word] = [{ state: a.startStateId }, { state: b.startStateId }, []]
  const seen = new Set<string>([`${key(start[0])}|${key(start[1])}`])
  const queue: [Position, Position, Word][] = [start]
  // The loop also visits the pairs appended while it runs (breadth-first order).
  for (const [pa, pb, word] of queue) {
    if (outcome(a, context, pa) !== outcome(b, context, pb)) return { equivalent: false, shortest: word }
    for (const symbol of alphabet) {
      const na = next(a, context, pa, symbol)
      const nb = next(b, context, pb, symbol)
      const k = `${key(na)}|${key(nb)}`
      if (seen.has(k)) continue
      seen.add(k)
      queue.push([na, nb, [...word, symbol]])
    }
  }
  return { equivalent: true }
}
