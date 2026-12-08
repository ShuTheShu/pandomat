// Nondeterministic acceptors (PD-079, ADR-135): several next states for one symbol and jumps that
// switch state without reading. The engine follows all runs at once as a set of states – one
// deterministic, atomic step from one set to the next – or the learner chooses one run. Runs are
// the definition of acceptance: Ja if at least one run reads the whole word and ends in a Ja-state.
// Everything here is ordered: states in the order of the program, rules in the order of the program.
import { WORD_SYMBOLS, type AcceptorContext } from './acceptor'
import { findState, isJump, outgoingTransitions, transitionMatches } from './automaton'
import type { Automaton, Transition, Verdict, Word, WordSymbol } from './types'

export { isJump }

/** Whether the context follows sets of states (PD-079). */
export const isNondeterministic = (context: AcceptorContext | undefined): boolean =>
  context?.nondeterminism !== undefined

/** One move of a run: the rule (or jump) that leads from one state to the next. */
export interface Move {
  readonly from: string
  readonly transitionId: string
  readonly to: string
}

/** States in the order of the program, without duplicates. */
export function ordered(a: Automaton, states: Iterable<string>): string[] {
  const set = new Set(states)
  return a.states.map((s) => s.id).filter((id) => set.has(id))
}

/** The jumps leaving a state, in program order. */
export function jumpsFrom(a: Automaton, stateId: string): Transition[] {
  return outgoingTransitions(a, stateId).filter(isJump)
}

/** The reading rules of a state for a symbol, in program order. */
export function rulesFor(a: Automaton, stateId: string, symbol: WordSymbol): Transition[] {
  return outgoingTransitions(a, stateId).filter(
    (t) => !isJump(t) && transitionMatches(t, ['blossomKind'], { blossomKind: symbol }),
  )
}

/**
 * Whether the automaton has several runs on some word: a jump, or two reading rules of one state
 * for one symbol. Without either it has one next state per symbol (a DFA, PD-087).
 */
export function needsSeveralRuns(a: Automaton): boolean {
  return a.states.some(
    (s) =>
      jumpsFrom(a, s.id).length > 0 || WORD_SYMBOLS.some((symbol) => rulesFor(a, s.id, symbol).length > 1),
  )
}

/** A set of states with, for every state, the move that first reached it in this step. */
export interface Closure {
  readonly states: readonly string[]
  /** The jumps taken, in the order they were found. */
  readonly jumps: readonly Move[]
  /** For each state reached by a jump: that jump (the run shown follows it back). */
  readonly via: Readonly<Record<string, Move>>
}

/**
 * Every state reachable from `states` by jumps alone, including `states` (the jump closure). A
 * fixpoint over at most all states of the program, so a jump cycle cannot hang.
 */
export function jumpClosure(a: Automaton, states: readonly string[]): Closure {
  const reached = new Set(states)
  const jumps: Move[] = []
  const via: Record<string, Move> = {}
  const todo = ordered(a, states)
  // The loop also visits the states pushed while it runs.
  for (const from of todo) {
    for (const t of jumpsFrom(a, from)) {
      const move = { from, transitionId: t.id, to: t.to }
      jumps.push(move)
      if (reached.has(t.to)) continue
      reached.add(t.to)
      via[t.to] = move
      todo.push(t.to)
    }
  }
  return { states: ordered(a, reached), jumps, via }
}

/** The start set: the start state and everything its jumps reach. */
export function startSet(a: Automaton): Closure {
  return jumpClosure(a, [a.startStateId])
}

/** One step from one set of states to the next (game-semantics §5b). */
export interface SetStep {
  readonly symbol: WordSymbol
  readonly from: readonly string[]
  /** Every rule that fired, in the order of `from` and of the program. */
  readonly moves: readonly Move[]
  /** States of `from` without a rule for the symbol: their runs are over. */
  readonly dropped: readonly string[]
  /** Jumps taken after reading, within the same step. */
  readonly jumps: readonly Move[]
  readonly to: readonly string[]
  /** For each state of `to`: the move that first reached it (a rule or a jump). */
  readonly via: Readonly<Record<string, Move>>
}

/** Reads one symbol for every state of the set at once, then follows the jumps. */
export function readSymbol(a: Automaton, from: readonly string[], symbol: WordSymbol): SetStep {
  const moves: Move[] = []
  const dropped: string[] = []
  const via: Record<string, Move> = {}
  for (const state of ordered(a, from)) {
    const rules = rulesFor(a, state, symbol)
    if (rules.length === 0) dropped.push(state)
    for (const t of rules) {
      const move = { from: state, transitionId: t.id, to: t.to }
      moves.push(move)
      via[t.to] ??= move
    }
  }
  const closure = jumpClosure(
    a,
    moves.map((m) => m.to),
  )
  return {
    symbol,
    from: ordered(a, from),
    moves,
    dropped,
    jumps: closure.jumps,
    to: closure.states,
    via: { ...closure.via, ...via },
  }
}

/** Ja if a state of the set is a Ja-state (at least one run ends in a Ja-state). */
export function setVerdict(a: Automaton, states: readonly string[]): Verdict {
  return states.some((id) => findState(a, id)?.accepting === true) ? 'accept' : 'reject'
}

/** The sets after 0, 1, … symbols; the list ends early when the set becomes empty. */
export function setsOf(a: Automaton, word: Word): { readonly start: Closure; readonly steps: SetStep[] } {
  const start = startSet(a)
  const steps: SetStep[] = []
  let current = start.states
  for (const symbol of word) {
    if (current.length === 0) break
    const step = readSymbol(a, current, symbol)
    steps.push(step)
    current = step.to
  }
  return { start, steps }
}

