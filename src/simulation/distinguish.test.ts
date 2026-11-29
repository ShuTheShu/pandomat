// „Gleich oder verschieden?“ (PD-034, ADR-099): a word tells two acceptors apart only when both
// answer and the answers differ; „Sie sagen immer dasselbe“ is right only for equivalent acceptors.
import { describe, expect, it } from 'vitest'
import type { Automaton, Level, Word } from '../core/types'
import levels from '../content/levels/builtin-levels.json'
import { checkDistinguish, distinguishPrograms, distinguishSolution, verdictOn } from './distinguish'

const builtIn = (levels as unknown as { readonly levels: readonly Level[] }).levels
const level = builtIn.find((l) => l.task?.type === 'distinguish')
if (level === undefined) throw new Error('no distinguish level')
const programs = distinguishPrograms(level)
if (programs === undefined) throw new Error('no programs')
const [exactlyTwo, twoOrMore] = programs

const pinks = (n: number): Word => Array.from({ length: n }, () => 'pink' as const)
const withPrograms = (a: Automaton, b: Automaton): Level => ({
  ...level,
  task: { type: 'distinguish', programs: [a, b], names: ['A', 'B'] },
})

describe('„Gleich oder verschieden?“', () => {
  it('reads the two acceptors of a distinguish level and none of another level', () => {
    expect(programs).toHaveLength(2)
    const other = builtIn.find((l) => l.task === undefined)
    if (other === undefined) throw new Error('no build level')
    expect(distinguishPrograms(other)).toBeUndefined()
    expect(verdictOn(other, exactlyTwo, pinks(2))).toBeUndefined()
  })

  it('accepts a word on which the acceptors answer differently', () => {
    expect(verdictOn(level, exactlyTwo, pinks(3))).not.toBe(verdictOn(level, twoOrMore, pinks(3)))
    expect(checkDistinguish(level, { kind: 'word', word: pinks(3) })).toEqual({ correct: true })
  })

  it('refuses a word on which both say the same, with both verdicts', () => {
    const result = checkDistinguish(level, { kind: 'word', word: pinks(2) })
    expect(result).toEqual({ correct: false, kind: 'word', verdicts: ['accept', 'accept'] })
  })

  it('refuses „same“ for different acceptors and names the length of the shortest telling word', () => {
    const solution = distinguishSolution(level)
    expect(solution.kind).toBe('word')
    if (solution.kind !== 'word') return
    expect(checkDistinguish(level, solution)).toEqual({ correct: true })
    expect(checkDistinguish(level, { kind: 'same' })).toEqual({
      correct: false,
      kind: 'same',
      length: solution.word.length,
    })
  })

  it('accepts „same“ for equivalent acceptors, and no word tells them apart', () => {
    const same = withPrograms(twoOrMore, structuredClone(twoOrMore))
    expect(distinguishSolution(same)).toEqual({ kind: 'same' })
    expect(checkDistinguish(same, { kind: 'same' })).toEqual({ correct: true })
    for (let n = 0; n <= 4; n++)
      expect(checkDistinguish(same, { kind: 'word', word: pinks(n) }).correct).toBe(false)
  })

  it('refuses to check a level that is not a distinguish level', () => {
    const other = builtIn.find((l) => l.acceptor !== undefined && l.task === undefined)
    if (other === undefined) throw new Error('no acceptor build level')
    expect(() => checkDistinguish(other, { kind: 'same' })).toThrow(/not a distinguish level/)
    expect(() => distinguishSolution(other)).toThrow(/not a distinguish level/)
  })
})
