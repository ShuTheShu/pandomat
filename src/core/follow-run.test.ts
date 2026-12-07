// „Mitlaufen“ (PD-085): the columns of a word, how far the learner got, the mistakes of a cell and
// the cells a tap or the hint act on.
import { describe, expect, it } from 'vitest'
import { NO_STATE } from './answers'
import {
  endMistake,
  followCellId,
  followColumns,
  followColumnsOf,
  followDone,
  followEndId,
  followHintIds,
  followOpenCell,
  followOpenWord,
  followProgress,
  setMistakes,
  toggledSet,
} from './follow-run'
import type { Automaton, Level, Transition, WordSymbol } from './types'

const rule = (id: string, from: string, to: string, symbol?: WordSymbol): Transition => ({
  id,
  from,
  to,
  conditions: symbol === undefined ? {} : { blossomKind: symbol },
  actions: symbol === undefined ? [] : ['move'],
})

const acceptor = (states: readonly [string, boolean][], transitions: readonly Transition[]): Automaton => ({
  kind: 'acceptor',
  startStateId: states[0]?.[0] ?? 'A',
  states: states.map(([id, accepting]) => ({ id, name: id, selectedSensors: ['blossomKind'], accepting })),
  transitions,
})

/** „Das vorletzte Zeichen ist ein Bambus“: A guesses, B reads the last symbol, C says Ja. */
const SECOND_LAST = acceptor(
  [
    ['A', false],
    ['B', false],
    ['C', true],
  ],
  [
    rule('aL', 'A', 'A', 'none'),
    rule('aB', 'A', 'A', 'pink'),
    rule('aBb', 'A', 'B', 'pink'),
    rule('bL', 'B', 'C', 'none'),
    rule('bB', 'B', 'C', 'pink'),
  ],
)

/** Only bamboo: a gap leaves no state. */
const ONLY_BAMBOO = acceptor([['A', true]], [rule('a', 'A', 'A', 'pink')])

/** A jumps to B without reading; B reads bamboo into C. */
const JUMPS = acceptor(
  [
    ['A', false],
    ['B', false],
    ['C', true],
  ],
  [rule('j', 'A', 'B'), rule('aL', 'A', 'A', 'none'), rule('bB', 'B', 'C', 'pink')],
)

const level = (program: Automaton, words: Record<string, WordSymbol[]>): Level => ({
  format: 'pandomat-level',
  schemaVersion: 1,
  id: 'follow',
  revision: 1,
  metadata: { title: 'Mitlaufen', description: '', difficulty: 2, author: 'Test', tags: [] },
  mode: 'acceptor',
  testCases: [],
  acceptor: {
    alphabet: ['none', 'pink'],
    stage: 'classic',
    nondeterminism: 'nextStates',
    words: Object.entries(words).map(([id, word]) => ({ id, word, expected: 'reject' })),
  },
  task: { type: 'followRun', program },
})

describe('followColumns', () => {
  it('lists the set after every symbol and the verdict of the last one', () => {
    const columns = followColumns(SECOND_LAST, ['pink', 'pink', 'none'])
    expect(columns.sets).toEqual([['A'], ['A', 'B'], ['A', 'B', 'C'], ['A', 'C']])
    expect(columns.verdict).toBe('accept')
    expect(followColumns(SECOND_LAST, ['pink', 'none', 'none']).verdict).toBe('reject')
  })

  it('ends at the first empty set: nothing more is read, and the answer is Nein', () => {
    const columns = followColumns(ONLY_BAMBOO, ['pink', 'none', 'pink'])
    expect(columns.sets).toEqual([['A'], ['A'], []])
    expect(columns.verdict).toBe('reject')
  })

  it('starts with the jumps of the start state', () => {
    expect(followColumns(JUMPS, ['pink']).sets).toEqual([['A', 'B'], ['C']])
  })
})

describe('followProgress', () => {
  const columns = followColumns(SECOND_LAST, ['pink', 'pink', 'none'])
  const answers = { [followCellId('w', 1)]: 'A,B', [followCellId('w', 2)]: 'A,B,C' }

  it('confirms the right columns from the first one on, and stops at the first wrong one', () => {
    expect(followProgress(columns, 'w', {})).toEqual({
      confirmed: 0,
      columns: 3,
      endRight: false,
      done: false,
    })
    expect(followProgress(columns, 'w', answers).confirmed).toBe(2)
    // A right column after a wrong one does not count: the table is filled in from left to right.
    expect(followProgress(columns, 'w', { ...answers, [followCellId('w', 1)]: 'A' }).confirmed).toBe(0)
  })

  it('counts the end only once every column is right', () => {
    const end = { [followEndId('w')]: 'accept' }
    expect(followProgress(columns, 'w', { ...answers, ...end }).endRight).toBe(false)
    const all = { ...answers, [followCellId('w', 3)]: 'A,C', ...end }
    expect(followProgress(columns, 'w', all)).toEqual({
      confirmed: 3,
      columns: 3,
      endRight: true,
      done: true,
    })
    expect(followProgress(columns, 'w', { ...all, [followEndId('w')]: 'reject' }).done).toBe(false)
  })

  it('asks „Kein Zustand“ for an empty set and nothing after it', () => {
    const empty = followColumns(ONLY_BAMBOO, ['pink', 'none', 'pink'])
    const answers2 = {
      [followCellId('w', 1)]: 'A',
      [followCellId('w', 2)]: NO_STATE,
      [followEndId('w')]: 'reject',
    }
    expect(followProgress(empty, 'w', answers2)).toEqual({
      confirmed: 2,
      columns: 2,
      endRight: true,
      done: true,
    })
  })
})

