// Sandbox acceptors (PD-012, concept §3.5 and §5.6): the word to try replaces the world; alphabet and
// level rule (stored as `stage`, ADR-133) belong to the project. Changing the rule keeps the automaton.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { normalizeAlphabet, stageOfTrap, trapOfStage, type AcceptorContext } from '../core/acceptor'
import { LIMITS } from '../core/limits'
import type { AcceptorStage, AcceptorTrap, Word, WordSymbol } from '../core/types'

export interface BedState {
  readonly word: Word
  readonly alphabet: readonly WordSymbol[]
  readonly stage: AcceptorStage
}

export interface BedActions {
  setWord(word: Word): void
  /** Blossom kinds besides „Lücke“ (`none`); symbols outside the new alphabet are removed from the word. */
  setAlphabet(kinds: readonly WordSymbol[]): void
  /** „Mit Falle“ or „Ohne Falle“ (PD-076). */
  setTrap(trap: AcceptorTrap): void
}

export type BedStore = BedState & BedActions

export const DEFAULT_BED: BedState = {
  word: ['pink', 'none', 'pink'],
  alphabet: ['none', 'pink'],
  stage: 'explicit',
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
      set({ stage: stageOfTrap(trap) })
    },
  }))
}

export const bedContext = (s: BedState): AcceptorContext => ({
  alphabet: s.alphabet,
  trap: trapOfStage(s.stage),
})
