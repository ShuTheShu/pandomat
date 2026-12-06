// Runs of nondeterministic acceptors (PD-079, game-semantics §5b): all runs as one set of states per
// step, or one run the learner chooses. Both stay deterministic and atomic.
import { describe, expect, it } from 'vitest'
import { wordsUpTo, wordWorld, type AcceptorContext } from '../core/acceptor'
import { nfaVerdict } from '../core/nfa'
import type { Automaton, RunView, Transition, Word, WordSymbol } from '../core/types'
import { runToCompletion } from './headless'
import { createRun, jumpTo, reset, start, stepBack, stepForward, type Run } from './run'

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
const EPS: AcceptorContext = { ...NFA, nondeterminism: 'jumps' }

function runOf(word: Word, runView: RunView, automaton = SECOND_LAST, acceptor = NFA): Run {
  const created = createRun({ automaton, initialWorld: wordWorld(word), maxSteps: 41, acceptor, runView })
  if (!created.ok) throw new Error(JSON.stringify(created.errors))
  return created.run
}

describe('all runs at once („Alle Läufe“)', () => {
  it('starts in the start set and steps from one set to the next', () => {
    let run = runOf([B, B, L], 'all')
    expect(run.snapshot.stateIds).toEqual(['A'])
    run = stepForward(run)
    expect(run.snapshot.stateIds).toEqual(['A', 'B'])
    expect(run.snapshot.lastStep?.set?.moves.map((m) => m.transitionId)).toEqual(['aB', 'aBb'])
    run = stepForward(run)
    expect(run.snapshot.stateIds).toEqual(['A', 'B', 'C'])
    run = stepForward(run)
    expect(run.snapshot).toMatchObject({
      stateIds: ['A', 'C'],
      stateId: 'A',
      status: 'haltedNormally',
      verdict: 'accept',
      haltReason: 'endOfWord',
      step: 3,
    })
  })

  it('ends with Nein once no state is left, before the end of the word', () => {
    const dead: Automaton = { ...SECOND_LAST, transitions: [rule('aB', 'A', 'B', B)] }
    let run = runOf([B, L, B], 'all', dead)
    run = stepForward(stepForward(run))
    expect(run.snapshot).toMatchObject({
      stateIds: [],
      stateId: '',
      verdict: 'reject',
      haltReason: 'noStateLeft',
    })
    expect(runToCompletion(dead, wordWorld([B, L, B]), 41, NFA)).toMatchObject({
      status: 'haltedNormally',
      verdict: 'reject',
      haltReason: 'noStateLeft',
      steps: 2,
    })
  })

  it('restores the set exactly on step back and in the history', () => {
    let run = runOf([B, B, L], 'all')
    run = stepForward(stepForward(stepForward(run)))
    expect(stepBack(run).snapshot.stateIds).toEqual(['A', 'B', 'C'])
    expect(jumpTo(run, 1).snapshot.stateIds).toEqual(['A', 'B'])
    expect(jumpTo(run, 0).snapshot.stateIds).toEqual(['A'])
    expect(jumpTo(run, 3).snapshot.verdict).toBe('accept')
    expect(reset(run).snapshot.stateIds).toEqual(['A'])
  })

  it('gives the same verdict as the runs, headless and in the debugger', () => {
    for (const word of wordsUpTo(['none', 'pink'], 6)) {
      const headless = runToCompletion(SECOND_LAST, wordWorld(word), 41, NFA)
      expect(headless.status === 'haltedNormally' ? headless.verdict : undefined).toBe(
        nfaVerdict(SECOND_LAST, word),
      )
      let run = start(runOf(word, 'all'))
      for (let i = 0; i < 10 && run.snapshot.status === 'running'; i++) run = stepForward(run)
      expect(run.snapshot.verdict).toBe(nfaVerdict(SECOND_LAST, word))
    }
  })
})

describe('choose yourself („Selbst wählen“)', () => {
  it('waits at a choice and goes on with the chosen next state', () => {
    let run = runOf([B, B, L], 'choose')
    expect(run.snapshot.stateIds).toBeUndefined()
    expect(run.snapshot.choices?.map((c) => (c.kind === 'rule' ? c.transition.to : c.kind))).toEqual([
      'A',
      'B',
    ])
    const waiting = stepForward(run)
    expect(waiting.snapshot.step).toBe(0)
    expect(waiting.snapshot.choices).toHaveLength(2)
    run = stepForward(run, 'aB')
    expect(run.snapshot).toMatchObject({ step: 1, stateId: 'A' })
    run = stepForward(run, 'aBb')
    expect(run.snapshot).toMatchObject({ step: 2, stateId: 'B' })
    expect(run.snapshot.choices).toBeUndefined()
    run = stepForward(run)
    expect(run.snapshot).toMatchObject({
      stateId: 'C',
      status: 'haltedNormally',
      verdict: 'accept',
      haltReason: 'endOfWord',
    })
  })

  it('a run that ends in a Nein-state or is over says so for this run only', () => {
    let run = runOf([B, B, L], 'choose')
    run = stepForward(stepForward(stepForward(run, 'aB'), 'aB'))
    expect(run.snapshot).toMatchObject({ stateId: 'A', verdict: 'reject', haltReason: 'endOfWord' })
    run = runOf([B, B, L], 'choose')
    run = stepForward(stepForward(run, 'aBb'))
    expect(run.snapshot).toMatchObject({ stateId: 'C', step: 2, verdict: 'reject', haltReason: 'runOver' })
  })

  it('goes back to the last choice and offers it again', () => {
    let run = runOf([B, B, L], 'choose')
    run = stepForward(stepForward(run, 'aB'), 'aB')
    const back = stepBack(run)
    expect(back.snapshot.step).toBe(1)
    expect(back.snapshot.choices).toHaveLength(2)
    expect(stepForward(back, 'aBb').snapshot.stateId).toBe('B')
  })

  it('pauses a running simulation at a choice', () => {
    const run = stepForward(start(runOf([L, B, L], 'choose')))
    expect(run.snapshot).toMatchObject({ step: 1, status: 'running' })
    const waiting = stepForward(run)
    expect(waiting.snapshot).toMatchObject({ step: 1, status: 'paused' })
  })

  it('takes jumps as steps of their own and may end the run at the end of the word', () => {
    const either: Automaton = {
      kind: 'acceptor',
      startStateId: 'S',
      states: ['S', 'P'].map((id) => ({
        id,
        name: id,
        selectedSensors: ['blossomKind'],
        accepting: id === 'P',
      })),
      transitions: [jump('sp', 'S', 'P'), rule('pB', 'P', 'P', B)],
    }
    let run = runOf([], 'choose', either, EPS)
    expect(run.snapshot.choices?.map((c) => (c.kind === 'rule' ? c.transition.id : c.kind))).toEqual([
      'sp',
      'end',
    ])
    const ended = stepForward(run, 'end')
    expect(ended.snapshot).toMatchObject({ stateId: 'S', verdict: 'reject', haltReason: 'endOfWord' })
    run = stepForward(run, 'sp')
    expect(run.snapshot).toMatchObject({ step: 1, stateId: 'P', verdict: 'accept' })
    expect(run.snapshot.world.panda.x).toBe(0)
  })
})
