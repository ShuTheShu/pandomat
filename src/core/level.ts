// Level validation and success criteria (level-and-project-model.md §2, PD-005, diagnostics §5).
import { jumpTable, stateTable, taskTable } from './state-table'
import { FOLLOW_ANSWERS_MAX, FOLLOW_WORD_MAX } from './follow-run'
import { normalizeAlphabet, trapOfStage, wordKey, wordWorld, type AcceptorContext } from './acceptor'
import {
  automatonStructureErrors,
  isAcceptor,
  NO_PROGRAM_RULES,
  openCasesOf,
  validateAutomaton,
  type ProgramRules,
} from './automaton'
import { error, warning, type Diagnostic, type ValidationReport } from './diagnostics'
import { LIMITS } from './limits'
import { locksRespected, missingLockTargets } from './locks'
import { FIND_ALL_RUNS_MAX, isJump, isNondeterministic, nfaVerdict, runsOf } from './nfa'
import { acceptorsEquivalent } from './acceptor-equivalence'
import { isPositionAutomatonOf, parsePatternText, patternAutomaton, patternText } from './pattern'
import {
  levelMode,
  taskType,
  type AcceptorSpec,
  type WordSymbol,
  type Automaton,
  type Level,
  type Question,
  type SuccessCriterion,
  type TestCase,
  type Word,
  type World,
} from './types'
import { containsCell, sameCell, validateWorld } from './world'

/** The program has a jump (PD-092): a rule that reads nothing. */
const hasJumps = (program: Automaton): boolean => program.transitions.some(isJump)

/** Evaluates one criterion on the final world. `haltedNormally` depends only on the run status. */
export function evaluateCriterion(
  criterion: SuccessCriterion,
  world: World,
  haltedNormally: boolean,
): boolean {
  switch (criterion.type) {
    case 'haltedNormally':
      return haltedNormally
    case 'noBlossomsRemaining':
      return !world.blossoms.some(
        (b) => criterion.kind === undefined || (b.kind ?? 'pink') === criterion.kind,
      )
    case 'pandaAt':
      return sameCell(world.panda, criterion)
    case 'pandaFacing':
      return world.panda.direction === criterion.direction
    case 'blossomAt':
      return world.blossoms.some(
        (b) =>
          sameCell(b, criterion) && (criterion.kind === undefined || (b.kind ?? 'pink') === criterion.kind),
      )
    case 'bonsaiAt':
      return containsCell(world.bonsais, criterion)
    case 'noBlossomAt':
      return !world.blossoms.some((b) => sameCell(b, criterion))
  }
}

function criterionKey(c: SuccessCriterion): string | undefined {
  if (c.type === 'pandaAt') return `pandaAt:${c.x},${c.y}`
  if (c.type === 'pandaFacing') return `pandaFacing:${c.direction}`
  return undefined
}

function testCaseDiagnostics(tc: TestCase): ValidationReport {
  const target = { kind: 'testCase', id: tc.id } as const
  const errors: Diagnostic[] = validateWorld(tc.world).map((d) => ({ ...d, target }))
  const warnings: Diagnostic[] = []
  const criteria = tc.successCriteria.all
  if (!criteria.some((c) => c.type === 'haltedNormally'))
    errors.push(error('MISSING_HALTED_NORMALLY', target))
  for (const [index, c] of criteria.entries()) {
    if ('x' in c && !(c.x >= 0 && c.y >= 0 && c.x < tc.world.width && c.y < tc.world.height)) {
      errors.push(error('CRITERION_OUT_OF_BOUNDS', target, { index, type: c.type, x: c.x, y: c.y }))
    }
  }
  if (
    !Number.isInteger(tc.maxSteps) ||
    tc.maxSteps < LIMITS.maxStepsMin ||
    tc.maxSteps > LIMITS.maxStepsMax
  ) {
    errors.push(
      error('LIMIT_EXCEEDED', target, { limit: 'maxSteps', actual: tc.maxSteps, max: LIMITS.maxStepsMax }),
    )
  }
  for (const type of ['pandaAt', 'pandaFacing'] as const) {
    const keys = new Set(criteria.filter((c) => c.type === type).map(criterionKey))
    if (keys.size > 1) warnings.push(warning('CONFLICTING_CRITERIA', target, { type }))
  }
  // Bamboo and no bamboo on the same square can never both hold (ADR-149).
  const empty = criteria.filter((c) => c.type === 'noBlossomAt')
  if (criteria.some((c) => c.type === 'blossomAt' && empty.some((e) => sameCell(e, c))))
    warnings.push(warning('CONFLICTING_CRITERIA', target, { type: 'noBlossomAt' }))
  return { errors, warnings }
}

