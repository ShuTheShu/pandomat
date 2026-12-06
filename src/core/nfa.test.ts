// Nondeterministic acceptors (PD-079, ADR-135): sets of states, jumps, runs and choices.
import { describe, expect, it } from 'vitest'
import { wordsUpTo } from './acceptor'
import { acceptorOutcome, acceptorsEquivalent } from './acceptor-equivalence'
import { validateAutomaton } from './automaton'
import { codesOf } from './diagnostics'
import {
  acceptingRun,
  choicesAt,
  isJump,
  isNondeterministic,
  jumpClosure,
  nfaVerdict,
  readSymbol,
  runsOf,
  setsOf,
  startSet,
  statesAfter,
} from './nfa'
import type { AcceptorContext } from './acceptor'
import type { Automaton, Transition, Word, WordSymbol } from './types'

const L: WordSymbol = 'none'
const B: WordSymbol = 'pink'

const rule = (id: string, from: string, to: string, symbol: WordSymbol | 'any'): Transition => ({
  id,
  from,
  to,
  conditions: { blossomKind: symbol },
  actions: ['move'],
})
const jump = (id: string, from: string, to: string): Transition => ({
  id,
  from,
  to,
  conditions: { blossomKind: 'any' },
  actions: [],
})
const acceptor = (
  start: string,
  ja: readonly string[],
  states: readonly string[],
  transitions: Transition[],
): Automaton => ({
  kind: 'acceptor',
  startStateId: start,
  states: states.map((id) => ({
    id,
    name: id,
    selectedSensors: ['blossomKind'],
    accepting: ja.includes(id),
  })),
  transitions,
})

/** „Das vorletzte Zeichen ist ein Bambus“ (concept §3): A stays, goes to B on Bambus; B to C. */
const SECOND_LAST = acceptor(
  'A',
  ['C'],
  ['A', 'B', 'C'],
  [
    rule('aL', 'A', 'A', L),
    rule('aB', 'A', 'A', B),
    rule('aBb', 'A', 'B', B),
    rule('bL', 'B', 'C', L),
    rule('bB', 'B', 'C', B),
  ],
)
/** „Mindestens ein Bambus“ (1.3): two runs meet in B. */
const AT_LEAST_ONE = acceptor(
  'A',
  ['B'],
  ['A', 'B'],
  [rule('aL', 'A', 'A', L), rule('aB', 'A', 'A', B), rule('aBb', 'A', 'B', B), rule('bAny', 'B', 'B', 'any')],
)
/** 1.K: both states go to both states on Bambus – the runs double with every symbol. */
const DOUBLING = acceptor(
  'A',
  ['B'],
  ['A', 'B'],
  [rule('aa', 'A', 'A', B), rule('ab', 'A', 'B', B), rule('ba', 'B', 'A', B), rule('bb', 'B', 'B', B)],
)
/** „Entweder – oder“ with jumps: S jumps to „only bamboo“ (P) and to „even gaps“ (E0/E1). */
const EITHER = acceptor(
  'S',
  ['P', 'E0'],
  ['S', 'P', 'E0', 'E1'],
  [
    jump('sp', 'S', 'P'),
    jump('se', 'S', 'E0'),
    rule('pB', 'P', 'P', B),
    rule('e0L', 'E0', 'E1', L),
    rule('e0B', 'E0', 'E0', B),
    rule('e1L', 'E1', 'E0', L),
    rule('e1B', 'E1', 'E1', B),
  ],
)
/** A jump cycle: A and B jump to each other; B reads Bambus to C. */
const CYCLE = acceptor(
  'A',
  ['C'],
  ['A', 'B', 'C'],
  [jump('ab', 'A', 'B'), jump('ba', 'B', 'A'), rule('bB', 'B', 'C', B)],
)

const NFA: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'optional', nondeterminism: 'nextStates' }
const EPS: AcceptorContext = { ...NFA, nondeterminism: 'jumps' }
const DFA: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'optional' }

