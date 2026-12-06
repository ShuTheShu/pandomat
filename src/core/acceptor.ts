// Acceptors (DEA) on generated beds (PD-012, ADR-040). An acceptor is a restricted automaton of the
// same engine: every state reads the symbol under the panda with `blossomKind`, every rule moves one
// cell forward, and the verdict depends on the state in which the word ends.
import { readSensor } from './sensors'
import type { AcceptorStage, AutomatonState, Blossom, Verdict, Word, WordSymbol, World } from './types'

/** Canonical order of the symbols; an alphabet is always a subsequence of it. */
export const WORD_SYMBOLS = ['none', 'pink', 'white'] as const satisfies readonly WordSymbol[]

/** Rules of one help stage. Engine, checker, diagnostics and UI only ever ask this function. */
export interface AcceptorRules {
  /** The UI shows the implicit "vorwärts" at every rule. */
  readonly showReadMove: boolean
  /**
   * „Ausführlich“ writes the rules with the sensors the panda reads – „Auf Bambus“ (or „Bambus?“)
   * and „Felsen vorne“ – instead of the symbol alone (PD-075). Display only, like `showReadMove`.
   */
  readonly sensorRules: boolean
  /** `decide`: every state must say yes or no for the end of the word; otherwise missing = no. */
  readonly endOfWord: 'decide' | 'defaultReject'
  /** `error`: a missing rule is a runtime error (like Mealy); `reject`: silent "no". */
  readonly missingRule: 'error' | 'reject'
  /** A level only counts as completed when no case is open (missing rule or end-of-word decision). */
  readonly completeToFinish: boolean
}

const RULES: Readonly<Record<AcceptorStage, AcceptorRules>> = {
  explicit: {
    showReadMove: true,
    sensorRules: true,
    endOfWord: 'decide',
    missingRule: 'error',
    completeToFinish: true,
  },
  readsForward: {
    showReadMove: false,
    sensorRules: false,
    endOfWord: 'decide',
    missingRule: 'error',
    completeToFinish: true,
  },
  acceptingStates: {
    showReadMove: false,
    sensorRules: false,
    endOfWord: 'defaultReject',
    missingRule: 'error',
    completeToFinish: true,
  },
  classic: {
    showReadMove: false,
    sensorRules: false,
    endOfWord: 'defaultReject',
    missingRule: 'reject',
    completeToFinish: false,
  },
}

/** The single definition of the help stages (concept §3.4). */
export function acceptorRules(stage: AcceptorStage): AcceptorRules {
  return RULES[stage]
}

/** Alphabet and help stage an acceptor is checked and run with (from the level or the project). */
export interface AcceptorContext {
  readonly alphabet: readonly WordSymbol[]
  readonly stage: AcceptorStage
}

export const DEFAULT_ACCEPTOR_CONTEXT: AcceptorContext = { alphabet: ['none', 'pink'], stage: 'explicit' }

/** Row of the bed in a generated world; the panda starts at x = 0 and looks east. */
export const BED_ROW = 1

/**
 * The bed of a word (concept §2.2): the word in row 1, an empty end-of-word cell behind it, then a
 * rock. Width `max(3, n + 2)`, height 3. The rock breaks the torus ring, so the panda never wraps.
 * Beds are generated, never stored or edited, so they are not bound to `worldMaxSize`.
 */
export function wordWorld(word: Word): World {
  const n = word.length
  const width = Math.max(3, n + 2)
  const blossoms: Blossom[] = []
  word.forEach((symbol, x) => {
    if (symbol === 'pink') blossoms.push({ x, y: BED_ROW })
    if (symbol === 'white') blossoms.push({ x, y: BED_ROW, kind: 'white' })
  })
  return {
    width,
    height: 3,
    topology: 'torus',
    panda: { x: 0, y: BED_ROW, direction: 'east' },
    rocks: [{ x: n + 1, y: BED_ROW }],
    bonsais: [],
    blossoms,
  }
}

/** The word of a generated bed (display and tests); undefined for other worlds. */
export function readWord(world: World): Word | undefined {
  const rock = world.rocks.find((r) => r.y === BED_ROW)
  if (rock === undefined || world.rocks.length !== 1 || world.height !== 3) return undefined
  const word: WordSymbol[] = []
  for (let x = 0; x < rock.x - 1; x++) {
    const blossom = world.blossoms.find((b) => b.x === x && b.y === BED_ROW)
    word.push(blossom === undefined ? 'none' : (blossom.kind ?? 'pink'))
  }
  return word
}

/** The word is completely read when the panda stands on the end-of-word cell in front of the rock. */
export function isEndOfWord(world: World): boolean {
  return readSensor(world, 'rockFront') === true
}

/** Verdict in a state at the end of the word; undefined while the end is not decided (stages 1-2). */
export function endVerdict(state: AutomatonState | undefined, rules: AcceptorRules): Verdict | undefined {
  if (state?.accepting === true) return 'accept'
  if (state?.accepting === false) return 'reject'
  return rules.endOfWord === 'decide' ? undefined : 'reject'
}

/** All words up to `maxLength`, shortest first, then in alphabet order. */
export function wordsUpTo(alphabet: readonly WordSymbol[], maxLength: number): Word[] {
  const result: Word[] = [[]]
  let layer: Word[] = [[]]
  for (let length = 1; length <= maxLength; length++) {
    layer = layer.flatMap((w) => alphabet.map((s) => [...w, s]))
    result.push(...layer)
  }
  return result
}

/** Stable text key of a word (duplicates, lookups). */
export const wordKey = (word: Word): string => word.join(',')

/** Alphabet in canonical order without duplicates. */
export function normalizeAlphabet(symbols: readonly WordSymbol[]): WordSymbol[] {
  return WORD_SYMBOLS.filter((s) => symbols.includes(s))
}
