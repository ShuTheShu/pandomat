// „Was passiert?“ (PD-034, ADR-098): questions about a given program. The expected answer is never
// stored; it is computed here by running the given program with the same engine as every level.
// Answers are short strings so that the UI, the session and files share one simple form.
import { wordWorld } from '../core/acceptor'
import { cellAnswer, NO_STATE, parseCellAnswer, setAnswer } from '../core/answers'
import { error, type Diagnostic } from '../core/diagnostics'
import { acceptorContextOf, testCasesOf } from '../core/level'
import { STOP_STATE_ID } from '../core/limits'
import { nfaVerdict, ordered, RUN_LIST_MAX, runsOf, statesAfter } from '../core/nfa'
import type { Automaton, Level, Question, RunOutcome } from '../core/types'
import { runToCompletion } from './headless'
import { ACCEPTOR_MAX_STEPS, checkTestCase } from './level-checker'

export type ExpectedAnswer =
  { readonly ok: true; readonly answer: string } | { readonly ok: false; readonly diagnostic: Diagnostic }

export { cellAnswer, parseCellAnswer }

/** Answer form of a set of test worlds: their ids in level order, joined by commas. */
export function worldsAnswer(level: Level, ids: Iterable<string>): string {
  const set = new Set(ids)
  return testCasesOf(level)
    .filter((tc) => set.has(tc.id))
    .map((tc) => tc.id)
    .join(',')
}

/** The given program of a predict level, if it has one. */
export function predictProgram(level: Level): Automaton | undefined {
  return level.task?.type === 'predict' ? level.task.program : undefined
}

function undefinedAnswer(level: Level, q: Question, reason: string): ExpectedAnswer {
  return {
    ok: false,
    diagnostic: error(
      'QUESTION_UNDEFINED',
      { kind: 'level', id: level.id, path: `task.questions.${q.id}` },
      { question: q.id, reason },
    ),
  }
}

function runOutcome(result: ReturnType<typeof runToCompletion>): RunOutcome | undefined {
  if (result.status === 'haltedNormally') return 'halts'
  if (result.status === 'error') return 'error'
  return result.cycle === undefined ? undefined : 'neverStops'
}

/**
 * The correct answer of one question. Undefined questions (`QUESTION_UNDEFINED`) are level errors:
 * for example „hört nie auf“ without a proven cycle before the step limit, or a step count of a run
 * that does not halt.
 */
export function expectedAnswer(level: Level, q: Question): ExpectedAnswer {
  const ok = (answer: string): ExpectedAnswer => ({ ok: true, answer })
  const context = acceptorContextOf(level)
  if (q.kind === 'belongs') {
    const entry = level.acceptor?.words.find((w) => w.id === q.testCaseId)
    return entry === undefined ? undefinedAnswer(level, q, 'world') : ok(entry.expected)
  }
  const program = predictProgram(level)
  if (program === undefined) return undefinedAnswer(level, q, 'program')
  if (q.kind === 'failingWorld') {
    const failing = level.testCases.filter((tc) => checkTestCase(program, tc).outcome !== 'pass')
    return ok(
      worldsAnswer(
        level,
        failing.map((tc) => tc.id),
      ),
    )
  }
  if (q.kind === 'verdict') {
    const entry = level.acceptor?.words.find((w) => w.id === q.testCaseId)
    if (entry === undefined || context === undefined) return undefinedAnswer(level, q, 'world')
    const run = runToCompletion(program, wordWorld(entry.word), ACCEPTOR_MAX_STEPS, context)
    return run.status === 'haltedNormally' && run.verdict !== undefined
      ? ok(run.verdict)
      : undefinedAnswer(level, q, 'noVerdict')
  }
  if (q.kind === 'statesAfter' || q.kind === 'runCount') {
    // Several runs (PD-079): the set after `step` symbols, or how many runs the word has.
    const entry = level.acceptor?.words.find((w) => w.id === q.testCaseId)
    if (entry === undefined) return undefinedAnswer(level, q, 'world')
    if (q.kind === 'statesAfter') return ok(setAnswer(statesAfter(program, entry.word, q.step ?? 0)))
    const runs = runsOf(program, entry.word, 0)
    return runs.more ? undefinedAnswer(level, q, 'tooManyRuns') : ok(String(runs.count))
  }
  if (q.kind === 'why') return whyAnswer(level, q, program)
  const tc = level.testCases.find((x) => x.id === q.testCaseId)
  if (tc === undefined) return undefinedAnswer(level, q, 'world')
  if (q.kind === 'stateAfter') {
    const k = q.step ?? 0
    // The learner's run stops at the world's step limit: later steps are never shown.
    if (k > tc.maxSteps) return undefinedAnswer(level, q, 'stepLimit')
    const run = runToCompletion(program, tc.world, k)
    return run.steps === k && run.status !== 'error' ? ok(run.stateId) : undefinedAnswer(level, q, 'tooShort')
  }
  const run = runToCompletion(program, tc.world, tc.maxSteps, undefined, { detectCycles: true })
  const outcome = runOutcome(run)
  const ended = run.status === 'haltedNormally' || run.status === 'error'
  switch (q.kind) {
    case 'outcome':
      return outcome === undefined ? undefinedAnswer(level, q, 'stepLimit') : ok(outcome)
    case 'endCell':
      return ended ? ok(cellAnswer(run.world.panda)) : undefinedAnswer(level, q, 'neverEnds')
    case 'endFacing':
      return ended ? ok(run.world.panda.direction) : undefinedAnswer(level, q, 'neverEnds')
    case 'endState':
      return ended ? ok(run.stateId) : undefinedAnswer(level, q, 'neverEnds')
    case 'steps':
      return run.status === 'haltedNormally' ? ok(String(run.steps)) : undefinedAnswer(level, q, 'notHalting')
    case 'blossomsLeft':
      return run.status === 'haltedNormally'
        ? ok(String(run.world.blossoms.length))
        : undefinedAnswer(level, q, 'notHalting')
  }
}

