// Patterns („Muster“, PD-081, ADR-136): regular expressions over the symbols of a bed. A pattern is
// a row of tokens – symbols, „oder“ (`|`), „beliebig oft“ (`*`) and brackets; one after the other
// needs no token. Files store it as letters (`(BL)*`); the app shows picture tiles.
//
// Two automata come from a pattern, both ordinary acceptors of the engine:
// - the position automaton (Glushkov): one state per symbol tile, no jumps. Its set of states is the
//   set of tiles the last symbol may have been – the app lights exactly these tiles while the panda
//   reads, and runs, checks and comparisons use the machinery of nondeterministic acceptors (PD-079);
// - the block automaton (Thompson): every part of the pattern a block with one start and one end,
//   glued with jumps – the construction the learners do by hand in path 4, chapter 3.
import { WORD_SYMBOLS, wordsUpTo } from './acceptor'
import { canonicalJson } from './canonical'
import { error, type Diagnostic } from './diagnostics'
import { nfaVerdict } from './nfa'
import type { Automaton, AutomatonState, Transition, Word, WordSymbol } from './types'

export const PATTERN_OPERATORS = ['|', '*', '(', ')'] as const
export type PatternOperator = (typeof PATTERN_OPERATORS)[number]
export type PatternToken = WordSymbol | PatternOperator

/** At most this many tokens in a pattern. */
export const PATTERN_TOKENS_MAX = 40

/** The letter of each symbol in stored patterns: „Lücke“, „Bambus“, white bamboo. */
export const PATTERN_LETTERS: Readonly<Record<WordSymbol, string>> = { none: 'L', pink: 'B', white: 'W' }

export const isSymbolToken = (t: PatternToken): t is WordSymbol =>
  (WORD_SYMBOLS as readonly string[]).includes(t)

/** Tokens of a stored pattern; spaces are ignored. Undefined for an unknown character. */
export function patternTokens(text: string): PatternToken[] | undefined {
  const tokens: PatternToken[] = []
  for (const ch of text) {
    if (ch.trim() === '') continue
    if ((PATTERN_OPERATORS as readonly string[]).includes(ch)) {
      tokens.push(ch as PatternOperator)
      continue
    }
    const symbol = WORD_SYMBOLS.find((s) => PATTERN_LETTERS[s] === ch.toUpperCase())
    if (symbol === undefined) return undefined
    tokens.push(symbol)
  }
  return tokens
}

/** The stored form of tokens: letters and operators without spaces. */
export function patternText(tokens: readonly PatternToken[]): string {
  return tokens.map((t) => (isSymbolToken(t) ? PATTERN_LETTERS[t] : t)).join('')
}

/** A parsed pattern. `index` of a symbol is its place in the token row (the tile to light). */
export type PatternNode =
  | { readonly type: 'symbol'; readonly symbol: WordSymbol; readonly index: number }
  | { readonly type: 'seq'; readonly parts: readonly PatternNode[] }
  | { readonly type: 'or'; readonly options: readonly PatternNode[] }
  | { readonly type: 'star'; readonly inner: PatternNode }

/**
 * Why a row of tokens is no pattern. `at` is the token the message is about.
 * - `empty`: nothing at all;
 * - `missingBeforeOr` / `missingAfterOr`: „oder“ with nothing on one side;
 * - `starWithoutOperand`: „beliebig oft“ with nothing before it;
 * - `emptyBrackets`: „( )“;
 * - `unclosed`: a „(“ without its „)“; `unopened`: a „)“ without its „(“;
 * - `symbolNotInAlphabet`: a symbol the beds of the level do not have;
 * - `tooLong`: more than `PATTERN_TOKENS_MAX` tokens.
 */
export const PATTERN_ERRORS = [
  'empty',
  'missingBeforeOr',
  'missingAfterOr',
  'starWithoutOperand',
  'emptyBrackets',
  'unclosed',
  'unopened',
  'symbolNotInAlphabet',
  'tooLong',
] as const
export type PatternErrorCode = (typeof PATTERN_ERRORS)[number]
export interface PatternError {
  readonly code: PatternErrorCode
  readonly at: number
}