/** Step limit of a bed: one step per symbol, never reached (concept §3.3). */
export const BED_MAX_STEPS = LIMITS.wordLengthMax + 1

/** A word as a test world: its generated bed, judged by the verdict instead of criteria. */
export function wordTestCase(id: string, word: Word, main: boolean): TestCase {
  return {
    id,
    name: id,
    role: main ? 'main' : 'additional',
    required: true,
    visibility: 'visible',
    world: wordWorld(word),
    successCriteria: { all: [{ type: 'haltedNormally' }] },
    maxSteps: BED_MAX_STEPS,
  }
}

/**
 * The test worlds of a level. Acceptor levels have none in their file; their example words become
 * test worlds with generated beds, so selection, debugger and results work the same way.
 */
export function testCasesOf(level: Level): readonly TestCase[] {
  if (level.acceptor === undefined) return level.testCases
  return level.acceptor.words.map((w, i) => wordTestCase(w.id, w.word, i === 0))
}

/** The rules a level sets for its programs (PD-011). */
export function programRulesOf(level: Pick<Level, 'maxActionsPerRule' | 'allowedSensors'>): ProgramRules {
  if (level.maxActionsPerRule === undefined && level.allowedSensors === undefined) return NO_PROGRAM_RULES
  return {
    ...(level.maxActionsPerRule === undefined ? {} : { maxActionsPerRule: level.maxActionsPerRule }),
    // The sensors a level offers (PD-037, ADR-105).
    ...(level.allowedSensors === undefined ? {} : { sensors: level.allowedSensors }),
  }
}

/** Alphabet, level rule and nondeterminism of an acceptor level; undefined for other levels. */
export function acceptorContextOf(level: Pick<Level, 'acceptor'>): AcceptorContext | undefined {
  const spec = level.acceptor
  if (spec === undefined) return undefined
  const context = { alphabet: spec.alphabet, trap: trapOfStage(spec.stage) }
  return spec.nondeterminism === undefined ? context : { ...context, nondeterminism: spec.nondeterminism }
}

/**
 * The context a given automaton is checked in (PD-079): it may use several next states and jumps,
 * whatever the level allows the learner.
 */
export function givenContextOf(level: Pick<Level, 'acceptor'>): AcceptorContext | undefined {
  const spec = level.acceptor
  return spec === undefined
    ? undefined
    : { alphabet: spec.alphabet, trap: 'optional', nondeterminism: 'jumps' }
}