describe('several next states: one set of states after another (PD-079)', () => {
  it('reads the symbol for every state at once and drops a state without a rule', () => {
    const { start, steps } = setsOf(SECOND_LAST, [B, B, L])
    expect(start.states).toEqual(['A'])
    expect(steps.map((s) => s.to)).toEqual([
      ['A', 'B'],
      ['A', 'B', 'C'],
      ['A', 'C'],
    ])
    const third = readSymbol(SECOND_LAST, ['A', 'B', 'C'], L)
    expect(third.moves.map((m) => m.transitionId)).toEqual(['aL', 'bL'])
    expect(third.dropped).toEqual(['C'])
    expect(statesAfter(SECOND_LAST, [B, B, L], 0)).toEqual(['A'])
    expect(statesAfter(SECOND_LAST, [B, B, L], 2)).toEqual(['A', 'B', 'C'])
  })

  it('says Ja if one state of the last set is a Ja-state, and Nein when no run ends there', () => {
    expect(nfaVerdict(SECOND_LAST, [B, L])).toBe('accept')
    expect(nfaVerdict(SECOND_LAST, [B, L, L])).toBe('reject')
    expect(nfaVerdict(SECOND_LAST, [])).toBe('reject')
    // The second symbol from the end is a bamboo – for every word up to length 6.
    for (const word of wordsUpTo(['none', 'pink'], 6)) {
      expect(nfaVerdict(SECOND_LAST, word)).toBe(word.length >= 2 && word.at(-2) === B ? 'accept' : 'reject')
    }
  })

  it('is empty once every run is over', () => {
    const dead = acceptor('A', ['A'], ['A'], [rule('aB', 'A', 'A', B)])
    expect(setsOf(dead, [L, B]).steps.map((s) => s.to)).toEqual([[]])
    expect(nfaVerdict(dead, [L, B])).toBe('reject')
  })
})

describe('runs: the definition of acceptance (10.14)', () => {
  it('lists every run in program order, with the runs that are over', () => {
    const { runs, count, more } = runsOf(SECOND_LAST, [B, L, L])
    expect(count).toBe(2)
    expect(more).toBe(false)
    expect(runs.map((r) => r.states)).toEqual([
      ['A', 'A', 'A', 'A'],
      ['A', 'B', 'C'],
    ])
    expect(runs.map((r) => [r.over, r.accepted])).toEqual([
      [false, false],
      [true, false],
    ])
  })

  it('ends the runs exactly in the states of the set (1.3: two runs meet in B)', () => {
    const word: Word = [B, B, L]
    const { runs } = runsOf(AT_LEAST_ONE, word)
    expect(runs.map((r) => r.states.join(''))).toEqual(['AAAA', 'AABB', 'ABBB'])
    expect(runs.map((r) => r.states[2])).toEqual(['A', 'B', 'B'])
    expect(statesAfter(AT_LEAST_ONE, word, 2)).toEqual(['A', 'B'])
  })

  it('doubles with every symbol while the set stays at two states (1.K)', () => {
    const word: Word = [B, B, B, B]
    expect(runsOf(DOUBLING, word).count).toBe(16)
    expect(runsOf(DOUBLING, word).runs).toHaveLength(16)
    expect(runsOf(DOUBLING, [...word, B]).runs).toHaveLength(16)
    expect(runsOf(DOUBLING, [...word, B]).count).toBe(32)
    expect(statesAfter(DOUBLING, word, 4)).toEqual(['A', 'B'])
  })

  it('accepts exactly when one run ends in a Ja-state', () => {
    for (const a of [SECOND_LAST, AT_LEAST_ONE, DOUBLING, EITHER, CYCLE]) {
      for (const word of wordsUpTo(['none', 'pink'], 5)) {
        const some = runsOf(a, word, Number.MAX_SAFE_INTEGER).runs.some((r) => r.accepted)
        expect(nfaVerdict(a, word)).toBe(some ? 'accept' : 'reject')
      }
    }
  })

  it('shows one run to Ja: a real run, the first in program order', () => {
    const run = acceptingRun(SECOND_LAST, [B, B, L])
    expect(run?.states).toEqual(['A', 'A', 'B', 'C'])
    expect(run?.moves.map((m) => m.transitionId)).toEqual(['aB', 'aBb', 'bL'])
    expect(acceptingRun(SECOND_LAST, [B, L, L])).toBeUndefined()
    for (const a of [SECOND_LAST, AT_LEAST_ONE, EITHER, CYCLE]) {
      for (const word of wordsUpTo(['none', 'pink'], 5)) {
        const shown = acceptingRun(a, word)
        if (shown === undefined) continue
        const read = shown.moves.filter(
          (m) => a.transitions.find((t) => t.id === m.transitionId)?.actions.length === 1,
        )
        expect(read).toHaveLength(word.length)
        shown.moves.forEach((m, i) => {
          const t = a.transitions.find((x) => x.id === m.transitionId)
          expect([t?.from, t?.to]).toEqual([shown.states[i], shown.states[i + 1]])
        })
        expect(a.states.find((s) => s.id === shown.states.at(-1))?.accepting).toBe(true)
      }
    }
  })
})