/** The set of states after reading `count` symbols of the word (`count` 0 = the start set). */
export function statesAfter(a: Automaton, word: Word, count: number): readonly string[] {
  const { start, steps } = setsOf(a, word.slice(0, count))
  if (count === 0) return start.states
  return steps.length === count ? (steps[count - 1]?.to ?? []) : []
}

/** The answer of a nondeterministic acceptor on a word (all runs at once). */
export function nfaVerdict(a: Automaton, word: Word): Verdict {
  const { start, steps } = setsOf(a, word)
  if (steps.length < word.length) return 'reject'
  return setVerdict(a, steps.at(-1)?.to ?? start.states)
}

/** A run: the states one after the other and the moves between them. */
export interface RunPath {
  readonly states: readonly string[]
  readonly moves: readonly Move[]
  /** The run is over before the end of the word: its last state has no rule for the next symbol. */
  readonly over: boolean
  /** The run read the whole word and ends in a Ja-state. */
  readonly accepted: boolean
}

/**
 * One run to a Ja-state, following the first move that reached each state backwards from the first
 * Ja-state of the last set; undefined when the word is not accepted.
 */
export function acceptingRun(a: Automaton, word: Word): RunPath | undefined {
  const { start, steps } = setsOf(a, word)
  if (steps.length < word.length) return undefined
  const last = steps.at(-1)?.to ?? start.states
  const end = last.find((id) => findState(a, id)?.accepting === true)
  if (end === undefined) return undefined
  const jumps = new Set(a.transitions.filter(isJump).map((t) => t.id))
  const states = [end]
  const moves: Move[] = []
  let state = end
  // Back from the end: a jump stays in the same step, a rule goes back one symbol. Within a step the
  // first moves form a tree, so the walk ends at the start state.
  for (let k = steps.length; ;) {
    const move = (k === 0 ? start.via : (steps[k - 1]?.via ?? {}))[state]
    if (move === undefined) break
    moves.unshift(move)
    states.unshift(move.from)
    state = move.from
    if (!jumps.has(move.transitionId)) k -= 1
  }
  return { states, moves, over: false, accepted: true }
}

/** The runs of a word, in program order (the Lauf-Tabelle), and how many there are. */
export interface RunList {
  readonly runs: readonly RunPath[]
  readonly count: number
  /** More runs exist than were counted (the count stopped at `RUN_COUNT_MAX`). */
  readonly more: boolean
}

/** „Finde alle Läufe“ (PD-088): every word has two to this many runs, all to be played by hand. */
export const FIND_ALL_RUNS_MAX = 6

/** At most this many runs are listed; the count goes on to `RUN_COUNT_MAX`. */
export const RUN_LIST_MAX = 16
export const RUN_COUNT_MAX = 100_000

/**
 * Lists the runs of a word by a depth-first search over the choices in program order. A run ends
 * when it has read the whole word (also after further jumps, each its own run) or when its state has
 * no rule for the next symbol. Within one position a run never jumps back to a state it already
 * visited there, so jump cycles give finitely many runs.
 */
export function runsOf(a: Automaton, word: Word, listMax = RUN_LIST_MAX): RunList {
  const runs: RunPath[] = []
  let count = 0
  let more = false
  const done = (states: string[], moves: Move[], over: boolean): void => {
    count += 1
    if (runs.length < listMax) {
      const last = states.at(-1) ?? ''
      const accepted = !over && findState(a, last)?.accepting === true
      runs.push({ states: [...states], moves: [...moves], over, accepted })
    }
  }
  const go = (states: string[], moves: Move[], position: number, here: Set<string>): void => {
    if (count >= RUN_COUNT_MAX) {
      more = true
      return
    }
    const state = states.at(-1) ?? ''
    const symbol = word[position]
    const reading = symbol === undefined ? [] : rulesFor(a, state, symbol)
    const jumps = jumpsFrom(a, state).filter((t) => !here.has(t.to))
    if (symbol === undefined) done(states, moves, false)
    else if (reading.length === 0 && jumps.length === 0) done(states, moves, true)
    for (const t of outgoingTransitions(a, state)) {
      const jump = jumps.includes(t)
      if (!jump && !reading.includes(t)) continue
      const next = jump ? new Set([...here, t.to]) : new Set([t.to])
      states.push(t.to)
      moves.push({ from: state, transitionId: t.id, to: t.to })
      go(states, moves, jump ? position : position + 1, next)
      states.pop()
      moves.pop()
    }
  }
  go([a.startStateId], [], 0, new Set([a.startStateId]))
  return { runs, count, more }
}

/** A choice of „Selbst wählen“: a rule, a jump, or ending the run at the end of the word. */
export type Choice = { readonly kind: 'rule'; readonly transition: Transition } | { readonly kind: 'end' }

/**
 * What the run may do next in `stateId` (PD-079, choose yourself): the rules for the symbol and the
 * jumps, in program order. At the end of the word only jumps, plus ending the run there.
 */
export function choicesAt(a: Automaton, stateId: string, symbol: WordSymbol | undefined): Choice[] {
  const options: Choice[] = outgoingTransitions(a, stateId)
    .filter((t) => isJump(t) || (symbol !== undefined && rulesFor(a, stateId, symbol).includes(t)))
    .map((transition) => ({ kind: 'rule', transition }))
  return symbol === undefined && options.length > 0 ? [...options, { kind: 'end' }] : options
}
