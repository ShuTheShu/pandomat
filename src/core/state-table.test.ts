// „Zustandstabelle“ (PD-083): the rows are the reachable sets of states in a fixed order; a row
// appears once a correct cell reaches it.
import { describe, expect, it } from 'vitest'
import { wordsUpTo } from './acceptor'
import { nfaVerdict } from './nfa'
import {
  jumpCellMistakes,
  jumpTable,
  jumpTableAnswers,
  jumpTableProgress,
  rowName,
  stateTable,
  STATE_TABLE_ROWS_MAX,
  TABLE_NO,
  TABLE_YES,
  tableAnswers,
  tableCellId,
  tableEndId,
  tableProgress,
  tableReachId,
  taskTable,
  taskTableProgress,
} from './state-table'
import type { Automaton, Level, Transition, WordSymbol } from './types'

const L: WordSymbol = 'none'
const B: WordSymbol = 'pink'
const ALPHABET = [L, B] as const

const rule = (id: string, from: string, to: string, symbol: WordSymbol | 'any'): Transition => ({
  id,
  from,
  to,
  conditions: { blossomKind: symbol },
  actions: [],
})
const jump = (id: string, from: string, to: string): Transition => ({
  ...rule(id, from, to, 'any'),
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
  transitions: transitions.map((t) =>
    t.actions.length === 0 && t.conditions.blossomKind !== 'any' ? { ...t, actions: ['move'] } : t,
  ),
})

/** „Das vorletzte Zeichen ist ein Bambus“: A stays, goes to B on Bambus; B to C. */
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

describe('state table (PD-083)', () => {
  it('lists the reachable sets breadth first, with the next row per symbol and Ja', () => {
    const table = stateTable(SECOND_LAST, ALPHABET)
    // The columns read like the rule table: bamboo first, the gap last (PD-095).
    expect(table?.alphabet).toEqual([B, L])
    expect(table?.rows.map((r) => r.set.join('+'))).toEqual(['A', 'A+B', 'A+B+C', 'A+C'])
    expect(table?.rows.map((r) => r.next)).toEqual([
      [1, 0],
      [2, 3],
      [2, 3],
      [1, 0],
    ])
    expect(table?.rows.map((r) => r.accepting)).toEqual([false, false, true, true])
  })

  it('read as an automaton with one rule per symbol, it says what the NFA says', () => {
    const table = stateTable(SECOND_LAST, ALPHABET)
    if (table === undefined) throw new Error('no table')
    for (const word of wordsUpTo(ALPHABET, 6)) {
      const row = word.reduce((r, symbol) => table.rows[r]?.next[table.alphabet.indexOf(symbol)] ?? 0, 0)
      expect(table.rows[row]?.accepting ? 'accept' : 'reject').toBe(nfaVerdict(SECOND_LAST, word))
    }
  })

  it('has a row for the empty set and follows jumps', () => {
    // „Das Wort beginnt mit Bambus“: a gap first leaves no run; the start jumps to S.
    const startsWithB = acceptor(
      'Q',
      ['T'],
      ['Q', 'S', 'T'],
      [jump('j', 'Q', 'S'), rule('s', 'S', 'T', B), rule('tL', 'T', 'T', L), rule('tB', 'T', 'T', B)],
    )
    const table = stateTable(startsWithB, ALPHABET)
    expect(table?.rows.map((r) => r.set.join('+'))).toEqual(['Q+S', 'T', ''])
    expect(rowName([], 'Kein Zustand', (id) => id)).toBe('Kein Zustand')
    expect(rowName(['A', 'B'], 'Kein Zustand', (id) => `«${id}»`)).toBe('«A»+«B»')
  })

  it('is too big beyond the row limit', () => {
    // The n-th last symbol is a bamboo: 2^n sets.
    const states = ['A', 'B', 'C', 'D', 'E']
    const nthLast = acceptor('A', ['E'], states, [
      rule('aL', 'A', 'A', L),
      rule('aB', 'A', 'A', B),
      rule('aBb', 'A', 'B', B),
      ...['B', 'C', 'D'].flatMap((s, i) => [
        rule(`${s}L`, s, states[i + 2] ?? 'E', L),
        rule(`${s}B`, s, states[i + 2] ?? 'E', B),
      ]),
    ])
    expect(stateTable(nthLast, ALPHABET)).toBeUndefined()
    expect(stateTable(nthLast, ALPHABET, 16)?.rows).toHaveLength(16)
    expect(STATE_TABLE_ROWS_MAX).toBe(8)
  })

  it('shows a row once a correct cell reaches it, and is complete when every cell is right', () => {
    const table = stateTable(SECOND_LAST, ALPHABET)
    if (table === undefined) throw new Error('no table')
    expect(tableProgress(table, {})).toMatchObject({ shown: [0], complete: false })
    // A wrong cell leads nowhere; the right one shows its row.
    expect(tableProgress(table, { [tableCellId(0, B)]: 'A' }).shown).toEqual([0])
    const first = { [tableCellId(0, L)]: 'A', [tableCellId(0, B)]: 'A,B', [tableEndId(0)]: TABLE_NO }
    const progress = tableProgress(table, first)
    expect(progress.shown).toEqual([0, 1])
    expect([...progress.correct]).toEqual([tableCellId(0, B), tableCellId(0, L), tableEndId(0)])
    // An answer for a row not reached yet counts only once the row is shown.
    const ahead = { ...first, [tableCellId(2, L)]: 'A,C' }
    expect(tableProgress(table, ahead).correct.has(tableCellId(2, L))).toBe(false)
    const all = Object.fromEntries(tableAnswers(table))
    expect(tableProgress(table, all)).toMatchObject({ shown: [0, 1, 2, 3], complete: true })
    expect(all[tableEndId(3)]).toBe(TABLE_YES)
    // The empty set is answered as „-“, never as an empty string (no answer yet).
    expect(tableProgress(table, { ...all, [tableCellId(3, L)]: '' }).complete).toBe(false)
  })
})

