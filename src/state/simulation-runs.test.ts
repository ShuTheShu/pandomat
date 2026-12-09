// The simulation store with a nondeterministic acceptor (PD-079): the view to start in, switching it,
// choosing the next step, and the runs tried for one word and program.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { wordWorld, type AcceptorContext } from '../core/acceptor'
import type { Automaton, RunView, Transition, Word, WordSymbol } from '../core/types'
import { createSimulationStore, triedRunsFor } from './simulation'

const L: WordSymbol = 'none'
const B: WordSymbol = 'pink'
const rule = (id: string, from: string, to: string, symbol: WordSymbol): Transition => ({
  id,
  from,
  to,
  conditions: { blossomKind: symbol },
  actions: ['move'],
})
/** „Das vorletzte Zeichen ist Bambus“. */
const SECOND_LAST: Automaton = {
  kind: 'acceptor',
  startStateId: 'A',
  states: ['A', 'B', 'C'].map((id) => ({
    id,
    name: id,
    selectedSensors: ['blossomKind'],
    accepting: id === 'C',
  })),
  transitions: [
    rule('aL', 'A', 'A', L),
    rule('aB', 'A', 'A', B),
    rule('aBb', 'A', 'B', B),
    rule('bL', 'B', 'C', L),
    rule('bB', 'B', 'C', B),
  ],
}
const NFA: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'optional', nondeterminism: 'nextStates' }