describe('setMistakes and endMistake', () => {
  it('names a missing state with the rule that reaches it, and a state that stays', () => {
    expect(setMistakes(SECOND_LAST, ['A'], 'pink', ['A'])).toEqual([
      { kind: 'missing', state: 'B', from: 'A', jump: false },
    ])
    expect(setMistakes(SECOND_LAST, ['A'], 'pink', ['B'])[0]).toEqual({
      kind: 'missing',
      state: 'A',
      from: 'A',
      jump: false,
    })
  })

  it('names a state reached by a jump after reading', () => {
    const jumpsOn = acceptor(
      [
        ['A', false],
        ['B', false],
        ['C', true],
      ],
      [rule('aB', 'A', 'B', 'pink'), rule('j', 'B', 'C')],
    )
    expect(setMistakes(jumpsOn, ['A'], 'pink', ['B'])).toEqual([
      { kind: 'missing', state: 'C', from: 'B', jump: true },
    ])
  })

  it('tells a state whose runs are over from one that no rule leads to', () => {
    expect(setMistakes(SECOND_LAST, ['A', 'C'], 'none', ['A', 'B', 'C'])).toEqual([
      { kind: 'extra', state: 'B' },
      { kind: 'over', state: 'C' },
    ])
    expect(setMistakes(SECOND_LAST, ['A'], 'none', ['A'])).toEqual([])
  })

  it('explains the end: the Ja-state in the set, or none', () => {
    expect(endMistake(SECOND_LAST, ['A', 'C'], 'reject')).toEqual({ kind: 'yesState', state: 'C' })
    expect(endMistake(SECOND_LAST, ['A', 'B'], 'accept')).toEqual({ kind: 'noYesState' })
    expect(endMistake(SECOND_LAST, ['A', 'C'], 'accept')).toBeUndefined()
  })
})

describe('the level helpers', () => {
  const two = level(SECOND_LAST, { w1: ['pink', 'none'], w2: ['none'] })

  it('opens the next column, then the end, and the first word not done', () => {
    expect(followOpenCell(two, 'w1', {})).toEqual({ id: 'f-w1-1', end: false, column: 1 })
    const first = { 'f-w1-1': 'A,B' }
    expect(followOpenCell(two, 'w1', first)).toEqual({ id: 'f-w1-2', end: false, column: 2 })
    const columns = { ...first, 'f-w1-2': 'A,C' }
    expect(followOpenCell(two, 'w1', columns)).toEqual({ id: 'f-w1-end', end: true, column: 2 })
    const done = { ...columns, 'f-w1-end': 'accept' }
    expect(followOpenCell(two, 'w1', done)).toBeUndefined()
    expect(followOpenWord(two, {})).toBe('w1')
    expect(followOpenWord(two, done)).toBe('w2')
    expect(followDone(two, done)).toBe(false)
    expect(followDone(two, { ...done, 'f-w2-1': 'A', 'f-w2-end': 'reject' })).toBe(true)
    expect(followOpenWord(two, { ...done, 'f-w2-1': 'A', 'f-w2-end': 'reject' })).toBeUndefined()
  })

  it('knows no columns for another task or an unknown word', () => {
    expect(followColumnsOf(two, 'nope')).toBeUndefined()
    expect(
      followColumnsOf({ ...two, task: { type: 'stateTable', program: SECOND_LAST } }, 'w1'),
    ).toBeUndefined()
    expect(followDone({ ...two, acceptor: { ...two.acceptor!, words: [] } }, {})).toBe(false)
  })

  it('lights the rules from the last right column with the next symbol', () => {
    expect(followHintIds(two, 'w1', {})).toEqual(['aB', 'aBb'])
    expect(followHintIds(two, 'w1', { 'f-w1-1': 'A,B' })).toEqual(['aL', 'bL'])
    // The end is open: no arrows to follow.
    expect(followHintIds(two, 'w1', { 'f-w1-1': 'A,B', 'f-w1-2': 'A,C' })).toEqual([])
    expect(followHintIds(level(JUMPS, { w: ['none'] }), 'w', {})).toEqual(['aL', 'j'])
  })

  it('ticks and unticks: one state with one next state per symbol, a set otherwise', () => {
    expect(toggledSet(SECOND_LAST, '', 'B', false)).toBe('B')
    expect(toggledSet(SECOND_LAST, 'B', 'A', false)).toBe('A,B')
    expect(toggledSet(SECOND_LAST, 'A,B', 'A', false)).toBe('B')
    expect(toggledSet(SECOND_LAST, 'B', 'B', false)).toBe('')
    expect(toggledSet(SECOND_LAST, NO_STATE, 'C', false)).toBe('C')
    expect(toggledSet(SECOND_LAST, 'A,B', NO_STATE, false)).toBe(NO_STATE)
    expect(toggledSet(SECOND_LAST, NO_STATE, NO_STATE, false)).toBe('')
    expect(toggledSet(SECOND_LAST, 'A', 'B', true)).toBe('B')
    expect(toggledSet(SECOND_LAST, 'B', 'B', true)).toBe('')
  })
})