describe('Sprungtabelle (PD-098)', () => {
  // „Erst Lücken, dann Bambus“: A reads gaps and jumps to B, B reads bamboo; both say Ja.
  const GAPS_THEN_BAMBOO = acceptor(
    'A',
    ['A', 'B'],
    ['A', 'B'],
    [rule('a0', 'A', 'A', L), jump('ab', 'A', 'B'), rule('b1', 'B', 'B', B)],
  )
  // A jumps to B, B to C (a chain); only C reads and only C says Ja.
  const CHAIN = acceptor(
    'A',
    ['C'],
    ['A', 'B', 'C'],
    [jump('ab', 'A', 'B'), jump('bc', 'B', 'C'), rule('c1', 'C', 'A', B), rule('a0', 'A', 'C', L)],
  )

  it('has one row per state: reach without reading, the targets of their rules, and Ja', () => {
    const table = jumpTable(GAPS_THEN_BAMBOO, ALPHABET)
    expect(table?.alphabet).toEqual([B, L])
    expect(table?.rows).toEqual([
      { state: 'A', reach: ['A', 'B'], next: [['B'], ['A']], accepting: true },
      { state: 'B', reach: ['B'], next: [['B'], []], accepting: true },
    ])
  })

  it('follows jumps in a row, and the jumps after reading do not count', () => {
    const table = jumpTable(CHAIN, ALPHABET)
    expect(table?.rows.map((r) => [r.reach, r.next, r.accepting])).toEqual([
      [['A', 'B', 'C'], [['A'], ['C']], true],
      [['B', 'C'], [['A'], []], true],
      [['C'], [['A'], []], true],
    ])
  })

  it('read as an automaton without jumps, it says what the automaton says', () => {
    for (const program of [GAPS_THEN_BAMBOO, CHAIN]) {
      const table = jumpTable(program, ALPHABET)
      if (table === undefined) throw new Error('no table')
      const rowOf = (id: string) => table.rows.find((r) => r.state === id)
      for (const word of wordsUpTo(ALPHABET, 5)) {
        let current = [program.startStateId]
        for (const symbol of word)
          current = [
            ...new Set(current.flatMap((id) => rowOf(id)?.next[table.alphabet.indexOf(symbol)] ?? [])),
          ]
        const verdict = current.some((id) => rowOf(id)?.accepting === true) ? 'accept' : 'reject'
        expect(verdict, word.join(',')).toBe(nfaVerdict(program, word))
      }
    }
  })

  it('is too big beyond the row limit', () => {
    const states = Array.from({ length: STATE_TABLE_ROWS_MAX + 1 }, (_, i) => `S${String(i)}`)
    expect(jumpTable(acceptor('S0', [], states, []), ALPHABET)).toBeUndefined()
  })

  it('shows every row from the start, and is complete when every cell is right', () => {
    const table = jumpTable(GAPS_THEN_BAMBOO, ALPHABET)
    if (table === undefined) throw new Error('no table')
    const all = Object.fromEntries(jumpTableAnswers(table))
    expect(all).toEqual({
      [tableReachId(0)]: 'A,B',
      [tableCellId(0, B)]: 'B',
      [tableCellId(0, L)]: 'A',
      [tableEndId(0)]: TABLE_YES,
      [tableReachId(1)]: 'B',
      [tableCellId(1, B)]: 'B',
      [tableCellId(1, L)]: '-',
      [tableEndId(1)]: TABLE_YES,
    })
    const empty = jumpTableProgress(table, {})
    expect(empty.shown).toEqual([0, 1])
    expect(empty.complete).toBe(false)
    const one = jumpTableProgress(table, { [tableReachId(0)]: 'A,B', [tableCellId(0, L)]: 'A,B' })
    expect([...one.correct]).toEqual([tableReachId(0)])
    expect(jumpTableProgress(table, all).complete).toBe(true)
    expect(jumpTableProgress(table, { ...all, [tableEndId(1)]: TABLE_NO }).complete).toBe(false)
  })

  it('names the first mistake of a cell', () => {
    const table = jumpTable(CHAIN, ALPHABET)
    const [a, b] = table?.rows ?? []
    if (a === undefined || b === undefined) throw new Error('no rows')
    expect(jumpCellMistakes(CHAIN, a, 'reach', ['B', 'C'])).toEqual([{ kind: 'missingSelf', state: 'A' }])
    expect(jumpCellMistakes(CHAIN, a, 'reach', ['A', 'B'])).toEqual([
      { kind: 'missingJump', state: 'C', from: 'B' },
    ])
    expect(jumpCellMistakes(CHAIN, b, 'reach', ['A', 'B', 'C'])).toEqual([
      { kind: 'notReachable', state: 'A' },
    ])
    // C reads bamboo to A; A then jumps to B and C, but the column counts the rules only.
    expect(jumpCellMistakes(CHAIN, b, B, [])).toEqual([{ kind: 'missing', state: 'A', from: 'C' }])
    expect(jumpCellMistakes(CHAIN, b, B, ['A', 'B'])).toEqual([{ kind: 'afterJump', state: 'B' }])
    expect(jumpCellMistakes(CHAIN, a, L, ['C', 'A'])).toEqual([{ kind: 'extra', state: 'A' }])
    expect(jumpCellMistakes(CHAIN, a, L, ['C'])).toEqual([])
  })

  it('a level asks for the table of its task: of sets, or with `table: jumps` of states', () => {
    const level = (table?: 'jumps') =>
      ({
        acceptor: { alphabet: [...ALPHABET], stage: 'classic', nondeterminism: 'jumps', words: [] },
        task: { type: 'stateTable', program: GAPS_THEN_BAMBOO, ...(table === undefined ? {} : { table }) },
      }) as unknown as Level
    const sets = taskTable(level())
    const jumps = taskTable(level('jumps'))
    expect(sets?.kind).toBe('sets')
    expect(jumps?.kind).toBe('jumps')
    if (jumps?.kind !== 'jumps') throw new Error('no jump table')
    expect(taskTableProgress(jumps, Object.fromEntries(jumpTableAnswers(jumps.table))).complete).toBe(true)
    expect(taskTable({ ...level(), task: undefined } as unknown as Level)).toBeUndefined()
  })
})