/** Example words of an acceptor level (PD-012, concept §4.1). */
function acceptorLevelDiagnostics(level: Level, spec: AcceptorSpec): ValidationReport {
  const levelTarget = { kind: 'level', id: level.id } as const
  const errors: Diagnostic[] = []
  const warnings: Diagnostic[] = []
  const alphabet = normalizeAlphabet(spec.alphabet)
  if (
    level.testCases.length > 0 ||
    !alphabet.includes('none') ||
    alphabet.length < 2 ||
    alphabet.length !== spec.alphabet.length
  ) {
    errors.push(error('ACCEPTOR_SPEC_MISMATCH', levelTarget))
  }
  if (spec.words.length > LIMITS.wordsMax) {
    errors.push(
      error('LIMIT_EXCEEDED', levelTarget, {
        limit: 'wordsMax',
        actual: spec.words.length,
        max: LIMITS.wordsMax,
      }),
    )
  }
  // A distinguish level has no example words: the learner finds the word (PD-034); a state table
  // replaces them (PD-083).
  if (spec.words.length === 0 && taskType(level) !== 'distinguish' && taskType(level) !== 'stateTable')
    errors.push(error('NO_MAIN_TEST_CASE', levelTarget))
  const ids = new Set<string>()
  const words = new Set<string>()
  for (const entry of spec.words) {
    const target = { kind: 'word', id: entry.id } as const
    if (ids.has(entry.id)) errors.push(error('DUPLICATE_TEST_CASE_ID', target))
    ids.add(entry.id)
    const key = wordKey(entry.word)
    if (words.has(key)) errors.push(error('DUPLICATE_WORD', target))
    words.add(key)
    if (entry.word.length > LIMITS.wordLengthMax) {
      errors.push(
        error('LIMIT_EXCEEDED', target, {
          limit: 'wordLengthMax',
          actual: entry.word.length,
          max: LIMITS.wordLengthMax,
        }),
      )
    }
    if (entry.word.some((s) => !alphabet.includes(s)))
      errors.push(error('WORD_SYMBOL_NOT_IN_ALPHABET', target))
  }
  // Nondeterminism needs „Ohne Falle“ (PD-079): a state that drops out is not the automaton's answer.
  const nondeterministic = spec.nondeterminism !== undefined
  if (
    (nondeterministic && trapOfStage(spec.stage) !== 'optional') ||
    (spec.runView !== undefined && !nondeterministic) ||
    (spec.tryRuns !== undefined && (!nondeterministic || taskType(level) !== 'predict'))
  )
    errors.push(error('ACCEPTOR_SPEC_MISMATCH', levelTarget))
  // The table of the given automaton needs the automaton and has to fit on a screen (PD-083).
  // The jump table (PD-098) needs a given automaton with jumps.
  if (
    spec.givenTable !== undefined &&
    (spec.given === undefined ||
      (spec.givenTable === 'jumps'
        ? !hasJumps(spec.given) || jumpTable(spec.given, alphabet) === undefined
        : stateTable(spec.given, alphabet) === undefined))
  )
    errors.push(error('TASK_SPEC_MISMATCH', levelTarget, { part: 'givenTable' }))
  if (spec.given !== undefined) {
    const context = givenContextOf(level)
    const first = isAcceptor(spec.given) ? validateAutomaton(spec.given, context).errors[0] : undefined
    if (!isAcceptor(spec.given) || first !== undefined)
      errors.push(error('TASK_SPEC_MISMATCH', levelTarget, { part: 'given', code: first?.code ?? 'kind' }))
  }
  errors.push(...patternSpecErrors(level, spec, alphabet))
  if (spec.words.length > 0 && !spec.words.some((w) => w.expected === 'accept'))
    warnings.push(warning('NO_POSITIVE_EXAMPLE', levelTarget))
  // „Lauf finden“ only has words with a run to Ja (PD-079).
  if (
    spec.words.length > 0 &&
    !spec.words.some((w) => w.expected === 'reject') &&
    taskType(level) !== 'findRun'
  )
    warnings.push(warning('NO_NEGATIVE_EXAMPLE', levelTarget))
  return { errors, warnings }
}

/**
 * Patterns of a build level (PD-081): „Muster schreiben“ (`writePattern`) and a pattern beside the
 * task (`givenPattern`). Both must parse over the alphabet, and every example word must say what
 * the pattern says; writing needs „Ohne Falle“ and several next states, the rules of the position
 * automaton the learner's pattern runs as.
 */
function patternSpecErrors(level: Level, spec: AcceptorSpec, alphabet: readonly WordSymbol[]): Diagnostic[] {
  const errors: Diagnostic[] = []
  const mismatch = (part: string) => error('TASK_SPEC_MISMATCH', { kind: 'level', id: level.id }, { part })
  for (const [part, text] of [
    ['writePattern', spec.writePattern],
    ['givenPattern', spec.givenPattern],
  ] as const) {
    if (text === undefined) continue
    const parsed = parsePatternText(text, alphabet)
    if (!parsed.ok || taskType(level) !== 'build') {
      errors.push(mismatch(part))
      continue
    }
    const fits = patternAutomaton(parsed.node)
    if (spec.words.some((w) => nfaVerdict(fits, w.word) !== w.expected))
      errors.push(mismatch(`${part}.words`))
  }
  if (spec.writePattern !== undefined && (spec.nondeterminism !== 'nextStates' || level.start !== undefined))
    errors.push(mismatch('writePattern.rules'))
  return errors
}