export type ParseResult =
  { readonly ok: true; readonly node: PatternNode } | { readonly ok: false; readonly error: PatternError }

class Fail extends Error {
  readonly error: PatternError
  constructor(error: PatternError) {
    super(error.code)
    this.error = error
  }
}

/**
 * Parses tokens by the grammar `or := seq ('|' seq)*`, `seq := item+`, `item := atom '*'*`,
 * `atom := symbol | '(' or ')'`. The first error from the left is reported.
 */
export function parsePattern(tokens: readonly PatternToken[], alphabet?: readonly WordSymbol[]): ParseResult {
  if (tokens.length === 0) return { ok: false, error: { code: 'empty', at: 0 } }
  if (tokens.length > PATTERN_TOKENS_MAX)
    return { ok: false, error: { code: 'tooLong', at: PATTERN_TOKENS_MAX } }
  let i = 0
  const fail = (code: PatternErrorCode, at: number): never => {
    throw new Fail({ code, at })
  }
  const parseOr = (open: number | undefined): PatternNode => {
    const options: PatternNode[] = [parseSeq(open)]
    while (tokens[i] === '|') {
      const bar = i
      i++
      if (i >= tokens.length || tokens[i] === '|' || tokens[i] === ')') fail('missingAfterOr', bar)
      options.push(parseSeq(open))
    }
    const [only, ...more] = options
    return only !== undefined && more.length === 0 ? only : { type: 'or', options }
  }
  const parseSeq = (open: number | undefined): PatternNode => {
    const parts: PatternNode[] = []
    while (i < tokens.length && tokens[i] !== '|' && tokens[i] !== ')') parts.push(parseItem())
    if (parts.length === 0) {
      if (tokens[i] === '|') fail('missingBeforeOr', i)
      if (tokens[i] === ')' && open !== undefined) fail('emptyBrackets', open)
      fail('unopened', i)
    }
    const [only, ...more] = parts
    return only !== undefined && more.length === 0 ? only : { type: 'seq', parts }
  }
  const parseItem = (): PatternNode => {
    let node = parseAtom()
    while (tokens[i] === '*') {
      i++
      node = node.type === 'star' ? node : { type: 'star', inner: node }
    }
    return node
  }
  const parseAtom = (): PatternNode => {
    const token = tokens[i]
    if (token === undefined || token === ')') return fail('unopened', i)
    if (token === '*') return fail('starWithoutOperand', i)
    if (token === '(') {
      const open = i
      i++
      if (tokens[i] === ')') fail('emptyBrackets', open)
      if (i >= tokens.length) fail('unclosed', open)
      const inner = parseOr(open)
      if (tokens[i] !== ')') fail('unclosed', open)
      i++
      return inner
    }
    if (!isSymbolToken(token)) return fail('unopened', i)
    if (alphabet !== undefined && !alphabet.includes(token)) fail('symbolNotInAlphabet', i)
    i++
    return { type: 'symbol', symbol: token, index: i - 1 }
  }
  try {
    const node = parseOr(undefined)
    if (i < tokens.length) fail('unopened', i)
    return { ok: true, node }
  } catch (e) {
    if (e instanceof Fail) return { ok: false, error: e.error }
    throw e
  }
}

/** Parses a stored pattern; an unknown character counts as `symbolNotInAlphabet` at its place. */
export function parsePatternText(text: string, alphabet?: readonly WordSymbol[]): ParseResult {
  const tokens = patternTokens(text)
  if (tokens === undefined) {
    const compact = text.replace(/\s/g, '')
    let at = 0
    while (at < compact.length && patternTokens(compact.charAt(at)) !== undefined) at++
    return { ok: false, error: { code: 'symbolNotInAlphabet', at } }
  }
  return parsePattern(tokens, alphabet)
}

interface Positions {
  readonly nullable: boolean
  readonly first: readonly number[]
  readonly last: readonly number[]
}

/** The symbol tiles of a pattern in order: their token index and symbol. */
export function patternTiles(node: PatternNode): { readonly index: number; readonly symbol: WordSymbol }[] {
  switch (node.type) {
    case 'symbol':
      return [{ index: node.index, symbol: node.symbol }]
    case 'seq':
      return node.parts.flatMap(patternTiles)
    case 'or':
      return node.options.flatMap(patternTiles)
    case 'star':
      return patternTiles(node.inner)
  }
}

