// Texts about the runs of a nondeterministic acceptor (PD-079): state line, step log with dropped
// states and jumps, the choice question and every verdict.
import { describe, expect, it } from 'vitest'
import { wordWorld, type AcceptorContext } from '../../core/acceptor'
import type { Automaton, RunView, Transition, Word, WordSymbol } from '../../core/types'
import { createRun, stepForward, type Run } from '../../simulation/run'
import {
  choiceLabel,
  choiceQuestion,
  listText,
  runsVerdictText,
  stateLineText,
  stepLogText,
} from './run-texts'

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
/** S jumps to P and to E; P reads Bambus to Q (Ja); E reads Lücke to itself; Q jumps to S. */
const JUMPS: Automaton = {
  kind: 'acceptor',
  startStateId: 'S',
  states: ['S', 'P', 'E', 'Q'].map((id) => ({
    id,
    name: id,
    selectedSensors: ['blossomKind'],
    accepting: id === 'Q',
  })),
  transitions: [
    jump('sp', 'S', 'P'),
    jump('se', 'S', 'E'),
    rule('pq', 'P', 'Q', B),
    rule('ee', 'E', 'E', L),
    jump('qs', 'Q', 'S'),
  ],
}
const EPS: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'optional', nondeterminism: 'jumps' }

function runOf(word: Word, runView: RunView): Run {
  const created = createRun({
    automaton: JUMPS,
    initialWorld: wordWorld(word),
    maxSteps: 41,
    acceptor: EPS,
    runView,
  })
  if (!created.ok) throw new Error(JSON.stringify(created.errors))
  return created.run
}
const play = (run: Run, choices: readonly (string | undefined)[]) =>
  choices.reduce((r, c) => stepForward(r, c), run)

describe('lists', () => {
  it('joins with „und“ or „oder“', () => {
    expect(listText([])).toBe('')
    expect(listText(['A'])).toBe('A')
    expect(listText(['A', 'B', 'C'])).toBe('A, B und C')
    expect(listText(['A', 'B'], 'or')).toBe('A oder B')
    expect(listText(['A', 'B', 'C'], 'orWith')).toBe('A, B oder mit C')
  })
})

describe('all runs with jumps', () => {
  it('starts with the jumps of the start state', () => {
    const run = runOf([B], 'all')
    expect(stepLogText(run)).toBe(
      'Der Automat startet in S und springt ohne Lesen weiter. Zustände: S, P, E.',
    )
    expect(stateLineText(run)).toBe('Zustände: S, P, E')
  })

  it('names dropped states and the jumps after reading', () => {
    const run = play(runOf([B], 'all'), [undefined])
    // Jumps follow in the same step, as a second line.
    expect(stepLogText(run)?.split('\n')).toEqual([
      'Bambus gelesen: S → keine Regel, S fällt weg; P → Q; E → keine Regel, E fällt weg. Zustände: Q.',
      'Sprünge ohne Lesen: Q → S, S → P, S → E. Zustände: S, P, E, Q.',
    ])
  })

  it('no state left: Nein before the end of the word', () => {
    const run = play(runOf([L, B, L], 'all'), [undefined, undefined])
    expect(stepLogText(run)).toMatch(/Kein Zustand mehr\.$/)
    expect(stateLineText(run)).toBe('Kein Zustand mehr')
    expect(runsVerdictText(run)).toBe('Kein Zustand mehr – Nein. Alle Läufe sind vorher zu Ende.')
  })

  it('a word without a run to Ja says Nein at the end', () => {
    const run = play(runOf([L], 'all'), [undefined, undefined])
    expect(runsVerdictText(run)).toBe('Nein – kein Lauf endet in einem Ja-Zustand.')
  })

  it('a pattern speaks of its places, not of states (PD-081)', () => {
    const none = play(runOf([L, B, L], 'all'), [undefined, undefined])
    expect(runsVerdictText(none, true)).toBe('Kein Platz mehr im Muster – Nein.')
    const no = play(runOf([L], 'all'), [undefined, undefined])
    expect(runsVerdictText(no, true)).toBe('Nein – an keiner leuchtenden Stelle darf das Muster aufhören.')
    const yes = play(runOf([B], 'all'), [undefined, undefined])
    expect(runsVerdictText(yes)).toMatch(/^Ja – ein Lauf endet im Ja-Zustand Q/)
    expect(runsVerdictText(yes, true)).toBe('Ja – das Wort passt auf das Muster.')
  })
})

describe('one chosen run with jumps', () => {
  it('asks between the jumps, and at the end between jumping and ending', () => {
    const start = runOf([B], 'choose')
    const choices = start.snapshot.choices ?? []
    expect(choiceQuestion(start, choices)).toBe('Wie geht der Lauf weiter: Sprung nach P oder Sprung nach E?')
    const atEnd = play(start, ['sp', 'pq'])
    const last = atEnd.snapshot.choices ?? []
    expect(last.map((c) => choiceLabel(JUMPS, c))).toEqual(['Sprung nach S', 'Hier enden'])
    expect(choiceQuestion(atEnd, last)).toBe('Das Wort ist zu Ende. Springen oder hier enden?')
  })

  it('logs a chosen jump and names the run in the state line and verdict', () => {
    const jumped = play(runOf([B], 'choose'), ['sp'])
    expect(stepLogText(jumped)).toBe('Sprung ohne Lesen: S → P.')
    expect(stateLineText(jumped)).toBe('Zustand: P · Lauf: S, P')
    const yes = play(jumped, ['pq', 'end'])
    expect(runsVerdictText(yes)).toBe('Dieser Lauf endet im Ja-Zustand Q – Ja! Lauf: S → P → Q')
  })

  it('a run without a rule for the next symbol is over; one that ends elsewhere says not Ja', () => {
    const over = play(runOf([B], 'choose'), ['se', undefined])
    expect(over.snapshot.haltReason).toBe('runOver')
    expect(runsVerdictText(over)).toBe(
      'Dieser Lauf ist zu Ende: E hat keine Regel für Bambus. Vielleicht schafft es ein anderer?',
    )
    expect(stateLineText(over)).toBe('Zustand: keiner · Lauf: S, E, zu Ende')
    const no = play(runOf([B], 'choose'), ['sp', 'pq', 'qs', 'sp'])
    expect(runsVerdictText(no)).toMatch(/^Dieser Lauf endet in P, nicht im Ja-Zustand\./)
  })
})