/** Highest step a `stateAfter` question may ask about (concept §2.4: runs short enough to trace). */
export const QUESTION_STEP_MAX = 30
/** At most this many questions in a „Was passiert?“ level. */
export const QUESTIONS_MAX = 10

const ACCEPTOR_QUESTIONS = new Set<Question['kind']>(['verdict', 'belongs', 'statesAfter', 'runCount', 'why'])
/** Questions about several runs (PD-079, PD-089): only in levels with a nondeterministic program. */
const NONDETERMINISTIC_QUESTIONS = new Set<Question['kind']>(['statesAfter', 'runCount', 'why'])

/** A given program must run (predict, distinguish); a start program only needs a valid structure. */
function givenProgramErrors(level: Level, part: string, program: Automaton, mustRun: boolean): Diagnostic[] {
  const levelTarget = { kind: 'level', id: level.id } as const
  if ((levelMode(level) === 'acceptor') !== isAcceptor(program))
    return [error('START_KIND_MISMATCH', levelTarget, { part })]
  const errors = mustRun
    ? validateAutomaton(program, acceptorContextOf(level), programRulesOf(level)).errors
    : automatonStructureErrors(program)
  const first = errors[0]
  return first === undefined ? [] : [error('TASK_SPEC_MISMATCH', levelTarget, { part, code: first.code })]
}

function questionDiagnostics(level: Level, questions: readonly Question[]): Diagnostic[] {
  const errors: Diagnostic[] = []
  const acceptor = levelMode(level) === 'acceptor'
  // „Warum?“ asks about the runs of the automaton: a pattern level does not show one (PD-089).
  const pattern = level.task?.type === 'predict' && level.task.pattern !== undefined
  const worldIds = new Set(testCasesOf(level).map((tc) => tc.id))
  if (questions.length === 0 || questions.length > QUESTIONS_MAX)
    errors.push(error('TASK_SPEC_MISMATCH', { kind: 'level', id: level.id }, { part: 'questions' }))
  const ids = new Set<string>()
  for (const q of questions) {
    const target = { kind: 'level', id: level.id, path: `task.questions.${q.id}` } as const
    if (ids.has(q.id)) errors.push(error('TASK_SPEC_MISMATCH', target, { part: 'questionId' }))
    ids.add(q.id)
    if (
      ACCEPTOR_QUESTIONS.has(q.kind) !== acceptor ||
      (NONDETERMINISTIC_QUESTIONS.has(q.kind) && level.acceptor?.nondeterminism === undefined) ||
      (q.kind === 'why' && pattern)
    )
      errors.push(error('TASK_SPEC_MISMATCH', target, { part: 'questionKind' }))
    const needsWorld = q.kind !== 'failingWorld'
    const worldOk = needsWorld
      ? q.testCaseId !== undefined && worldIds.has(q.testCaseId)
      : q.testCaseId === undefined
    // `statesAfter` asks for the set after 0 … n symbols of the word (0: the start set).
    const length = level.acceptor?.words.find((w) => w.id === q.testCaseId)?.word.length ?? 0
    const stepOk =
      q.kind === 'stateAfter'
        ? q.step !== undefined && Number.isInteger(q.step) && q.step >= 1 && q.step <= QUESTION_STEP_MAX
        : q.kind === 'statesAfter'
          ? q.step !== undefined && Number.isInteger(q.step) && q.step >= 0 && q.step <= length
          : q.step === undefined
    if (!worldOk || !stepOk) errors.push(error('QUESTION_TARGET_MISSING', target, { question: q.id }))
  }
  return errors
}

/**
 * The fields of the further task types (PD-034): start program, locks and state limit only in build
 * levels; questions only in predict levels; two acceptors only in distinguish levels.
 */