function simulation(options: { word?: Word; runView?: RunView; automaton?: () => Automaton } = {}) {
  const word = options.word ?? [B, L]
  const store = createSimulationStore({
    world: () => wordWorld(word),
    automaton: options.automaton ?? (() => SECOND_LAST),
    acceptor: () => NFA,
    ...(options.runView === undefined ? {} : { runView: () => options.runView }),
  })
  return () => store.getState()
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('the view of the runs', () => {
  it('starts in the level’s view, else in „Alle Läufe“; the learner’s choice wins', () => {
    expect(simulation()().startView()).toBe('all')
    const sim = simulation({ runView: 'choose' })
    expect(sim().startView()).toBe('choose')
    sim().setRunView('all')
    expect(sim().startView()).toBe('all')
  })

  it('switching the view starts the run over', () => {
    const sim = simulation()
    sim().stepForward()
    expect(sim().run?.snapshot.step).toBe(1)
    sim().setRunView('choose')
    expect(sim().run).toBeUndefined()
    sim().prepare()
    expect(sim().run?.snapshot.step).toBe(0)
    expect(sim().run?.config.runView).toBe('choose')
  })

  it('prepare creates a run at step 0 once and keeps an existing one', () => {
    const sim = simulation()
    sim().prepare()
    const run = sim().run
    expect(run?.snapshot.step).toBe(0)
    sim().prepare()
    expect(sim().run).toBe(run)
  })
})

describe('choosing the next step („Selbst wählen“)', () => {
  it('waits for a choice and takes the chosen rule', () => {
    const sim = simulation({ runView: 'choose' })
    sim().prepare()
    expect(sim().run?.snapshot.choices?.map((c) => (c.kind === 'end' ? 'end' : c.transition.id))).toEqual([
      'aB',
      'aBb',
    ])
    sim().choose('aBb')
    expect(sim().run?.snapshot.stateId).toBe('B')
    sim().stepForward()
    expect(sim().run?.snapshot.verdict).toBe('accept')
  })

  it('a playing run goes on after a choice; a paused or stepped one waits (PD-097)', () => {
    const sim = simulation({ runView: 'choose', word: [B, B, L] })
    sim().play()
    vi.runOnlyPendingTimers()
    expect(sim().run?.snapshot.status).toBe('paused')
    expect(sim().run?.snapshot.choices).toHaveLength(2)
    sim().choose('aB')
    expect(sim().run?.snapshot.status).toBe('running')
    vi.runOnlyPendingTimers()
    expect(sim().run?.snapshot.status).toBe('paused')
    sim().stepForward()
    sim().choose('aBb')
    expect(sim().run?.snapshot.stateId).toBe('B')
    expect(sim().run?.snapshot.status).toBe('paused')
  })

  it('remembers each finished run once, for its word and program', () => {
    const sim = simulation({ runView: 'choose' })
    sim().choose('aB')
    sim().stepForward()
    expect(sim().run?.snapshot.verdict).toBe('reject')
    sim().reset()
    sim().choose('aBb')
    sim().stepForward()
    sim().reset()
    // The same run again adds nothing.
    sim().choose('aBb')
    sim().stepForward()
    const run = sim().run
    if (run === undefined) throw new Error('no run')
    expect(triedRunsFor(sim().tried, run).map((r) => r.outcome)).toEqual(['reject', 'accept'])
  })

  it('tried runs belong to one program: another program has none', () => {
    let automaton = SECOND_LAST
    const sim = simulation({ runView: 'choose', automaton: () => automaton })
    sim().choose('aBb')
    sim().stepForward()
    automaton = { ...SECOND_LAST, transitions: SECOND_LAST.transitions.filter((t) => t.id !== 'aL') }
    sim().reset()
    sim().prepare()
    const run = sim().run
    if (run === undefined) throw new Error('no run')
    expect(triedRunsFor(sim().tried, run)).toEqual([])
    // An equal program rebuilt from scratch keeps them.
    automaton = structuredClone(SECOND_LAST)
    sim().reset()
    sim().prepare()
    const again = sim().run
    if (again === undefined) throw new Error('no run')
    expect(triedRunsFor(sim().tried, again)).toHaveLength(1)
  })

  it('„Alle Läufe“ remembers no tried runs', () => {
    const sim = simulation()
    sim().stepForward()
    sim().stepForward()
    expect(sim().run?.snapshot.verdict).toBe('accept')
    expect(sim().tried).toEqual([])
  })
})

describe('seek (PD-085, PD-086)', () => {
  it('goes forward beyond the steps played, back again, and stops at the end of the run', () => {
    const sim = simulation({ word: [B, B, L] })
    sim().seek(2)
    expect(sim().run?.snapshot.step).toBe(2)
    expect(sim().run?.snapshot.stateIds).toEqual(['A', 'B', 'C'])
    expect(sim().animation).toBeUndefined()
    sim().seek(1)
    expect(sim().run?.snapshot.stateIds).toEqual(['A', 'B'])
    sim().seek(9)
    expect(sim().run?.snapshot.step).toBe(3)
    expect(sim().run?.snapshot.verdict).toBe('accept')
    sim().seek(0)
    expect(sim().run?.snapshot.step).toBe(0)
  })

  it('pauses a playing run first, and works with one next state per symbol', () => {
    const sim = simulation({ word: [B, B, L] })
    sim().play()
    sim().seek(2)
    expect(sim().run?.snapshot.status).toBe('paused')
    const store = createSimulationStore({
      world: () => wordWorld([B, L, B]),
      automaton: () => ({
        ...SECOND_LAST,
        transitions: SECOND_LAST.transitions.filter((t) => t.id !== 'aBb'),
      }),
      acceptor: () => ({ alphabet: ['none', 'pink'], trap: 'optional' }),
    })
    store.getState().seek(3)
    expect(store.getState().run?.snapshot.step).toBe(3)
    expect(store.getState().run?.snapshot.stateId).toBe('A')
  })

  it('does nothing when the program cannot run', () => {
    const store = createSimulationStore({
      world: () => wordWorld([B]),
      automaton: () => SECOND_LAST,
      acceptor: () => NFA,
      blocked: () => [
        { code: 'PATTERN_EMPTY', severity: 'error', target: { kind: 'level', id: 'x' } } as never,
      ],
    })
    store.getState().seek(1)
    expect(store.getState().run).toBeUndefined()
  })
})
