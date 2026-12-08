import { describe, expect, it } from 'vitest'
import {
  backAnswers,
  choiceMistake,
  findRunDone,
  findRunOpenWord,
  nextRowAnswers,
  rowAnswer,
  rowKey,
  rowPosition,
  rowsOf,
  runKeysOf,
  stepBack,
  takeChoice,
  wordRuns,
} from './run-entry'
import type { Automaton, Level, Transition, WordSymbol } from './types'

const reads = (id: string, from: string, to: string, symbol: WordSymbol): Transition => ({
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
const acceptor = (accepting: readonly string[], transitions: Transition[]): Automaton => ({
  kind: 'acceptor',
  startStateId: 'a',
  states: ['a', 'b', 'c'].map((id) => ({
    id,
    name: id.toUpperCase(),
    selectedSensors: ['blossomKind'],
    accepting: accepting.includes(id),
  })),
  transitions,
})

/** „Das vorletzte Zeichen ist ein Bambus“ (L64, L106). */
const secondLast = acceptor(
  ['c'],
  [
    reads('aL', 'a', 'a', 'none'),
    reads('aB', 'a', 'a', 'pink'),
    reads('aBb', 'a', 'b', 'pink'),
    reads('bL', 'b', 'c', 'none'),
    reads('bB', 'b', 'c', 'pink'),
  ],
)

/** „Erst Lücken, dann Bambus“ (L109, L110): A reads gaps and jumps to B, B reads bamboo. */
const gapsThenBamboo = acceptor(
  ['a', 'b'],
  [reads('a0', 'a', 'a', 'none'), jump('ab', 'a', 'b'), reads('b1', 'b', 'b', 'pink')],
)

const levelOf = (program: Automaton, words: WordSymbol[][], all = false): Level => ({
  format: 'pandomat-level',
  schemaVersion: 1,
  id: 'runs',
  revision: 1,
  metadata: { title: 'Läufe', description: 'Trag ein.', difficulty: 1 },
  mode: 'acceptor',
  testCases: [],
  acceptor: {
    alphabet: ['none', 'pink'],
    stage: 'classic',
    nondeterminism: program === gapsThenBamboo ? 'jumps' : 'nextStates',
    words: words.map((word, i) => ({ id: `w${String(i + 1)}`, word, expected: 'accept' })),
  },
  task: { type: 'findRun', program, ...(all ? { all: true as const } : {}) },
})

describe('rows of a run (PD-097)', () => {
  it('writes a row as its start and one token per step, and reads it back column by column', () => {
    const row = rowAnswer('a', [{ kind: 'read', to: 'a' }, { kind: 'jump', to: 'b' }, { kind: 'over' }])
    expect(row).toBe('a,a,>b,!')
    expect(rowPosition(gapsThenBamboo, ['none', 'none'], row)).toEqual({
      state: 'b',
      position: 1,
      here: ['a', 'b'],
      cells: [['a'], ['a', 'b'], []],
      outcome: 'over',
    })
    expect(stepBack(row)).toBe('a,a,>b')
    expect(stepBack('a')).toBe('a')
  })

  it('finishes a row by itself once the word is read and no jump is left', () => {
    expect(rowPosition(secondLast, ['pink', 'none'], 'a,b,c').outcome).toBe('accept')
    expect(rowPosition(secondLast, ['pink', 'none'], 'a,a,a').outcome).toBe('reject')
    // A may still jump at the end of the word: the row stays open until „Lauf endet hier“.
    expect(rowPosition(gapsThenBamboo, ['none'], 'a,a').outcome).toBeUndefined()
    expect(rowPosition(gapsThenBamboo, ['none'], 'a,a,.').outcome).toBe('accept')
    expect(rowPosition(gapsThenBamboo, ['none'], 'a,a,>b').outcome).toBe('accept')
  })

  it('names the mistake of a step the automaton cannot take', () => {
    const word: WordSymbol[] = ['pink', 'none']
    expect(choiceMistake(secondLast, word, 'a', { kind: 'read', to: 'c' })).toEqual({
      kind: 'wrongTarget',
      state: 'a',
      symbol: 'pink',
      to: 'c',
    })
    expect(choiceMistake(secondLast, word, 'a', { kind: 'read', to: 'b' })).toBeUndefined()
    expect(choiceMistake(secondLast, word, 'a', { kind: 'over' })).toEqual({
      kind: 'notOver',
      state: 'a',
      symbol: 'pink',
    })
    expect(choiceMistake(secondLast, word, 'a', { kind: 'end' })).toEqual({ kind: 'notEnd' })
    expect(choiceMistake(secondLast, word, 'a', { kind: 'jump', to: 'b' })).toEqual({
      kind: 'noJump',
      state: 'a',
      to: 'b',
    })
    expect(choiceMistake(secondLast, ['pink', 'pink', 'none'], 'a,b,c', { kind: 'read', to: 'a' })).toEqual({
      kind: 'noRule',
      state: 'c',
      symbol: 'none',
    })
    expect(choiceMistake(secondLast, word, 'a,b,c', { kind: 'read', to: 'a' })).toEqual({ kind: 'wordRead' })
    expect(choiceMistake(secondLast, word, 'a,b,c', { kind: 'over' })).toEqual({ kind: 'wordRead' })
  })

  it('with jumps: a state with a jump left cannot stop, and no run jumps back where it was', () => {
    const word: WordSymbol[] = ['pink']
    // A has no rule for Bambus, but it can jump to B.
    expect(choiceMistake(gapsThenBamboo, word, 'a', { kind: 'over' })).toEqual({
      kind: 'canJump',
      state: 'a',
    })
    expect(choiceMistake(gapsThenBamboo, word, 'a', { kind: 'jump', to: 'b' })).toBeUndefined()
    // After the jump B has no rule for Lücke and no jump: the run is over.
    expect(choiceMistake(gapsThenBamboo, ['none'], 'a,>b', { kind: 'over' })).toBeUndefined()
    const loop = acceptor(['b'], [jump('ab', 'a', 'b'), jump('ba', 'b', 'a')])
    expect(choiceMistake(loop, [], 'a,>b', { kind: 'jump', to: 'a' })).toEqual({
      kind: 'noJump',
      state: 'b',
      to: 'a',
    })
  })

  it('a finished row has the key of its run in `runsOf`', () => {
    expect(runKeysOf(secondLast, ['pink', 'pink', 'none']).sort()).toEqual(['a,a,a,a', 'a,a,b,c', 'a,b,c,!'])
    expect(runKeysOf(gapsThenBamboo, ['none', 'none', 'pink']).sort()).toEqual([
      'a,>b,!',
      'a,a,>b,!',
      'a,a,a,>b,b',
    ])
    // Ending at the end of the word is the run without a further jump.
    expect(runKeysOf(gapsThenBamboo, ['none'])).toContain(rowKey('a,a,.'))
    expect(runKeysOf(gapsThenBamboo, ['none'])).toContain(rowKey('a,a,>b'))
  })
})

describe('words of „Lauf finden“ (PD-097)', () => {
  it('reads the rows of a word up to the first gap', () => {
    expect(rowsOf({ 'run-w1-1': 'a,b', 'run-w1-2': 'a', 'run-w1-4': 'a' }, 'w1')).toEqual(['a,b', 'a'])
  })

  it('a run to Ja: one row, done once it ends in a Ja-state; a row to Nein says so', () => {
    const level = levelOf(secondLast, [['pink', 'none'], ['none']])
    expect(wordRuns(level, 'w1', {})).toEqual({ rows: ['a'], total: 1, found: 0, done: false })
    const nein = { 'run-w1-1': 'a,a,a' }
    expect(wordRuns(level, 'w1', nein).lastProblem).toEqual({ kind: 'noYes', outcome: 'reject', state: 'a' })
    expect(backAnswers(level, 'w1', nein)).toEqual({ 'run-w1-1': 'a,a' })
    expect(nextRowAnswers(level, 'w1', { 'run-w1-1': 'a,b,c' })).toEqual({ 'run-w1-1': 'a,b,c' })
    const found = { 'run-w1-1': 'a,b,c' }
    expect(wordRuns(level, 'w1', found).done).toBe(true)
    expect(findRunDone(level, found)).toBe(false)
    expect(findRunOpenWord(level, found)).toBe('w2')
    expect(findRunDone(level, { ...found, 'run-w2-1': 'a,a' })).toBe(false)
  })

  it('all runs: every run once, a repeated row does not count and blocks the next row', () => {
    const level = levelOf(gapsThenBamboo, [['none', 'pink']], true)
    let answers: Readonly<Record<string, string>> = {}
    const take = (...choices: Parameters<typeof takeChoice>[3][]) => {
      for (const c of choices) {
        const taken = takeChoice(level, 'w1', answers, c)
        if (taken === undefined || 'mistake' in taken)
          throw new Error(`step refused: ${JSON.stringify(taken)}`)
        answers = taken.answers
      }
    }
    take({ kind: 'jump', to: 'b' }, { kind: 'over' })
    expect(wordRuns(level, 'w1', answers)).toMatchObject({ found: 1, total: 2, done: false })
    // A finished row takes no more steps; the next row starts in the start state.
    expect(takeChoice(level, 'w1', answers, { kind: 'over' })).toBeUndefined()
    answers = nextRowAnswers(level, 'w1', answers)
    expect(answers['run-w1-2']).toBe('a')
    take({ kind: 'jump', to: 'b' }, { kind: 'over' })
    expect(wordRuns(level, 'w1', answers).lastProblem).toEqual({ kind: 'again', row: 1 })
    expect(nextRowAnswers(level, 'w1', answers)).toBe(answers)
    answers = backAnswers(level, 'w1', backAnswers(level, 'w1', answers))
    expect(takeChoice(level, 'w1', answers, { kind: 'read', to: 'b' })).toEqual({
      mistake: { kind: 'wrongTarget', state: 'a', symbol: 'none', to: 'b' },
    })
    take({ kind: 'read', to: 'a' }, { kind: 'jump', to: 'b' }, { kind: 'read', to: 'b' })
    expect(wordRuns(level, 'w1', answers)).toMatchObject({ found: 2, total: 2, done: true })
    expect(findRunDone(level, answers)).toBe(true)
    // Once done, nothing changes any more.
    expect(backAnswers(level, 'w1', answers)).toBe(answers)
    expect(takeChoice(level, 'w1', answers, { kind: 'over' })).toBeUndefined()
  })

  it('is nothing for any other kind of task', () => {
    const level: Level = {
      ...levelOf(secondLast, [['pink']]),
      task: { type: 'followRun', program: secondLast },
    }
    expect(findRunDone(level, {})).toBe(false)
    expect(takeChoice(level, 'w1', {}, { kind: 'over' })).toBeUndefined()
    expect(nextRowAnswers(level, 'w1', {})).toEqual({})
  })
})
