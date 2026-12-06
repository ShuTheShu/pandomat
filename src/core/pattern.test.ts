// Patterns („Muster“, PD-081, ADR-136): parsing with errors in words, and the two automata of a
// pattern, both checked against JavaScript's own regular expressions on every short word.
import { describe, expect, it } from 'vitest'
import { acceptorsEquivalent } from './acceptor-equivalence'
import { wordsUpTo } from './acceptor'
import { isJump } from './automaton'
import { nfaVerdict, setsOf } from './nfa'
import {
  blockAutomaton,
  fittingWords,
  fitsEmpty,
  litTiles,
  parsePattern,
  parsePatternText,
  patternAutomaton,
  patternText,
  patternTiles,
  patternTokens,
  PATTERN_TOKENS_MAX,
  type PatternNode,
} from './pattern'
import type { Word, WordSymbol } from './types'

const node = (text: string, alphabet?: readonly WordSymbol[]): PatternNode => {
  const result = parsePatternText(text, alphabet)
  if (!result.ok) throw new Error(`${text}: ${result.error.code}`)
  return result.node
}

/** The same pattern as a JavaScript regular expression over the letters L, B, W („B**“ is „B*“ there). */
const reference = (text: string): RegExp => new RegExp(`^(?:${text.replace(/\*+/g, '*')})$`)
const letters = (word: Word): string => patternText(word)

const PATTERNS = [
  'B',
  'BL',
  'B|LL',
  'LB*',
  '(BL)*',
  'BL*',
  '(B|L)*',
  '(B*L*)*',
  '(B*L)*',
  'L*B*',
  '(B|L)*LB',
  '(B|L)*B(B|L)',
  'L*(BL*BL*)*',
  '((B|L)(B|L))*',
  'B**',
  '(B|LW)*W',
]

describe('stored patterns', () => {
  it('reads letters and operators, ignores spaces and writes them back without spaces', () => {
    expect(patternTokens('( B L )*')).toEqual(['(', 'pink', 'none', ')', '*'])
    expect(patternTokens('b|l')).toEqual(['pink', '|', 'none'])
    expect(patternText(['(', 'pink', 'none', ')', '*'])).toBe('(BL)*')
    expect(patternTokens('BX')).toBeUndefined()
  })
})

describe('parsing (errors in words, PD-081)', () => {
  const error = (text: string, alphabet?: readonly WordSymbol[]) => {
    const result = parsePatternText(text, alphabet)
    return result.ok ? undefined : result.error
  }

  it('reports the first error from the left with the token it is about', () => {
    expect(error('')).toEqual({ code: 'empty', at: 0 })
    expect(error('|B')).toEqual({ code: 'missingBeforeOr', at: 0 })
    expect(error('B|')).toEqual({ code: 'missingAfterOr', at: 1 })
    expect(error('B||L')).toEqual({ code: 'missingAfterOr', at: 1 })
    expect(error('(B|)')).toEqual({ code: 'missingAfterOr', at: 2 })
    expect(error('*B')).toEqual({ code: 'starWithoutOperand', at: 0 })
    expect(error('B|*')).toEqual({ code: 'starWithoutOperand', at: 2 })
    expect(error('B()')).toEqual({ code: 'emptyBrackets', at: 1 })
    expect(error('(BL')).toEqual({ code: 'unclosed', at: 0 })
    expect(error('B(')).toEqual({ code: 'unclosed', at: 1 })
    expect(error('BL)')).toEqual({ code: 'unopened', at: 2 })
    expect(error(')')).toEqual({ code: 'unopened', at: 0 })
    expect(error('BW', ['none', 'pink'])).toEqual({ code: 'symbolNotInAlphabet', at: 1 })
    expect(error('B Q')).toEqual({ code: 'symbolNotInAlphabet', at: 1 })
    expect(error('B'.repeat(PATTERN_TOKENS_MAX + 1))).toEqual({ code: 'tooLong', at: PATTERN_TOKENS_MAX })
    expect(parsePattern(['pink'])).toEqual({ ok: true, node: { type: 'symbol', symbol: 'pink', index: 0 } })
  })

  it('accepts every pattern of the path', () => {
    for (const text of PATTERNS) expect(parsePatternText(text).ok, text).toBe(true)
  })

  it('knows the tiles in order and whether the empty word fits', () => {
    expect(patternTiles(node('(BL)*')).map((t) => t.index)).toEqual([1, 2])
    expect(fitsEmpty(node('(BL)*'))).toBe(true)
    expect(fitsEmpty(node('BL*'))).toBe(false)
    expect(fitsEmpty(node('B|L*'))).toBe(true)
  })
})

