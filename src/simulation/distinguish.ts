// „Gleich oder verschieden?“ (PD-034, ADR-099): the learner names a word on which two visible
// acceptors answer differently, or claims that they always agree.
import { wordWorld } from '../core/acceptor'
import { acceptorsEquivalent } from '../core/acceptor-equivalence'
import { acceptorContextOf } from '../core/level'
import type { Automaton, Level, Verdict, Word } from '../core/types'
import { runToCompletion } from './headless'
import { ACCEPTOR_MAX_STEPS } from './level-checker'

export type DistinguishAnswer = { readonly kind: 'word'; readonly word: Word } | { readonly kind: 'same' }

export type DistinguishResult =
  | { readonly correct: true }
  /** A word on which both answer the same (or one gives no answer); `verdicts` as the runs gave them. */
  | {
      readonly correct: false
      readonly kind: 'word'
      readonly verdicts: readonly [Verdict | undefined, Verdict | undefined]
    }
  /** „Sie sagen immer dasselbe“ although a word of `length` symbols tells them apart. */
  | { readonly correct: false; readonly kind: 'same'; readonly length: number }

/** The two acceptors of a distinguish level. */
export function distinguishPrograms(level: Level): readonly [Automaton, Automaton] | undefined {
  return level.task?.type === 'distinguish' ? level.task.programs : undefined
}

/** The verdict of an acceptor on a word, by a normal run on the generated bed. */
export function verdictOn(level: Level, program: Automaton, word: Word): Verdict | undefined {
  const context = acceptorContextOf(level)
  if (context === undefined) return undefined
  const run = runToCompletion(program, wordWorld(word), ACCEPTOR_MAX_STEPS, context)
  return run.status === 'haltedNormally' ? run.verdict : undefined
}

export function checkDistinguish(level: Level, answer: DistinguishAnswer): DistinguishResult {
  const programs = distinguishPrograms(level)
  const context = acceptorContextOf(level)
  if (programs === undefined || context === undefined) throw new Error(`not a distinguish level: ${level.id}`)
  const [a, b] = programs
  if (answer.kind === 'word') {
    const verdicts = [verdictOn(level, a, answer.word), verdictOn(level, b, answer.word)] as const
    const differ = verdicts[0] !== undefined && verdicts[1] !== undefined && verdicts[0] !== verdicts[1]
    return differ ? { correct: true } : { correct: false, kind: 'word', verdicts }
  }
  const result = acceptorsEquivalent(a, b, context)
  return result.equivalent
    ? { correct: true }
    : { correct: false, kind: 'same', length: result.shortest.length }
}

/** The answer the author's level implies: the shortest distinguishing word, or „same“ (CI, editor). */
export function distinguishSolution(level: Level): DistinguishAnswer {
  const programs = distinguishPrograms(level)
  const context = acceptorContextOf(level)
  if (programs === undefined || context === undefined) throw new Error(`not a distinguish level: ${level.id}`)
  const result = acceptorsEquivalent(programs[0], programs[1], context)
  return result.equivalent ? { kind: 'same' } : { kind: 'word', word: result.shortest }
}
