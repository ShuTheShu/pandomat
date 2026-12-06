// „Gleich oder verschieden?“ (PD-034, ADR-099): do two acceptors give the same answer on every word?
// An acceptor's next state depends only on its state and the symbol, so a breadth-first search over
// pairs of states decides it. The search is the checker's proof method and is never shown to learners.
import { endVerdict, normalizeAlphabet, rulesOf, type AcceptorContext } from './acceptor'
import { findState, outgoingTransitions, transitionMatches } from './automaton'
import { isNondeterministic, readSymbol, setVerdict, startSet } from './nfa'
import type { Automaton, Verdict, Word, WordSymbol } from './types'

/**
 * Where a run is after a prefix: in a state, in the „Nein“ of a rule („Ohne Falle“), or ended with an
 * error. A nondeterministic acceptor (PD-079) is in a set of states: the search becomes the
 * conversion into a DFA on the fly, never shown.
 */
type Position =
  { readonly state: string } | { readonly sink: 'reject' | 'error' } | { readonly states: readonly string[] }

/** The answer of an acceptor at the end of a word; `error` means no answer (the run fails). */
export type WordOutcome = Verdict | 'error'

function begin(a: Automaton, context: AcceptorContext): Position {
  return isNondeterministic(context) ? { states: startSet(a).states } : { state: a.startStateId }
}

function next(a: Automaton, context: AcceptorContext, p: Position, symbol: WordSymbol): Position {
  if ('sink' in p) return p
  if ('states' in p) return { states: readSymbol(a, p.states, symbol).to }
  const rule = outgoingTransitions(a, p.state).find((t) =>
    transitionMatches(t, ['blossomKind'], { blossomKind: symbol }),
  )
  if (rule !== undefined) return { state: rule.to }
  return { sink: rulesOf(context).missingRule === 'reject' ? 'reject' : 'error' }
}

function outcome(a: Automaton, context: AcceptorContext, p: Position): WordOutcome {
  if ('sink' in p) return p.sink
  if ('states' in p) return setVerdict(a, p.states)
  return endVerdict(findState(a, p.state), rulesOf(context)) ?? 'error'
}

const key = (p: Position): string =>
  'sink' in p ? `#${p.sink}` : 'states' in p ? `{${p.states.join(',')}}` : p.state

/** The answer of one acceptor on one word, by the same rules as a run (used by tests and the UI). */
export function acceptorOutcome(a: Automaton, context: AcceptorContext, word: Word): WordOutcome {
  let p = begin(a, context)
  for (const symbol of word) p = next(a, context, p, symbol)
  return outcome(a, context, p)
}

export type EquivalenceResult =
  | { readonly equivalent: true }
  /** `shortest`: the shortest word with different answers; among those the first in alphabet order. */
  | { readonly equivalent: false; readonly shortest: Word }

/**
 * Compares two valid acceptors of the same alphabet and level rule. At most 52 × 52 pairs of
 * positions (50 states, „Nein“ and a failed run) are visited, each once; for nondeterministic
 * acceptors pairs of sets, at most 2^n each (the automata of the path have a handful of states).
 */
export function acceptorsEquivalent(a: Automaton, b: Automaton, context: AcceptorContext): EquivalenceResult {
  const alphabet = normalizeAlphabet(context.alphabet)
  const start: [Position, Position, Word] = [begin(a, context), begin(b, context), []]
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