function taskDiagnostics(level: Level): Diagnostic[] {
  const levelTarget = { kind: 'level', id: level.id } as const
  const errors: Diagnostic[] = []
  const mismatch = (part: string) => error('TASK_SPEC_MISMATCH', levelTarget, { part })
  const build = taskType(level) === 'build' && levelMode(level) !== 'direct'
  if (
    !build &&
    (level.start !== undefined || level.maxStates !== undefined || level.offerSplit !== undefined)
  )
    errors.push(mismatch('buildOnly'))
  if (level.locks !== undefined && level.start === undefined) errors.push(mismatch('locks'))
  // Only program levels choose sensors per state; acceptors always read „Bambus?“ (ADR-105).
  const sensors = level.allowedSensors
  if (sensors !== undefined && (levelMode(level) !== 'program' || new Set(sensors).size !== sensors.length))
    errors.push(mismatch('allowedSensors'))
  if (
    level.maxStates !== undefined &&
    !(Number.isInteger(level.maxStates) && level.maxStates >= 1 && level.maxStates <= LIMITS.statesMax)
  )
    errors.push(mismatch('maxStates'))
  const start = level.start
  if (start !== undefined) {
    errors.push(...givenProgramErrors(level, 'start', start.automaton, false))
    if (
      (start.purpose === 'continue') !== (start.fromLevel !== undefined) ||
      start.fromLevel === level.id ||
      start.fromLevel === ''
    )
      errors.push(mismatch('fromLevel'))
    const missing = level.locks === undefined ? [] : missingLockTargets(start.automaton, level.locks)
    if (missing.length > 0)
      errors.push(error('LOCK_TARGET_MISSING', levelTarget, { ids: missing.join(', ') }))
  }
  const task = level.task
  if (task?.type === 'predict') {
    if (levelMode(level) === 'direct') errors.push(mismatch('mode'))
    if (task.program !== undefined) errors.push(...givenProgramErrors(level, 'program', task.program, true))
    else if (task.questions.some((q) => q.kind !== 'belongs')) errors.push(mismatch('program'))
    // „Passt das Wort?“ (PD-081): the program is the position automaton of the pattern.
    if (
      task.pattern !== undefined &&
      (task.program === undefined ||
        !isPositionAutomatonOf(task.program, task.pattern, level.acceptor?.alphabet))
    )
      errors.push(mismatch('pattern'))
    errors.push(...questionDiagnostics(level, task.questions))
  }
  if (task?.type === 'distinguish') {
    if (levelMode(level) !== 'acceptor' || (level.acceptor?.words.length ?? 0) > 0)
      errors.push(mismatch('mode'))
    const context = acceptorContextOf(level)
    for (const [i, program] of task.programs.entries()) {
      errors.push(...givenProgramErrors(level, `programs.${String(i)}`, program, true))
      // „Mit Falle“: a missing rule or undecided end gives no verdict, so a shortest
      // distinguishing word could have only one; both acceptors must be complete (ADR-099).
      if (context !== undefined && isAcceptor(program) && openCasesOf(program, context).length > 0)
        errors.push(mismatch(`programs.${String(i)}.incomplete`))
    }
    if (task.names.some((n) => n.trim() === '' || n.length > 40)) errors.push(mismatch('names'))
    const programOf = (i: number): Automaton => (i === 0 ? task.programs[0] : task.programs[1])
    if (task.patterns?.some((p, i) => !isPositionAutomatonOf(programOf(i), p, level.acceptor?.alphabet)))
      errors.push(mismatch('patterns'))
  }
  if (task?.type === 'findRun') {
    // „Lauf finden“ (PD-079): a nondeterministic program with a run to Ja for every word. „Finde
    // alle Läufe“ (PD-088): every word says what the program says, and has few enough runs to play.
    if (levelMode(level) !== 'acceptor' || level.acceptor?.nondeterminism === undefined)
      errors.push(mismatch('mode'))
    const programErrors = givenProgramErrors(level, 'program', task.program, true)
    errors.push(...programErrors)
    const words = level.acceptor?.words ?? []
    const all = task.all === true
    if (
      programErrors.length === 0 &&
      words.some((w) =>
        all
          ? w.expected !== nfaVerdict(task.program, w.word)
          : w.expected !== 'accept' || nfaVerdict(task.program, w.word) !== 'accept',
      )
    )
      errors.push(mismatch('words'))
    if (
      all &&
      programErrors.length === 0 &&
      words.some((w) => {
        const runs = runsOf(task.program, w.word, 0)
        return runs.more || runs.count < 2 || runs.count > FIND_ALL_RUNS_MAX
      })
    )
      errors.push(mismatch('runCount'))
    // The runs are written into a table by hand (PD-097): short words and few rows in all.
    const rows = all
      ? programErrors.length === 0
        ? words.reduce((sum, w) => sum + runsOf(task.program, w.word, 0).count, 0)
        : 0
      : words.length
    if (words.some((w) => w.word.length > FOLLOW_WORD_MAX) || rows > FOLLOW_ANSWERS_MAX)
      errors.push(mismatch('tableSize'))
  }
  if (task?.type === 'followRun') {
    // „Mitlaufen“ (PD-085): an acceptor whose runs the debugger follows all at once, words that say
    // what the program says, and a table short enough to fill in by hand.
    const spec = level.acceptor
    if (levelMode(level) !== 'acceptor' || spec === undefined || spec.runView === 'choose')
      errors.push(mismatch('mode'))
    if (task.showRuns === true && spec?.nondeterminism === undefined) errors.push(mismatch('showRuns'))
    const programErrors = givenProgramErrors(level, 'program', task.program, true)
    errors.push(...programErrors)
    const words = spec?.words ?? []
    if (programErrors.length === 0 && words.some((w) => w.expected !== nfaVerdict(task.program, w.word)))
      errors.push(mismatch('words'))
    const cells = words.reduce((sum, w) => sum + w.word.length + 1, 0)
    if (words.some((w) => w.word.length > FOLLOW_WORD_MAX) || cells > FOLLOW_ANSWERS_MAX)
      errors.push(mismatch('tableSize'))
  }
  if (task?.type === 'stateTable') {
    // „Zustandstabelle“ (PD-083): a program whose table fits on a screen – with several next states
    // or, one row per state, with one (PD-087); no example words (the table replaces them).
    if (levelMode(level) !== 'acceptor') errors.push(mismatch('mode'))
    const programErrors = givenProgramErrors(level, 'program', task.program, true)
    errors.push(...programErrors)
    if ((level.acceptor?.words.length ?? 0) > 0) errors.push(mismatch('words'))
    if (programErrors.length === 0 && level.acceptor !== undefined && taskTable(level) === undefined)
      errors.push(mismatch('tableSize'))
    // „Sprungtabelle“ (PD-098): a program with jumps, at a level with jumps.
    if (task.table === 'jumps' && (level.acceptor?.nondeterminism !== 'jumps' || !hasJumps(task.program)))
      errors.push(mismatch('table'))
  }
  return errors
}

