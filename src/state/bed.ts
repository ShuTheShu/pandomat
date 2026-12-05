// Sandbox acceptors (PD-012, concept §3.5 and §5.6): the word to try replaces the world; alphabet and
// help stage belong to the project. Changing the stage keeps the automaton as it is.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { normalizeAlphabet, type AcceptorContext } from '../core/acceptor'
import { LIMITS } from '../core/limits'
import type { AcceptorStage, Word, WordSymbol } from '../core/types'

export interface BedState {
  readonly word: Word
  readonly alphabet: readonly WordSymbol[]
  readonly stage: AcceptorStage
}

export interface BedActions {
  setWord(word: Word): void
  /** Blossom kinds besides „Lücke“ (`none`); symbols outside the new alphabet are removed from the word. */
  setAlphabet(kinds: readonly WordSymbol[]): void
  setStage(stage: AcceptorStage): void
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
    setStage: (stage) => {
      set({ stage })
    },
  }))
}

export const bedContext = (s: BedState): AcceptorContext => ({ alphabet: s.alphabet, stage: s.stage })
