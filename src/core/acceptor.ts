// Acceptors (DEA) on generated beds (PD-012, ADR-040). An acceptor is a restricted automaton of the
// same engine: every state reads the symbol under the panda with `blossomKind`, every rule moves one
// cell forward, and the verdict depends on the state in which the word ends.
import { readSensor } from './sensors'
import type {
  AcceptorStage,
  AcceptorTrap,
  AutomatonState,
  Nondeterminism,
  Blossom,
  Verdict,
  Word,
  WordSymbol,
  World,
} from './types'

/** Canonical order of the symbols; an alphabet is always a subsequence of it. */
export const WORD_SYMBOLS = ['none', 'pink', 'white'] as const satisfies readonly WordSymbol[]

/**
 * The order of the symbols in every table of rules: bamboo first, the gap last – the rows of the
 * rule table (owner sketch, PD-075) and the columns of the state table (PD-095), so both read alike.
 */
export function tableSymbolOrder(alphabet: readonly WordSymbol[]): readonly WordSymbol[] {
  return [...alphabet.filter((s) => s !== 'none'), ...alphabet.filter((s) => s === 'none')]
}

/**
 * What the level rule „Mit Falle“ / „Ohne Falle“ means (PD-076, ADR-133). Engine, checker,
 * diagnostics and UI only ever ask this function; how the rules are written is a view (`RuleView`)
 * and never changes a result.
 */
export interface AcceptorRules {
  /** `decide`: every state must say Ja or Nein for the end of the word; otherwise open = Nein. */
  readonly endOfWord: 'decide' | 'defaultReject'
  /** `error`: a missing rule is open and a runtime error (like Mealy); `reject`: the rule says „Nein“. */
  readonly missingRule: 'error' | 'reject'
  /** A level only counts as completed when no case is open (missing rule or end-of-word decision). */
  readonly completeToFinish: boolean
  /** Several rules for one symbol are allowed: the automaton follows a set of states (PD-079). */
  readonly nextStates: boolean
  /** Rules that switch state without reading (jumps) are allowed (PD-079). */
  readonly jumps: boolean
}

const RULES: Readonly<Record<AcceptorTrap, AcceptorRules>> = {
  required: {
    endOfWord: 'decide',
    missingRule: 'error',
    completeToFinish: true,
    nextStates: false,
    jumps: false,
  },
  optional: {
    endOfWord: 'defaultReject',
    missingRule: 'reject',
    completeToFinish: false,
    nextStates: false,
    jumps: false,
  },
}

/**
 * The single definition of the level rules „Mit Falle“ and „Ohne Falle“ and of nondeterminism
 * (PD-079). A nondeterministic acceptor is always „Ohne Falle“: a state without a rule drops out of
 * the set, and only a set without a Ja-state says „Nein“.
 */
export function acceptorRules(trap: AcceptorTrap, nondeterminism?: Nondeterminism): AcceptorRules {
  if (nondeterminism === undefined) return RULES[trap]
  return { ...RULES.optional, nextStates: true, jumps: nondeterminism === 'jumps' }
}

/** The rules of an acceptor context (level, project or sandbox). */
export function rulesOf(context: AcceptorContext): AcceptorRules {
  return acceptorRules(context.trap, context.nondeterminism)
}

/**
 * The level rule of a stored `stage` (ADR-133): `classic` is „Ohne Falle“, the former help stages
 * 1-3 are „Mit Falle“. The only place that reads a stage.
 */
export function trapOfStage(stage: AcceptorStage): AcceptorTrap {
  return stage === 'classic' ? 'optional' : 'required'
}

/** The stored `stage` of a level rule; files keep their format (ADR-133). */
export function stageOfTrap(trap: AcceptorTrap): AcceptorStage {
  return trap === 'optional' ? 'classic' : 'explicit'
}

/** Alphabet and level rule an acceptor is checked and run with (from the level or the project). */
export interface AcceptorContext {
  readonly alphabet: readonly WordSymbol[]
  readonly trap: AcceptorTrap
  /** Several next states or jumps (PD-079); missing: a DFA. */
  readonly nondeterminism?: Nondeterminism
}

export const DEFAULT_ACCEPTOR_CONTEXT: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'required' }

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

/** Verdict in a state at the end of the word; undefined while the end is open („Mit Falle“). */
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