/** Whether the pattern fits the empty word. */
export function fitsEmpty(node: PatternNode): boolean {
  return positions(node, new Map()).nullable
}

/** Glushkov's sets: nullable, first and last tiles; fills `follow` (tile → tiles that may come next). */
function positions(node: PatternNode, follow: Map<number, Set<number>>): Positions {
  const add = (from: readonly number[], to: readonly number[]): void => {
    for (const f of from) {
      const set = follow.get(f) ?? new Set<number>()
      for (const t of to) set.add(t)
      follow.set(f, set)
    }
  }
  switch (node.type) {
    case 'symbol':
      return { nullable: false, first: [node.index], last: [node.index] }
    case 'or': {
      const parts = node.options.map((o) => positions(o, follow))
      return {
        nullable: parts.some((p) => p.nullable),
        first: parts.flatMap((p) => p.first),
        last: parts.flatMap((p) => p.last),
      }
    }
    case 'star': {
      const inner = positions(node.inner, follow)
      add(inner.last, inner.first)
      return { nullable: true, first: inner.first, last: inner.last }
    }
    case 'seq': {
      let acc: Positions = { nullable: true, first: [], last: [] }
      for (const part of node.parts) {
        const p = positions(part, follow)
        add(acc.last, p.first)
        acc = {
          nullable: acc.nullable && p.nullable,
          first: acc.nullable ? [...acc.first, ...p.first] : acc.first,
          last: p.nullable ? [...acc.last, ...p.last] : p.last,
        }
      }
      return acc
    }
  }
}

/** Id of the start state of a position automaton; every tile `i` is the state `tile-i`. */
export const PATTERN_START = 'start'
export const tileState = (index: number): string => `tile-${String(index)}`
/** The token index of a state of a position automaton, or undefined for the start. */
export function tileOfState(stateId: string): number | undefined {
  const m = /^tile-(\d+)$/.exec(stateId)
  return m === null ? undefined : Number(m[1])
}

const acceptorState = (id: string, name: string, accepting: boolean): AutomatonState => ({
  id,
  name,
  selectedSensors: ['blossomKind'],
  ...(accepting ? { accepting: true } : {}),
})

/**
 * The position automaton (Glushkov) of a pattern: a start state and one state per symbol tile. A
 * state is a Ja-state if its tile may end the pattern (the start if the pattern fits the empty
 * word). Several rules for one symbol may leave a state; there are no jumps. State names: the start
 * is called `startName`, a tile its number from the left („1“, „2“ …).
 */
export function patternAutomaton(node: PatternNode, startName = 'Anfang'): Automaton {
  const follow = new Map<number, Set<number>>()
  const top = positions(node, follow)
  const tiles = patternTiles(node)
  const symbolOf = new Map(tiles.map((t) => [t.index, t.symbol]))
  const last = new Set(top.last)
  const states: AutomatonState[] = [
    acceptorState(PATTERN_START, startName, top.nullable),
    ...tiles.map((t, n) => acceptorState(tileState(t.index), String(n + 1), last.has(t.index))),
  ]
  const transitions: Transition[] = []
  const rule = (from: string, to: number): void => {
    const symbol = symbolOf.get(to)
    if (symbol === undefined) return
    transitions.push({
      id: `rule-${String(transitions.length + 1)}`,
      from,
      to: tileState(to),
      conditions: { blossomKind: symbol },
      actions: ['move'],
    })
  }
  for (const f of top.first) rule(PATTERN_START, f)
  for (const t of tiles)
    for (const next of [...(follow.get(t.index) ?? [])].sort((a, b) => a - b)) rule(tileState(t.index), next)
  return { kind: 'acceptor', startStateId: PATTERN_START, states, transitions }
}

/** The longest words of the sandbox list „Diese Wörter passen“ (PD-081, concept §4.4). */
export const FITTING_WORDS_LENGTH_MAX = 6

