// What the debugger shows about the runs of a nondeterministic acceptor (PD-079): the run chosen so
// far, tried runs, the rows of the Lauf-Tabelle, the run to Ja and the marks of graph and table.
import { describe, expect, it } from 'vitest'
import { wordWorld, type AcceptorContext } from '../core/acceptor'
import type { Automaton, RunView, Transition, Word, WordSymbol } from '../core/types'
import { createRun, stepForward, type Run } from '../simulation/run'
import {
  allRuns,
  chosenMoves,
  chosenStops,
  runMarks,
  runToYes,
  runToYesMoves,
  stopsOf,
  triedRunKey,
  triedRunOf,
  triedRows,
  wordKey,
} from './runs'

const L: WordSymbol = 'none'
const B: WordSymbol = 'pink'
const rule = (id: string, from: string, to: string, symbol: WordSymbol): Transition => ({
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
const states = (ids: readonly string[], yes: string) =>
  ids.map((id) => ({ id, name: id, selectedSensors: ['blossomKind' as const], accepting: id === yes }))

/** „Das vorletzte Zeichen ist Bambus“: A guesses with Bambus, B reads one more symbol, C says Ja. */
const SECOND_LAST: Automaton = {
  kind: 'acceptor',
  startStateId: 'A',
  states: states(['A', 'B', 'C'], 'C'),
  transitions: [
    rule('aL', 'A', 'A', L),
    rule('aB', 'A', 'A', B),
    rule('aBb', 'A', 'B', B),
    rule('bL', 'B', 'C', L),
    rule('bB', 'B', 'C', B),
  ],
}
/** A jumps to B without reading; B reads Bambus to C (Ja). */
const JUMPING: Automaton = {
  kind: 'acceptor',
  startStateId: 'A',
  states: states(['A', 'B', 'C'], 'C'),
  transitions: [jump('ab', 'A', 'B'), rule('bc', 'B', 'C', B)],
}
const NFA: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'optional', nondeterminism: 'nextStates' }
const EPS: AcceptorContext = { ...NFA, nondeterminism: 'jumps' }

function runOf(word: Word, runView: RunView, automaton = SECOND_LAST, acceptor = NFA): Run {
  const created = createRun({ automaton, initialWorld: wordWorld(word), maxSteps: 41, acceptor, runView })
  if (!created.ok) throw new Error(JSON.stringify(created.errors))
  return created.run
}

/** Plays a run with the given choices (one per step); `undefined` steps without a choice. */
function play(run: Run, choices: readonly (string | undefined)[]): Run {
  return choices.reduce((r, c) => stepForward(r, c), run)
}

describe('the run chosen so far („Selbst wählen“)', () => {
  it('lists its stops with the position in the word, and its rules', () => {
    const run = play(runOf([B, L], 'choose'), ['aBb', undefined])
    expect(chosenStops(run)).toEqual([
      { state: 'A', position: 0 },
      { state: 'B', position: 1 },
      { state: 'C', position: 2 },
    ])
    expect(chosenMoves(run)).toEqual(['aBb', 'bL'])
  })

  it('a jump is a stop at the same position', () => {
    const run = play(runOf([B], 'choose', JUMPING, EPS), ['ab', undefined])
    expect(chosenStops(run).map((s) => s.position)).toEqual([0, 0, 1])
  })

  it('a finished run is a tried run with its outcome; a run that goes on is none', () => {
    const start = runOf([B, L], 'choose')
    expect(triedRunOf(start)).toBeUndefined()
    const yes = play(start, ['aBb', undefined])
    expect(triedRunOf(yes)?.outcome).toBe('accept')
    const no = play(start, ['aB', undefined])
    expect(triedRunOf(no)?.outcome).toBe('reject')
    // A run in B on „Lücke, Lücke“ has no rule left after C: it is over.
    const over = play(runOf([B, L, L], 'choose'), ['aBb', undefined, undefined])
    expect(triedRunOf(over)?.outcome).toBe('over')
    expect(triedRunKey(triedRunOf(yes) ?? { stops: [], outcome: 'reject' })).toBe('A@0,B@1,C@2|accept')
    // „Alle Läufe“ has no tried runs.
    expect(triedRunOf(play(runOf([B, L], 'all'), [undefined, undefined]))).toBeUndefined()
  })

  it('the word of a run is its key for tried runs', () => {
    expect(wordKey(runOf([B, L], 'choose'))).toBe('pink,none')
  })
})

describe('the Lauf-Tabelle', () => {
  it('all runs as rows, with the sets per column and the count', () => {
    const all = allRuns(SECOND_LAST, [B, L])
    expect(all.count).toBe(2)
    expect(all.more).toBe(false)
    expect(all.rows).toEqual([
      { cells: [['A'], ['A'], ['A']], accepted: false },
      { cells: [['A'], ['B'], ['C']], accepted: true },
    ])
    expect(all.sets).toEqual([['A'], ['A', 'B'], ['A', 'C']])
  })

  it('a run that ends early is over in the column after its last state', () => {
    const all = allRuns(SECOND_LAST, [B, L, L])
    expect(all.rows.find((r) => r.overAt !== undefined)).toEqual({
      cells: [['A'], ['B'], ['C'], []],
      accepted: false,
      overAt: 3,
    })
  })

  it('stops of a run with a jump share a column; tried runs become rows', () => {
    const moves = JUMPING.transitions.map((t) => ({ from: t.from, transitionId: t.id, to: t.to }))
    const path = { states: ['A', 'B', 'C'], moves, over: false, accepted: true }
    const stops = stopsOf(JUMPING, path)
    expect(stops).toEqual([
      { state: 'A', position: 0 },
      { state: 'B', position: 0 },
      { state: 'C', position: 1 },
    ])
    expect(triedRows([{ stops, outcome: 'accept' }], [B])).toEqual([
      { cells: [['A', 'B'], ['C']], accepted: true },
    ])
    expect(triedRows([{ stops: stops.slice(0, 2), outcome: 'over' }], [B])[0]?.overAt).toBe(1)
  })
})

describe('the run to Ja and the marks (10.18)', () => {
  it('after Ja in „Alle Läufe“ one run to Ja lights up', () => {
    const run = play(runOf([B, L], 'all'), [undefined, undefined])
    expect(run.snapshot.verdict).toBe('accept')
    expect(runToYes(run)).toEqual(['A', 'B', 'C'])
    expect(runToYesMoves(run)).toEqual(['aBb', 'bL'])
    expect(runMarks(run)).toEqual({
      stateIds: ['A', 'C'],
      transitionIds: ['aL', 'bL'],
      litTransitionIds: ['aBb', 'bL'],
      choiceIds: [],
    })
  })

  it('nothing lights up before the end or after Nein', () => {
    const half = play(runOf([B, L], 'all'), [undefined])
    expect(runToYes(half)).toBeUndefined()
    expect(runToYesMoves(half)).toEqual([])
    const no = play(runOf([L, B], 'all'), [undefined, undefined])
    expect(no.snapshot.verdict).toBe('reject')
    expect(runToYes(no)).toBeUndefined()
  })

  it('„Selbst wählen“ marks the one state, the chosen path and the rules to choose from', () => {
    const start = runOf([B, L], 'choose')
    expect(runMarks(start)).toEqual({
      stateIds: ['A'],
      transitionIds: [],
      litTransitionIds: [],
      choiceIds: ['aB', 'aBb'],
    })
    const chosen = play(start, ['aBb'])
    expect(runMarks(chosen)).toEqual({
      stateIds: ['B'],
      transitionIds: ['aBb'],
      litTransitionIds: ['aBb'],
      choiceIds: [],
    })
  })

  it('a deterministic run has no marks of several runs', () => {
    const created = createRun({
      automaton: { ...SECOND_LAST, transitions: SECOND_LAST.transitions.filter((t) => t.id !== 'aBb') },
      initialWorld: wordWorld([B]),
      maxSteps: 41,
      acceptor: { alphabet: ['none', 'pink'], trap: 'optional' },
    })
    if (!created.ok) throw new Error('no run')
    expect(runMarks(created.run)).toBeUndefined()
  })
})