/**
 * Requirements that block completion but not runs (PD-034): the locks against the start program
 * (`start`: the learner's resolved start snapshot, else the level's own) and the state limit.
 */
export function levelRequirements(level: Level, automaton: Automaton, start?: Automaton): Diagnostic[] {
  const base = start ?? level.start?.automaton
  const locks = base === undefined ? [] : locksRespected(base, automaton, level.locks)
  const max = level.maxStates
  const tooMany =
    max !== undefined && automaton.states.length > max
      ? [error('TOO_MANY_STATES', { kind: 'automaton' }, { actual: automaton.states.length, max })]
      : []
  return [...locks, ...tooMany, ...patternLanguage(level, automaton), ...givenLanguage(level, automaton)]
}

const givens = new WeakMap<Level, Automaton | undefined>()
/** The automaton or the position automaton of the pattern a build task converts (PD-079, PD-081). */
function givenOf(level: Level): Automaton | undefined {
  if (givens.has(level)) return givens.get(level)
  const spec = level.acceptor
  const parsed =
    spec?.givenPattern === undefined ? undefined : parsePatternText(spec.givenPattern, spec.alphabet)
  const given = spec?.given ?? (parsed?.ok === true ? patternAutomaton(parsed.node) : undefined)
  givens.set(level, given)
  return given
}

/**
 * A conversion (PD-084): an automaton built beside a given automaton or pattern must say the same on
 * every word, not only on the listed ones. Otherwise `GIVEN_LANGUAGE_DIFFERS` names the shortest
 * word where they differ (as letters), whether the learner's automaton says Ja to it, and whether the
 * given one is a pattern. Both are read with the sets of states of all runs, so a DFA, an NFA and an
 * automaton with jumps compare alike; a missing rule ends a run, as in „Ohne Falle“.
 */