describe('the two automata of a pattern', () => {
  const words = wordsUpTo(['none', 'pink', 'white'], 7)

  it('the position automaton fits exactly the words the regular expression fits', () => {
    for (const text of PATTERNS) {
      const a = patternAutomaton(node(text))
      const re = reference(text)
      for (const w of words)
        expect(nfaVerdict(a, w), `${text} on ${letters(w)}`).toBe(re.test(letters(w)) ? 'accept' : 'reject')
    }
  })

  it('the block automaton fits the same words, glued with jumps only', () => {
    for (const text of PATTERNS) {
      const a = blockAutomaton(node(text))
      const re = reference(text)
      for (const w of words)
        expect(nfaVerdict(a, w), `${text} on ${letters(w)}`).toBe(re.test(letters(w)) ? 'accept' : 'reject')
      expect(a.states.filter((s) => s.accepting === true)).toHaveLength(1)
    }
  })

  it('lists the words up to length 6 a pattern fits, shortest first', () => {
    expect(fittingWords(node('B|LL'), ['none', 'pink']).map(letters)).toEqual(['B', 'LL'])
    expect(fittingWords(node('(BL)*'), ['none', 'pink']).map(letters)).toEqual(['', 'BL', 'BLBL', 'BLBLBL'])
    expect(fittingWords(node('L*'), ['none', 'pink'], 2).map(letters)).toEqual(['', 'L', 'LL'])
  })

  it('the position automaton has one state per tile and no jumps', () => {
    const a = patternAutomaton(node('(B|L)*LB'))
    expect(a.states.map((s) => s.name)).toEqual(['Anfang', '1', '2', '3', '4'])
    expect(a.transitions.some(isJump)).toBe(false)
    expect(a.states.filter((s) => s.accepting === true).map((s) => s.name)).toEqual(['4'])
  })

  it('„beliebig oft“ always gets a new state: „(B*L)*“ does not fit „Bambus“', () => {
    const a = blockAutomaton(node('(B*L)*'))
    expect(nfaVerdict(a, ['pink'])).toBe('reject')
    expect(nfaVerdict(a, ['pink', 'none'])).toBe('accept')
  })

  it('lights the tiles the last symbol may have been', () => {
    // „(B|L)* L B“ after „Lücke“: the L in the bracket and the L before the last B.
    const a = patternAutomaton(node('(B|L)*LB'))
    const { start, steps } = setsOf(a, ['none'])
    expect(litTiles(start.states)).toEqual([])
    expect(litTiles(steps[0]!.to)).toEqual([3, 6])
  })

  it('two patterns compare like two acceptors, with the shortest word where they differ', () => {
    const context = { alphabet: ['none', 'pink'], trap: 'optional', nondeterminism: 'nextStates' } as const
    const compare = (a: string, b: string) =>
      acceptorsEquivalent(patternAutomaton(node(a)), patternAutomaton(node(b)), context)
    expect(compare('(B|L)*', '(B*L*)*')).toEqual({ equivalent: true })
    expect(compare('(BL)*', 'BL*')).toEqual({ equivalent: false, shortest: [] })
    expect(compare('(B|L)*LB', '(B|L)*B')).toEqual({ equivalent: false, shortest: ['pink'] })
  })
})
