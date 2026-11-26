import { describe, expect, it } from 'vitest'
import { prng } from '../../tests/support/prng'
import { runToCompletion } from '../simulation/headless'
import { ACCEPTOR_MAX_STEPS } from '../simulation/level-checker'
import { wordsUpTo, wordWorld, type AcceptorContext } from './acceptor'
import { acceptorOutcome, acceptorsEquivalent, type WordOutcome } from './acceptor-equivalence'
import { ACCEPTOR_STAGES, type Automaton, type Transition, type Word, type WordSymbol } from './types'

const ctx = (
  stage: AcceptorContext['stage'],
  alphabet: WordSymbol[] = ['none', 'pink'],
): AcceptorContext => ({
  alphabet,
  stage,
})

const rule = (id: string, from: string, to: string, symbol: WordSymbol | 'any'): Transition => ({
  id,
  from,
  to,
  conditions: { blossomKind: symbol },
  actions: ['move'],
})

/** Even number of blossoms (two states). */
const even: Automaton = {
  kind: 'acceptor',
  startStateId: 'g',
  states: [
    { id: 'g', name: 'gerade', selectedSensors: ['blossomKind'], accepting: true },
    { id: 'u', name: 'ungerade', selectedSensors: ['blossomKind'], accepting: false },
  ],
  transitions: [
    rule('a', 'g', 'g', 'none'),
    rule('b', 'g', 'u', 'pink'),
    rule('c', 'u', 'u', 'none'),
    rule('d', 'u', 'g', 'pink'),
  ],
}

/** The same language with four states. */
const evenBig: Automaton = {
  kind: 'acceptor',
  startStateId: 'g1',
  states: [
    { id: 'g1', name: 'g1', selectedSensors: ['blossomKind'], accepting: true },
    { id: 'u1', name: 'u1', selectedSensors: ['blossomKind'], accepting: false },
    { id: 'g2', name: 'g2', selectedSensors: ['blossomKind'], accepting: true },
    { id: 'u2', name: 'u2', selectedSensors: ['blossomKind'], accepting: false },
  ],
  transitions: [
    rule('a', 'g1', 'g2', 'none'),
    rule('b', 'g1', 'u1', 'pink'),
    rule('c', 'u1', 'u2', 'none'),
    rule('d', 'u1', 'g2', 'pink'),
    rule('e', 'g2', 'g1', 'none'),
    rule('f', 'g2', 'u2', 'pink'),
    rule('g', 'u2', 'u1', 'none'),
    rule('h', 'u2', 'g1', 'pink'),
  ],
}

/** Only blossoms, silent no (one state). */
const onlyBlossoms: Automaton = {
  kind: 'acceptor',
  startStateId: 'z',
  states: [{ id: 'z', name: 'z', selectedSensors: ['blossomKind'], accepting: true }],
  transitions: [rule('a', 'z', 'z', 'pink')],
}

/** The same language with an explicit trap state. */
const onlyBlossomsTrap: Automaton = {
  kind: 'acceptor',
  startStateId: 'z',
  states: [
    { id: 'z', name: 'z', selectedSensors: ['blossomKind'], accepting: true },
    { id: 'f', name: 'Falle', selectedSensors: ['blossomKind'], accepting: false },
  ],
  transitions: [rule('a', 'z', 'z', 'pink'), rule('b', 'z', 'f', 'none'), rule('c', 'f', 'f', 'any')],
}

describe('acceptorsEquivalent', () => {
  it('finds that different automata can recognize the same language', () => {
    expect(acceptorsEquivalent(even, evenBig, ctx('acceptingStates'))).toEqual({ equivalent: true })
    expect(acceptorsEquivalent(onlyBlossoms, onlyBlossomsTrap, ctx('classic'))).toEqual({ equivalent: true })
  })

  it('returns the shortest distinguishing word, first in alphabet order', () => {
    const odd: Automaton = {
      ...even,
      states: even.states.map((s) => ({ ...s, accepting: s.accepting !== true })),
    }
    expect(acceptorsEquivalent(even, odd, ctx('acceptingStates'))).toEqual({
      equivalent: false,
      shortest: [],
    })
    expect(acceptorsEquivalent(even, onlyBlossomsTrap, ctx('classic'))).toEqual({
      equivalent: false,
      shortest: ['none'],
    })
  })

  it('treats a missing rule as a silent no only where the help stage says so', () => {
    expect(acceptorOutcome(onlyBlossoms, ctx('classic'), ['none'])).toBe('reject')
    expect(acceptorOutcome(onlyBlossoms, ctx('acceptingStates'), ['none'])).toBe('error')
  })
})

// --- Property test: the pair search agrees with running every short word through the engine. ---

function randomAcceptor(seed: number, alphabet: readonly WordSymbol[]): Automaton {
  const r = prng(seed)
  const n = 1 + r.int(4)
  const ids = [...Array(n).keys()].map((i) => `q${String(i)}`)
  const states = ids.map((id) => ({
    id,
    name: id,
    selectedSensors: ['blossomKind' as const],
    ...(r.next() < 0.8 ? { accepting: r.bool() } : {}),
  }))
  const transitions = ids.flatMap((from) =>
    alphabet
      .filter(() => r.next() < 0.85)
      .map((symbol, i) => rule(`${from}-${String(i)}`, from, r.pick(ids), symbol)),
  )
  return { kind: 'acceptor', startStateId: 'q0', states, transitions }
}

function engineOutcome(a: Automaton, context: AcceptorContext, word: Word): WordOutcome {
  const run = runToCompletion(a, wordWorld(word), ACCEPTOR_MAX_STEPS, context)
  return run.status === 'haltedNormally' && run.verdict !== undefined ? run.verdict : 'error'
}

describe('acceptorsEquivalent (property)', () => {
  const alphabets: WordSymbol[][] = [
    ['none', 'pink'],
    ['none', 'pink', 'white'],
  ]
  it('agrees with brute force over all words up to length 8 (pink) or 5 (three symbols)', () => {
    let different = 0
    for (let seed = 1; seed <= 120; seed++) {
      const alphabet = alphabets[seed % 2] ?? ['none', 'pink']
      const stage = ACCEPTOR_STAGES[seed % ACCEPTOR_STAGES.length] ?? 'classic'
      const context = ctx(stage, alphabet)
      const a = randomAcceptor(seed, alphabet)
      const b = randomAcceptor(seed + 1000, alphabet)
      const words = wordsUpTo(alphabet, alphabet.length === 2 ? 8 : 5)
      for (const w of words.slice(0, 40))
        expect(acceptorOutcome(a, context, w)).toBe(engineOutcome(a, context, w))
      const firstDiff = words.find((w) => engineOutcome(a, context, w) !== engineOutcome(b, context, w))
      const result = acceptorsEquivalent(a, b, context)
      if (firstDiff === undefined) {
        // With at most 4 + 4 states, a difference always shows up in a word of length < 8 (3 symbols: < 5 is
        // not guaranteed, so only check that a claimed difference is real).
        if (alphabet.length === 2) expect(result).toEqual({ equivalent: true })
      } else {
        different += 1
        expect(result).toEqual({ equivalent: false, shortest: firstDiff })
      }
      if (!result.equivalent) {
        expect(engineOutcome(a, context, result.shortest)).not.toBe(
          engineOutcome(b, context, result.shortest),
        )
      }
    }
    expect(different).toBeGreaterThan(20)
  })
})