function givenLanguage(level: Level, automaton: Automaton): Diagnostic[] {
  if (taskType(level) !== 'build' || level.acceptor?.writePattern !== undefined) return []
  const given = givenOf(level)
  const context = acceptorContextOf(level)
  if (given === undefined || context === undefined) return []
  const runs: AcceptorContext = isNondeterministic(context)
    ? context
    : { ...context, nondeterminism: 'nextStates' }
  const result = acceptorsEquivalent(automaton, given, runs)
  if (result.equivalent) return []
  return [
    error(
      'GIVEN_LANGUAGE_DIFFERS',
      { kind: 'automaton' },
      {
        word: patternText(result.shortest),
        fits: nfaVerdict(automaton, result.shortest) === 'accept',
        pattern: level.acceptor?.given === undefined,
      },
    ),
  ]
}

const references = new WeakMap<Level, Automaton | undefined>()
/** The position automaton of a „Muster schreiben“ level's reference pattern. */
function referenceOf(level: Level): Automaton | undefined {
  if (references.has(level)) return references.get(level)
  const text = level.acceptor?.writePattern
  const parsed = text === undefined ? undefined : parsePatternText(text, level.acceptor?.alphabet)
  const reference = parsed?.ok === true ? patternAutomaton(parsed.node) : undefined
  references.set(level, reference)
  return reference
}

/**
 * „Muster schreiben“ (PD-081): the learner's pattern must fit exactly the level's language, every
 * word and not only the listed ones. Otherwise `PATTERN_LANGUAGE_DIFFERS` names the shortest word
 * where they differ (as letters) and whether the learner's pattern fits it.
 */
function patternLanguage(level: Level, automaton: Automaton): Diagnostic[] {
  const reference = referenceOf(level)
  const context = acceptorContextOf(level)
  if (reference === undefined || context === undefined) return []
  const result = acceptorsEquivalent(automaton, reference, context)
  if (result.equivalent) return []
  return [
    error(
      'PATTERN_LANGUAGE_DIFFERS',
      { kind: 'automaton' },
      { word: patternText(result.shortest), fits: nfaVerdict(automaton, result.shortest) === 'accept' },
    ),
  ]
}

export function validateLevel(level: Level): ValidationReport {
  const base = baseLevelDiagnostics(level)
  return { errors: [...base.errors, ...taskDiagnostics(level)], warnings: base.warnings }
}

function baseLevelDiagnostics(level: Level): ValidationReport {
  const levelTarget = { kind: 'level', id: level.id } as const
  const acceptor = levelMode(level) === 'acceptor'
  if (acceptor !== (level.acceptor !== undefined)) {
    return { errors: [error('ACCEPTOR_SPEC_MISMATCH', levelTarget)], warnings: [] }
  }
  if (level.acceptor !== undefined) return acceptorLevelDiagnostics(level, level.acceptor)
  const errors: Diagnostic[] = []
  const warnings: Diagnostic[] = []
  const tcs = level.testCases
  if (tcs.length > LIMITS.testCasesMax) {
    errors.push(
      error('LIMIT_EXCEEDED', levelTarget, {
        limit: 'testCasesMax',
        actual: tcs.length,
        max: LIMITS.testCasesMax,
      }),
    )
  }
  const mains = tcs.filter((tc) => tc.role === 'main')
  if (mains.length === 0) errors.push(error('NO_MAIN_TEST_CASE', levelTarget))
  if (mains.length > 1) errors.push(error('MULTIPLE_MAIN_TEST_CASES', levelTarget, { count: mains.length }))
  for (const main of mains) {
    if (!main.required) errors.push(error('MAIN_TEST_CASE_NOT_REQUIRED', { kind: 'testCase', id: main.id }))
  }
  const ids = new Set<string>()
  for (const tc of tcs) {
    if (ids.has(tc.id)) errors.push(error('DUPLICATE_TEST_CASE_ID', { kind: 'testCase', id: tc.id }))
    ids.add(tc.id)
    const report = testCaseDiagnostics(tc)
    errors.push(...report.errors)
    warnings.push(...report.warnings)
  }
  return { errors, warnings }
}