/**
 * „Warum?“ (PD-089): Ja because at least one run ends in a Ja-state, Nein because none does. The
 * question only makes sense when the wrong ideas are wrong: the word has two runs or more, all of
 * them fit in the Lauf-Tabelle, and a Ja-word also has a run that does not end in a Ja-state.
 */
function whyAnswer(level: Level, q: Question, program: Automaton): ExpectedAnswer {
  const entry = level.acceptor?.words.find((w) => w.id === q.testCaseId)
  if (entry === undefined) return undefinedAnswer(level, q, 'world')
  const runs = runsOf(program, entry.word)
  if (runs.more || runs.count > RUN_LIST_MAX) return undefinedAnswer(level, q, 'tooManyRuns')
  if (runs.count < 2) return undefinedAnswer(level, q, 'oneRun')
  const yes = nfaVerdict(program, entry.word) === 'accept'
  if (yes && runs.runs.every((r) => r.accepted)) return undefinedAnswer(level, q, 'everyRunYes')
  return { ok: true, answer: yes ? 'someYes' : 'noneYes' }
}

/** Normal form of a learner's answer, so „ 07 “ equals „7“ and world sets ignore their order. */
export function normalizeAnswer(level: Level, q: Question, answer: string): string {
  const trimmed = answer.trim()
  if (q.kind === 'steps' || q.kind === 'blossomsLeft' || q.kind === 'runCount')
    return /^\d+$/.test(trimmed) ? String(Number(trimmed)) : trimmed
  // A set of states: the order does not matter, the program order is the normal form.
  const program = predictProgram(level)
  if (q.kind === 'statesAfter' && program !== undefined) {
    if (trimmed === NO_STATE) return NO_STATE
    const ids = trimmed === '' ? [] : trimmed.split(',').map((s) => s.trim())
    const known = ids.length > 0 && ids.every((id) => program.states.some((s) => s.id === id))
    return known ? setAnswer(ordered(program, ids)) : trimmed
  }
  if (q.kind === 'failingWorld') return worldsAnswer(level, trimmed === '' ? [] : trimmed.split(','))
  return trimmed
}

export interface QuestionResult {
  readonly questionId: string
  readonly answer: string | undefined
  readonly expected: ExpectedAnswer
  readonly correct: boolean
}

export interface PredictionCheck {
  readonly results: readonly QuestionResult[]
  /** Every question answered correctly (PD-004 for predict levels). */
  readonly completed: boolean
}

export function checkQuestion(level: Level, q: Question, answer: string | undefined): QuestionResult {
  const expected = expectedAnswer(level, q)
  const correct = expected.ok && answer !== undefined && normalizeAnswer(level, q, answer) === expected.answer
  return { questionId: q.id, answer, expected, correct }
}

/** Checks all answers of a predict level; unanswered questions are not correct. */
export function checkPrediction(level: Level, answers: Readonly<Record<string, string>>): PredictionCheck {
  const questions = level.task?.type === 'predict' ? level.task.questions : []
  const results = questions.map((q) =>
    checkQuestion(level, q, Object.hasOwn(answers, q.id) ? answers[q.id] : undefined),
  )
  return { results, completed: results.length > 0 && results.every((r) => r.correct) }
}

/** `QUESTION_UNDEFINED` for every question without a defined answer (level editor, CI). */
export function undefinedQuestions(level: Level): Diagnostic[] {
  const questions = level.task?.type === 'predict' ? level.task.questions : []
  return questions.flatMap((q) => {
    const expected = expectedAnswer(level, q)
    return expected.ok ? [] : [expected.diagnostic]
  })
}

/** States a state question may name: the program's states, then „Stopp“. */
export function stateChoices(program: Automaton): string[] {
  return [...program.states.map((s) => s.id), STOP_STATE_ID]
}
