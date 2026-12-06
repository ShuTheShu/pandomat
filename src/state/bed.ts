// Sandbox acceptors (PD-012, concept §3.5 and §5.6): the word to try replaces the world; alphabet and
// level rule (stored as `stage`, ADR-133) belong to the project. Changing the rule keeps the automaton.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { normalizeAlphabet, stageOfTrap, trapOfStage, type AcceptorContext } from '../core/acceptor'
import { LIMITS } from '../core/limits'
import type { AcceptorStage, AcceptorTrap, Nondeterminism, Word, WordSymbol } from '../core/types'

export interface BedState {
  readonly word: Word
  readonly alphabet: readonly WordSymbol[]
  readonly stage: AcceptorStage
  /** Several next states or jumps (PD-079); always „Ohne Falle“. Missing: one next state per symbol. */
  readonly nondeterminism?: Nondeterminism
}

export interface BedActions {
  setWord(word: Word): void
  /** Blossom kinds besides „Lücke“ (`none`); symbols outside the new alphabet are removed from the word. */
  setAlphabet(kinds: readonly WordSymbol[]): void
  /** „Mit Falle“ or „Ohne Falle“ (PD-076); not with several next states, which are „Ohne Falle“. */
  setTrap(trap: AcceptorTrap): void
  /** Several next states, also with jumps, or one next state per symbol (`undefined`, PD-079). */
  setNondeterminism(nondeterminism: Nondeterminism | undefined): void
}

export type BedStore = BedState & BedActions

export const DEFAULT_BED: BedState = {
  word: ['pink', 'none', 'pink'],
  alphabet: ['none', 'pink'],
  stage: 'explicit',
}

/** A new pattern project (PD-081): its position automaton has several next states, „Ohne Falle“. */
export const PATTERN_BED: BedState = {
  word: ['pink', 'none'],
  alphabet: ['none', 'pink'],
  stage: stageOfTrap('optional'),
  nondeterminism: 'nextStates',
}

export function createBedStore(initial: BedState = DEFAULT_BED): StoreApi<BedStore> {
  return createStore<BedStore>()((set, get) => ({
    ...initial,
    setWord: (word) => {
      set({ word: word.filter((s) => get().alphabet.includes(s)).slice(0, LIMITS.wordLengthMax) })
    },
    setAlphabet: (kinds) => {
      const alphabet = normalizeAlphabet(['none', ...kinds])
      set({ alphabet, word: get().word.filter((s) => alphabet.includes(s)) })
    },
    setTrap: (trap) => {
      if (get().nondeterminism === undefined) set({ stage: stageOfTrap(trap) })
    },
    setNondeterminism: (nondeterminism) => {
      if (nondeterminism === undefined) {
        // The field disappears, so a saved project stays a plain acceptor.
        const next: { -readonly [K in keyof BedStore]: BedStore[K] } = { ...get() }
        delete next.nondeterminism
        set(next, true)
        return
      }
      set({ nondeterminism, stage: stageOfTrap('optional') })
    },
  }))
}

export const bedContext = (s: BedState): AcceptorContext => ({
  alphabet: s.alphabet,
  trap: trapOfStage(s.stage),
  ...(s.nondeterminism === undefined ? {} : { nondeterminism: s.nondeterminism }),
})