/** Every word up to `maxLength` the pattern fits, shortest first, then in alphabet order. */
export function fittingWords(
  node: PatternNode,
  alphabet: readonly WordSymbol[],
  maxLength = FITTING_WORDS_LENGTH_MAX,
): Word[] {
  const a = patternAutomaton(node)
  return wordsUpTo(alphabet, maxLength).filter((w) => nfaVerdict(a, w) === 'accept')
}

/** The tiles to light for a set of states of the position automaton. */
export function litTiles(states: readonly string[]): number[] {
  return states.map(tileOfState).filter((i): i is number => i !== undefined)
}

/**
 * The block automaton (Thompson) of a pattern, as built by hand in path 4, chapter 3: a symbol is
 * two states with one rule; one after the other a jump from the end of one block to the start of
 * the next; „oder“ a new start with jumps into every option and jumps from every end to a new end;
 * „beliebig oft“ a **new** state that is start and end at once, with a jump into the block and a jump
 * from its end back. The end of the whole pattern is the only Ja-state. States are named „1“, „2“ …
 */
export function blockAutomaton(node: PatternNode): Automaton {
  const states: AutomatonState[] = []
  const transitions: Transition[] = []
  const state = (): string => {
    const id = `q${String(states.length)}`
    states.push(acceptorState(id, String(states.length + 1), false))
    return id
  }
  const jump = (from: string, to: string): void => {
    transitions.push({
      id: `rule-${String(transitions.length + 1)}`,
      from,
      to,
      conditions: { blossomKind: 'any' },
      actions: [],
    })
  }
  const block = (n: PatternNode): { readonly start: string; readonly end: string } => {
    switch (n.type) {
      case 'symbol': {
        const start = state()
        const end = state()
        transitions.push({
          id: `rule-${String(transitions.length + 1)}`,
          from: start,
          to: end,
          conditions: { blossomKind: n.symbol },
          actions: ['move'],
        })
        return { start, end }
      }
      case 'seq': {
        const blocks = n.parts.map(block)
        blocks.forEach((b, k) => {
          const before = blocks[k - 1]
          if (before !== undefined) jump(before.end, b.start)
        })
        const [first] = blocks
        const final = blocks.at(-1)
        // The parser never makes an empty sequence.
        if (first === undefined || final === undefined) throw new Error('blockAutomaton: empty sequence')
        return { start: first.start, end: final.end }
      }
      case 'or': {
        const start = state()
        const blocks = n.options.map(block)
        const end = state()
        for (const b of blocks) jump(start, b.start)
        for (const b of blocks) jump(b.end, end)
        return { start, end }
      }
      case 'star': {
        const hub = state()
        const b = block(n.inner)
        jump(hub, b.start)
        jump(b.end, hub)
        return { start: hub, end: hub }
      }
    }
  }
  const whole = block(node)
  return {
    kind: 'acceptor',
    startStateId: whole.start,
    states: states.map((s) => (s.id === whole.end ? { ...s, accepting: true } : s)),
    transitions,
  }
}

/**
 * Whether `automaton` is exactly the position automaton of the stored pattern – the levels store
 * both (the pattern to show, the automaton to run); state names may be translated.
 */
export function isPositionAutomatonOf(
  automaton: Automaton,
  text: string,
  alphabet?: readonly WordSymbol[],
): boolean {
  const parsed = parsePatternText(text, alphabet)
  if (!parsed.ok) return false
  const expected = patternAutomaton(parsed.node)
  const shape = (a: Automaton) => ({
    ...a,
    states: a.states.map((s) => ({ ...s, name: '' })),
  })
  return canonicalJson(shape(automaton)) === canonicalJson(shape(expected))
}

/**
 * A learner's pattern that does not parse cannot run or be tested (PD-081): `PATTERN_INCOMPLETE`
 * with the parser's error code and token as `reason` and `at`. Empty for a pattern that parses.
 */
export function patternDiagnostics(text: string, alphabet?: readonly WordSymbol[]): Diagnostic[] {
  const parsed = parsePatternText(text, alphabet)
  if (parsed.ok) return []
  return [
    error('PATTERN_INCOMPLETE', { kind: 'automaton' }, { reason: parsed.error.code, at: parsed.error.at }),
  ]
}