describe('jumps without reading (ε)', () => {
  it('a jump has no action and reads nothing', () => {
    expect(isJump(jump('j', 'A', 'B'))).toBe(true)
    expect(isJump(rule('r', 'A', 'B', 'any'))).toBe(false)
    expect(isJump({ ...jump('j', 'A', 'B'), conditions: { blossomKind: 'pink' } })).toBe(false)
  })

  it('follows jumps within the step, also from the start, and a cycle cannot hang', () => {
    expect(startSet(EITHER).states).toEqual(['S', 'P', 'E0'])
    expect(startSet(EITHER).via).toEqual({
      P: { from: 'S', transitionId: 'sp', to: 'P' },
      E0: { from: 'S', transitionId: 'se', to: 'E0' },
    })
    expect(jumpClosure(CYCLE, ['A']).states).toEqual(['A', 'B'])
    expect(nfaVerdict(CYCLE, [B])).toBe('accept')
    expect(acceptingRun(CYCLE, [B])?.states).toEqual(['A', 'B', 'C'])
    expect(runsOf(CYCLE, [B]).count).toBeLessThan(10)
  })

  it('glues two languages together: „Nur Bambus“ or an even number of gaps', () => {
    for (const word of wordsUpTo(['none', 'pink'], 6)) {
      const onlyBamboo = word.every((s) => s === B)
      const evenGaps = word.filter((s) => s === L).length % 2 === 0
      expect(nfaVerdict(EITHER, word)).toBe(onlyBamboo || evenGaps ? 'accept' : 'reject')
    }
  })
})

describe('choose yourself („Selbst wählen“)', () => {
  it('offers the rules for the symbol and the jumps; at the end the jumps and ending', () => {
    expect(choicesAt(SECOND_LAST, 'A', B).map((c) => (c.kind === 'rule' ? c.transition.id : c.kind))).toEqual(
      ['aB', 'aBb'],
    )
    expect(choicesAt(SECOND_LAST, 'A', L)).toHaveLength(1)
    expect(choicesAt(SECOND_LAST, 'C', L)).toEqual([])
    expect(choicesAt(SECOND_LAST, 'C', undefined)).toEqual([])
    expect(
      choicesAt(EITHER, 'S', undefined).map((c) => (c.kind === 'rule' ? c.transition.id : c.kind)),
    ).toEqual(['sp', 'se', 'end'])
  })
})

describe('validation and equivalence with nondeterminism', () => {
  it('allows several rules for one symbol only where the level allows it', () => {
    expect(codesOf(validateAutomaton(SECOND_LAST, DFA).errors)).toContain('OVERLAPPING_TRANSITIONS')
    expect(validateAutomaton(SECOND_LAST, NFA).errors).toEqual([])
    expect(isNondeterministic(NFA)).toBe(true)
    expect(isNondeterministic(DFA)).toBe(false)
  })

  it('allows jumps only with `jumps`; a jump that reads a symbol is no jump', () => {
    expect(codesOf(validateAutomaton(EITHER, NFA).errors)).toEqual(['JUMP_NOT_ALLOWED'])
    expect(codesOf(validateAutomaton(EITHER, DFA).errors)).toEqual(['JUMP_NOT_ALLOWED'])
    expect(validateAutomaton(EITHER, EPS).errors).toEqual([])
    const reading = {
      ...EITHER,
      transitions: [{ ...jump('sp', 'S', 'P'), conditions: { blossomKind: 'pink' as const } }],
    }
    expect(codesOf(validateAutomaton(reading, EPS).errors)).toEqual(['ACCEPTOR_ACTION_NOT_ALLOWED'])
  })

  it('a jump never covers a symbol: no rule for a symbol stays a missing rule „Mit Falle“', () => {
    const report = validateAutomaton(EITHER, { alphabet: ['none', 'pink'], trap: 'required' })
    expect(codesOf(report.warnings)).toContain('ACCEPTOR_INCOMPLETE')
  })

  it('compares an NFA with a DFA by sets of states (the conversion on the fly)', () => {
    const dfa = acceptor(
      'a',
      ['ab', 'bb'],
      ['a', 'b', 'ab', 'bb'],
      [
        rule('1', 'a', 'a', L),
        rule('2', 'a', 'b', B),
        rule('3', 'b', 'ab', L),
        rule('4', 'b', 'bb', B),
        rule('5', 'ab', 'a', L),
        rule('6', 'ab', 'b', B),
        rule('7', 'bb', 'ab', L),
        rule('8', 'bb', 'bb', B),
      ],
    )
    expect(acceptorsEquivalent(SECOND_LAST, dfa, NFA)).toEqual({ equivalent: true })
    expect(acceptorsEquivalent(SECOND_LAST, AT_LEAST_ONE, NFA)).toEqual({ equivalent: false, shortest: [B] })
    expect(acceptorOutcome(SECOND_LAST, NFA, [B, L])).toBe('accept')
    expect(acceptorOutcome(EITHER, EPS, [L])).toBe('reject')
  })
})
