// Pure editing commands for levels (PD-002, PD-005, PD-007, level-and-project-model.md §2/§5).
// Rules kept by every command: exactly one main test world, always required; `haltedNormally`
// stays in every test world; limits from PD-007. Unknown ids are programming errors.
import { normalizeAlphabet, stageOfTrap, wordKey, wordsUpTo } from './acceptor'
import { canonicalJson, canonicalLevel } from './canonical'
import { error, type Diagnostic, type DiagnosticCode } from './diagnostics'
import { LIMITS } from './limits'
import { isJump, needsSeveralRuns, nfaVerdict } from './nfa'
import { parsePatternText, patternAutomaton } from './pattern'
import {
  levelMode,
  SENSORS,
  type AcceptorSpec,
  type AcceptorTrap,
  type Automaton,
  type EditLocks,
  type Level,
  type LevelStart,
  type LevelTask,
  type Question,
  type LevelMetadata,
  type SensorId,
  type LevelMode,
  type Nondeterminism,
  type RunView,
  type SuccessCriterion,
  type TestCase,
  type Verdict,
  type Word,
  type WordEntry,
  type WordSymbol,
  type World,
} from './types'

export type LevelEdit =
  { readonly ok: true; readonly level: Level } | { readonly ok: false; readonly diagnostic: Diagnostic }

const ok = (level: Level): LevelEdit => ({ ok: true, level })
const reject = (code: DiagnosticCode, id: string, params: Diagnostic['params'] = {}): LevelEdit => ({
  ok: false,
  diagnostic: error(code, { kind: 'testCase', id }, params),
})
const limit = (name: string, max: number, target: Diagnostic['target']): LevelEdit => ({
  ok: false,
  diagnostic: error('LIMIT_EXCEEDED', target, { limit: name, actual: max + 1, max }),
})

export const DEFAULT_MAX_STEPS = LIMITS.defaultTestCaseMaxSteps

function testCase(level: Level, id: string): TestCase {
  const tc = level.testCases.find((x) => x.id === id)
  if (tc === undefined) throw new Error(`level command: unknown test case ${id}`)
  return tc
}

const mapTestCase = (level: Level, id: string, fn: (tc: TestCase) => TestCase): Level => {
  testCase(level, id)
  return { ...level, testCases: level.testCases.map((tc) => (tc.id === id ? fn(tc) : tc)) }
}

export function createLevel(id: string, title: string, mainName: string, world: World): Level {
  return {
    format: 'pandomat-level',
    schemaVersion: 1,
    id,
    revision: 1,
    metadata: { title, description: '', difficulty: 1 },
    testCases: [
      {
        id: 'main',
        name: mainName,
        role: 'main',
        required: true,
        visibility: 'visible',
        world,
        successCriteria: { all: [{ type: 'haltedNormally' }] },
        maxSteps: DEFAULT_MAX_STEPS,
      },
    ],
    hints: [],
  }
}

/** "Als eigenes Level kopieren": new id, revision 1, origin noted (PD-002). */
export function copyLevel(level: Level, id: string): Level {
  return { ...level, id, revision: 1, sourceLevel: { id: level.id, revision: level.revision } }
}

export function setMetadata(level: Level, patch: Partial<LevelMetadata>): LevelEdit {
  const metadata = { ...level.metadata, ...patch }
  const target = { kind: 'level', id: level.id } as const
  const title = metadata.title.trim()
  if (title.length === 0 || title.length > LIMITS.titleMaxLength)
    return limit('titleMaxLength', LIMITS.titleMaxLength, target)
  if (metadata.description.length > LIMITS.descriptionMaxLength) {
    return limit('descriptionMaxLength', LIMITS.descriptionMaxLength, target)
  }
  if (
    !Number.isInteger(metadata.difficulty) ||
    metadata.difficulty < LIMITS.difficultyMin ||
    metadata.difficulty > LIMITS.difficultyMax
  ) {
    return limit('difficulty', LIMITS.difficultyMax, target)
  }
  if ((metadata.story?.length ?? 0) > LIMITS.storyMaxLength)
    return limit('storyMaxLength', LIMITS.storyMaxLength, target)
  const story = metadata.story?.trim()
  const next: { -readonly [K in keyof LevelMetadata]: LevelMetadata[K] } = { ...metadata, title }
  // An empty story is stored as absent.
  if (story === undefined || story.length === 0) delete next.story
  else next.story = story
  return ok({ ...level, metadata: next })
}

/** Program or direct control (ADR-035); `program` is stored as the absent default. */
export function setMode(level: Level, mode: LevelMode): Level {
  const next: { -readonly [K in keyof Level]: Level[K] } = { ...level }
  if (mode === 'program') delete next.mode
  else {
    next.mode = mode
    // Only programs have rules; direct control and acceptors do not (PD-011, ADR-105).
    delete next.maxActionsPerRule
    delete next.allowedSensors
    delete next.offerSplit
  }
  // Direct control has no program: no start program, locks, state limit or task (PD-034).
  if (mode === 'direct') return withoutTaskFields(next)
  return next
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] }

function withoutTaskFields(level: Level): Level {
  const next: Mutable<Level> = { ...level }
  delete next.start
  delete next.locks
  delete next.maxStates
  delete next.offerSplit
  delete next.task
  return next
}

/** The kind of task of an own level (PD-034, ADR-100); `build` with `start` for fix/complete/continue. */
export type TaskChoice = 'build' | LevelStart['purpose'] | LevelTask['type']

/**
 * „Art der Aufgabe“: changes the kind of task. A start program, locks and questions that no longer fit
 * are removed; `program` is the given program a new start, question or comparison begins with. A
 * distinguish level has no example words (the learner finds the word).
 */
export function setTaskChoice(level: Level, choice: TaskChoice, program: Automaton): Level {
  const base: Mutable<Level> = { ...withoutTaskFields(level) }
  // Trying runs while answering belongs to „Was passiert?“ only (ADR-135).
  if (choice !== 'predict' && base.acceptor?.tryRuns !== undefined) {
    const acceptor: Mutable<AcceptorSpec> = { ...base.acceptor }
    delete acceptor.tryRuns
    base.acceptor = acceptor
  }
  if (level.maxActionsPerRule !== undefined) base.maxActionsPerRule = level.maxActionsPerRule
  // „Muster schreiben“ belongs to a plain build task, a pattern beside the task to build tasks (PD-081).
  if (
    base.acceptor !== undefined &&
    ((choice !== 'build' && base.acceptor.writePattern !== undefined) ||
      (!['build', 'fix', 'complete', 'continue'].includes(choice) &&
        base.acceptor.givenPattern !== undefined))
  ) {
    const acceptor: Mutable<AcceptorSpec> = { ...base.acceptor }
    if (choice !== 'build') delete acceptor.writePattern
    if (!['build', 'fix', 'complete', 'continue'].includes(choice)) delete acceptor.givenPattern
    base.acceptor = acceptor
  }
  switch (choice) {
    case 'build':
      return base
    case 'fix':
    case 'complete':
    case 'continue':
      return {
        ...base,
        ...(level.maxStates === undefined ? {} : { maxStates: level.maxStates }),
        ...(level.offerSplit === undefined ? {} : { offerSplit: level.offerSplit }),
        start: {
          purpose: choice,
          automaton: level.start?.automaton ?? program,
          ...(choice === 'continue' ? { fromLevel: level.start?.fromLevel ?? '' } : {}),
        },
        ...(level.locks === undefined ? {} : { locks: level.locks }),
      }
    case 'predict': {
      const first = testCasesOfLevel(level)[0]
      const kind: Question['kind'] = levelMode(level) === 'acceptor' ? 'verdict' : 'endCell'
      const questions =
        level.task?.type === 'predict'
          ? level.task.questions
          : [{ id: 'q1', kind, ...(first === undefined ? {} : { testCaseId: first }) }]
      const pattern = level.task?.type === 'predict' ? level.task.pattern : undefined
      return {
        ...base,
        task: {
          type: 'predict',
          program: predictProgramOf(level) ?? program,
          questions,
          ...(pattern === undefined ? {} : { pattern }),
        },
      }
    }
    case 'distinguish': {
      const programs =
        level.task?.type === 'distinguish' ? level.task.programs : ([program, program] as const)
      const names = level.task?.type === 'distinguish' ? level.task.names : (['A', 'B'] as const)
      const patterns = level.task?.type === 'distinguish' ? level.task.patterns : undefined
      const acceptor = base.acceptor === undefined ? undefined : { ...base.acceptor, words: [] }
      return {
        ...base,
        ...(acceptor === undefined ? {} : { acceptor }),
        task: { type: 'distinguish', programs, names, ...(patterns === undefined ? {} : { patterns }) },
      }
    }
    case 'findRun': {
      // „Lauf finden“ (PD-079) needs a nondeterministic level „Ohne Falle“ and words with a run to Ja;
      // „Finde alle Läufe“ (PD-088) keeps its option, and its words say what the program says.
      const given = level.task?.type === 'findRun' ? level.task.program : (predictProgramOf(level) ?? program)
      const all = level.task?.type === 'findRun' && level.task.all === true
      const acceptor =
        base.acceptor === undefined
          ? undefined
          : {
              ...base.acceptor,
              stage: stageOfTrap('optional'),
              nondeterminism: base.acceptor.nondeterminism ?? ('nextStates' as const),
              words: base.acceptor.words.map((w) => ({ ...w, expected: 'accept' as const })),
            }
      return withDerivedVerdicts({
        ...base,
        ...(acceptor === undefined ? {} : { acceptor }),
        task: { type: 'findRun', program: given, ...(all ? { all: true as const } : {}) },
      })
    }
    case 'stateTable': {
      // „Zustandstabelle“ (PD-083): the table replaces the example words, and the learner's own word
      // is for trying out. A nondeterministic program needs several next states („Ohne Falle“); one
      // with one next state per symbol keeps the level as it is (PD-087).
      const given =
        level.task?.type === 'stateTable' || level.task?.type === 'findRun'
          ? level.task.program
          : (predictProgramOf(level) ?? program)
      const acceptor =
        base.acceptor === undefined
          ? undefined
          : needsSeveralRuns(given) || base.acceptor.nondeterminism !== undefined
            ? {
                ...base.acceptor,
                stage: stageOfTrap('optional'),
                nondeterminism: base.acceptor.nondeterminism ?? ('nextStates' as const),
                words: [],
              }
            : { ...base.acceptor, words: [] }
      return withJumpTable(
        {
          ...base,
          ...(acceptor === undefined ? {} : { acceptor }),
          task: { type: 'stateTable', program: given },
        },
        level.task?.type === 'stateTable' && level.task.table === 'jumps',
      )
    }
    case 'followRun': {
      // „Mitlaufen“ (PD-085): the debugger follows all runs at once, and the words say what the given
      // program says (the learner reads the verdict from the last column).
      const given =
        level.task?.type === 'followRun' ||
        level.task?.type === 'stateTable' ||
        level.task?.type === 'findRun'
          ? level.task.program
          : (predictProgramOf(level) ?? program)
      const acceptor: Mutable<AcceptorSpec> | undefined =
        base.acceptor === undefined ? undefined : { ...base.acceptor }
      if (acceptor !== undefined) delete acceptor.runView
      const showRuns = level.task?.type === 'followRun' ? level.task.showRuns : undefined
      return withDerivedVerdicts({
        ...base,
        ...(acceptor === undefined ? {} : { acceptor }),
        task: { type: 'followRun', program: given, ...(showRuns === undefined ? {} : { showRuns }) },
      })
    }
  }
}

/** The words of the level take their verdict from the given program (or not, then `undefined`). */
export function derivedVerdicts(level: Level): Automaton | undefined {
  const task = level.task
  // „Mitlaufen“ (PD-085) and „Finde alle Läufe“ (PD-088): the learner reads the verdict off the runs.
  if (task?.type === 'followRun' || (task?.type === 'findRun' && task.all === true)) return task.program
  return undefined
}

/** Every word says what the given program says, where the task asks for it; other levels stay. */
export function withDerivedVerdicts(level: Level): Level {
  const program = derivedVerdicts(level)
  if (program === undefined || level.acceptor === undefined) return level
  return editSpec(level, (s) => ({
    ...s,
    words: s.words.map((w) => ({ ...w, expected: nfaVerdict(program, w.word) })),
  }))
}

/** „Finde alle Läufe“ (PD-088): every run of every word, not one run to Ja. */
export function setFindAll(level: Level, on: boolean): Level {
  const task = level.task
  if (task?.type !== 'findRun') return level
  const next: Mutable<Extract<LevelTask, { type: 'findRun' }>> = { ...task }
  delete next.all
  if (on) return withDerivedVerdicts({ ...level, task: { ...next, all: true } })
  // Back to one run to Ja: every word needs one.
  return editSpec({ ...level, task: next }, (s) => ({
    ...s,
    words: s.words.map((w) => ({ ...w, expected: 'accept' as const })),
  }))
}

/** „Sprungtabelle“ (PD-098): one row per state instead of one per set; only with jumps. */
export function setJumpTable(level: Level, on: boolean): Level {
  return withJumpTable(level, on)
}

/** The jump table where it is wanted and possible: a level with jumps and a program with a jump. */
function withJumpTable(level: Level, on: boolean): Level {
  const task = level.task
  if (task?.type !== 'stateTable') return level
  const next: Mutable<Extract<LevelTask, { type: 'stateTable' }>> = { ...task }
  delete next.table
  const possible = level.acceptor?.nondeterminism === 'jumps' && task.program.transitions.some(isJump)
  return { ...level, task: on && possible ? { ...next, table: 'jumps' } : next }
}

/** „Mitlaufen“: the rows of the runs above the open column (several next states only, PD-085). */
export function setShowRuns(level: Level, on: boolean): Level {
  const task = level.task
  if (task?.type !== 'followRun') return level
  const next: Mutable<Extract<LevelTask, { type: 'followRun' }>> = { ...task }
  delete next.showRuns
  return {
    ...level,
    task: on && level.acceptor?.nondeterminism !== undefined ? { ...next, showRuns: true } : next,
  }
}

const testCasesOfLevel = (level: Level): string[] =>
  level.acceptor === undefined ? level.testCases.map((tc) => tc.id) : level.acceptor.words.map((w) => w.id)

const predictProgramOf = (level: Level): Automaton | undefined =>
  level.task?.type === 'predict' ? level.task.program : undefined

/** The start program of a fix, complete or continue level; locks by id that no longer exist are dropped. */
export function setStartProgram(level: Level, automaton: Automaton): Level {
  if (level.start === undefined) throw new Error(`setStartProgram: ${level.id} has no start program`)
  const states = new Set(automaton.states.map((s) => s.id))
  const rules = new Set(automaton.transitions.map((t) => t.id))
  const locks = level.locks === undefined ? undefined : pruneLocks(level.locks, states, rules)
  const next: Mutable<Level> = { ...level, start: { ...level.start, automaton } }
  if (locks === undefined) delete next.locks
  else next.locks = locks
  return next
}

function pruneLocks(locks: EditLocks, states: Set<string>, rules: Set<string>): EditLocks | undefined {
  const lockedStates = (locks.lockedStates ?? []).filter((id) => states.has(id))
  const lockedRules = (locks.lockedRules ?? []).filter((id) => rules.has(id))
  const next = {
    ...(locks.editable === undefined ? {} : { editable: locks.editable }),
    ...(lockedStates.length === 0 ? {} : { lockedStates }),
    ...(lockedRules.length === 0 ? {} : { lockedRules }),
  }
  return Object.keys(next).length === 0 ? undefined : next
}

/** „Baut auf Level … auf“ (ADR-097). */
export function setFromLevel(level: Level, fromLevel: string): Level {
  if (level.start?.purpose !== 'continue')
    throw new Error(`setFromLevel: ${level.id} is not a continue level`)
  return { ...level, start: { ...level.start, fromLevel } }
}

/** What may change and which states stay exactly as given (ADR-096); empty locks are removed. */
export function setLocks(level: Level, locks: EditLocks): Level {
  const next: Mutable<Level> = { ...level }
  const pruned = pruneLocks(locks, new Set(locks.lockedStates), new Set(locks.lockedRules))
  if (pruned === undefined) delete next.locks
  else next.locks = pruned
  return next
}

/** „Höchstens n Zustände“ (ADR-101); `undefined` removes the limit. */
export function setMaxStates(level: Level, max: number | undefined): LevelEdit {
  const next: Mutable<Level> = { ...level }
  if (max === undefined) delete next.maxStates
  else if (!Number.isInteger(max) || max < 1 || max > LIMITS.statesMax)
    return limit('statesMax', LIMITS.statesMax, { kind: 'level', id: level.id })
  else next.maxStates = max
  return ok(next)
}

/** „In Einzelschritte aufteilen“ offered (`true`, the default) or not (ADR-101). */
export function setOfferSplit(level: Level, offer: boolean): Level {
  const next: Mutable<Level> = { ...level }
  if (offer) delete next.offerSplit
  else next.offerSplit = false
  return next
}

/** The given program of a predict level or one of the two acceptors of a distinguish level. */
export function setTaskProgram(level: Level, automaton: Automaton, index: 0 | 1 = 0): Level {
  const task = level.task
  if (task?.type === 'followRun' || task?.type === 'findRun')
    return withDerivedVerdicts({ ...level, task: { ...task, program: automaton } })
  if (task?.type === 'stateTable')
    return withJumpTable({ ...level, task: { ...task, program: automaton } }, task.table === 'jumps')
  if (task?.type === 'predict') return { ...level, task: { ...task, program: automaton } }
  if (task?.type === 'distinguish') {
    const programs =
      index === 0 ? ([automaton, task.programs[1]] as const) : ([task.programs[0], automaton] as const)
    return { ...level, task: { ...task, programs } }
  }
  throw new Error(`setTaskProgram: ${level.id} has no given program`)
}

export function setDistinguishName(level: Level, index: 0 | 1, name: string): Level {
  const task = level.task
  if (task?.type !== 'distinguish')
    throw new Error(`setDistinguishName: ${level.id} is not a distinguish level`)
  const trimmed = name.trim().slice(0, 40)
  if (trimmed === '') return level
  const names = index === 0 ? ([trimmed, task.names[1]] as const) : ([task.names[0], trimmed] as const)
  return { ...level, task: { ...task, names } }
}

function editQuestions(level: Level, fn: (qs: readonly Question[]) => readonly Question[]): Level {
  const task = level.task
  if (task?.type !== 'predict') throw new Error(`level command: ${level.id} is not a predict level`)
  return { ...level, task: { ...task, questions: fn(task.questions) } }
}

/** „Frage hinzufügen“: at most 10 questions (ADR-098). */
export function addQuestion(level: Level, question: Question): LevelEdit {
  const count = level.task?.type === 'predict' ? level.task.questions.length : 0
  if (count >= 10) return limit('questionsMax', 10, { kind: 'level', id: level.id })
  return ok(editQuestions(level, (qs) => [...qs, question]))
}

export function updateQuestion(level: Level, question: Question): Level {
  return editQuestions(level, (qs) => qs.map((q) => (q.id === question.id ? question : q)))
}

export function removeQuestion(level: Level, id: string): Level {
  return editQuestions(level, (qs) => qs.filter((q) => q.id !== id))
}

/** "Nur eine Aktion pro Regel" (PD-011): `undefined` allows action sequences again. */
export function setMaxActionsPerRule(level: Level, max: number | undefined): LevelEdit {
  const next: { -readonly [K in keyof Level]: Level[K] } = { ...level }
  if (max === undefined) delete next.maxActionsPerRule
  else if (!Number.isInteger(max) || max < 1 || max > LIMITS.actionsPerTransitionMax) {
    return limit('actionsPerTransitionMax', LIMITS.actionsPerTransitionMax, { kind: 'level', id: level.id })
  } else next.maxActionsPerRule = max
  return ok(next)
}

/**
 * „Sensoren in diesem Level“ (PD-037, ADR-105): the sensors a program level offers, in the order
 * of `SENSORS`. All of them (or `undefined`) removes the field.
 */
export function setAllowedSensors(level: Level, sensors: readonly SensorId[] | undefined): LevelEdit {
  const next: Mutable<Level> = { ...level }
  const chosen = sensors === undefined ? SENSORS : SENSORS.filter((s) => sensors.includes(s))
  if (chosen.length === SENSORS.length) delete next.allowedSensors
  else next.allowedSensors = chosen
  return ok(next)
}

export function setHints(level: Level, hints: readonly string[]): LevelEdit {
  const target = { kind: 'level', id: level.id } as const
  if (hints.length > LIMITS.hintsMax) return limit('hintsMax', LIMITS.hintsMax, target)
  if (hints.some((h) => h.length > LIMITS.hintMaxLength))
    return limit('hintMaxLength', LIMITS.hintMaxLength, target)
  return ok({ ...level, hints: hints.map((h) => h.trim()).filter((h) => h.length > 0) })
}

export function addTestCase(level: Level, id: string, name: string, world: World): LevelEdit {
  if (level.testCases.some((tc) => tc.id === id)) throw new Error(`addTestCase: id ${id} is taken`)
  if (level.testCases.length >= LIMITS.testCasesMax) {
    return limit('testCasesMax', LIMITS.testCasesMax, { kind: 'level', id: level.id })
  }
  const main = level.testCases.find((tc) => tc.role === 'main')
  const added: TestCase = {
    id,
    name,
    role: 'additional',
    required: true,
    visibility: 'visible',
    world,
    successCriteria: { all: [{ type: 'haltedNormally' }] },
    maxSteps: main?.maxSteps ?? DEFAULT_MAX_STEPS,
  }
  return ok({ ...level, testCases: [...level.testCases, added] })
}

/** Copies world, criteria and limit of a test world (as an additional world). */
export function duplicateTestCase(level: Level, sourceId: string, id: string, name: string): LevelEdit {
  const source = testCase(level, sourceId)
  const added = addTestCase(level, id, name, source.world)
  if (!added.ok) return added
  return ok(
    mapTestCase(added.level, id, (tc) => ({
      ...tc,
      successCriteria: source.successCriteria,
      maxSteps: source.maxSteps,
    })),
  )
}

export function removeTestCase(level: Level, id: string): LevelEdit {
  if (testCase(level, id).role === 'main') return reject('NO_MAIN_TEST_CASE', id)
  return ok({ ...level, testCases: level.testCases.filter((tc) => tc.id !== id) })
}

export function renameTestCase(level: Level, id: string, name: string): LevelEdit {
  const trimmed = name.trim()
  if (trimmed.length === 0 || trimmed.length > LIMITS.titleMaxLength) {
    return limit('titleMaxLength', LIMITS.titleMaxLength, { kind: 'testCase', id })
  }
  return ok(mapTestCase(level, id, (tc) => ({ ...tc, name: trimmed })))
}

/** Makes a test world the main world; the previous main becomes an additional (still required) world. */
export function setMainTestCase(level: Level, id: string): LevelEdit {
  testCase(level, id)
  return ok({
    ...level,
    testCases: level.testCases.map((tc) =>
      tc.id === id
        ? { ...tc, role: 'main', required: true }
        : tc.role === 'main'
          ? { ...tc, role: 'additional' }
          : tc,
    ),
  })
}

export function setRequired(level: Level, id: string, required: boolean): LevelEdit {
  if (!required && testCase(level, id).role === 'main') return reject('MAIN_TEST_CASE_NOT_REQUIRED', id)
  return ok(mapTestCase(level, id, (tc) => ({ ...tc, required })))
}

export function setMaxSteps(level: Level, id: string, maxSteps: number): LevelEdit {
  if (!Number.isInteger(maxSteps) || maxSteps < LIMITS.maxStepsMin || maxSteps > LIMITS.maxStepsMax) {
    return reject('LIMIT_EXCEEDED', id, { limit: 'maxSteps', actual: maxSteps, max: LIMITS.maxStepsMax })
  }
  return ok(mapTestCase(level, id, (tc) => ({ ...tc, maxSteps })))
}

export function setTestCaseWorld(level: Level, id: string, world: World): LevelEdit {
  return ok(mapTestCase(level, id, (tc) => ({ ...tc, world })))
}

export function addCriterion(level: Level, id: string, criterion: SuccessCriterion): LevelEdit {
  const criteria = testCase(level, id).successCriteria.all
  if (criterion.type === 'haltedNormally') return ok(level)
  if (criteria.length >= 20) return reject('LIMIT_EXCEEDED', id, { limit: 'criteria', actual: 21, max: 20 })
  return ok(mapTestCase(level, id, (tc) => ({ ...tc, successCriteria: { all: [...criteria, criterion] } })))
}

export function updateCriterion(
  level: Level,
  id: string,
  index: number,
  criterion: SuccessCriterion,
): LevelEdit {
  const criteria = testCase(level, id).successCriteria.all
  const current = criteria[index]
  if (current === undefined) throw new Error(`updateCriterion: no criterion ${String(index)}`)
  if (current.type === 'haltedNormally' || criterion.type === 'haltedNormally') {
    return reject('MISSING_HALTED_NORMALLY', id)
  }
  return ok(
    mapTestCase(level, id, (tc) => ({
      ...tc,
      successCriteria: { all: criteria.map((c, i) => (i === index ? criterion : c)) },
    })),
  )
}

export function removeCriterion(level: Level, id: string, index: number): LevelEdit {
  const criteria = testCase(level, id).successCriteria.all
  const current = criteria[index]
  if (current === undefined) throw new Error(`removeCriterion: no criterion ${String(index)}`)
  if (current.type === 'haltedNormally') return reject('MISSING_HALTED_NORMALLY', id)
  return ok(
    mapTestCase(level, id, (tc) => ({
      ...tc,
      successCriteria: { all: criteria.filter((_, i) => i !== index) },
    })),
  )
}

/**
 * Canonical form of everything that decides success (test worlds, criteria, limits, roles); metadata,
 * hints and test-world names excluded. A change here requires a new revision once progress exists
 * (PD-004).
 */
export function levelSemantics(level: Level): string {
  return canonicalJson(
    // The mode decides how success is reached, so it belongs to the semantics (ADR-035).
    [
      levelMode(level),
      // A test world's name is display text like the title; questions and results use its id (ADR-106).
      canonicalLevel({
        ...level,
        metadata: { title: '', description: '', difficulty: 1 },
        hints: [],
      }).testCases.map((tc) => ({ ...tc, name: '' })),
      // Words, expected verdicts, alphabet and level rule decide success of acceptor levels (PD-012).
      ...(level.acceptor === undefined ? [] : [level.acceptor]),
      // Allowing fewer actions per rule changes which programs pass (PD-011).
      ...(level.maxActionsPerRule === undefined ? [] : [{ maxActionsPerRule: level.maxActionsPerRule }]),
      // Withholding a sensor changes which programs run (ADR-105).
      ...(level.allowedSensors === undefined ? [] : [{ allowedSensors: level.allowedSensors }]),
      // Task type, start program, locks, questions and the state limit decide success too (ADR-100).
      ...(level.task === undefined ? [] : [{ task: level.task }]),
      ...(level.start === undefined ? [] : [{ start: level.start }]),
      ...(level.locks === undefined ? [] : [{ locks: level.locks }]),
      ...(level.maxStates === undefined ? [] : [{ maxStates: level.maxStates }]),
      ...(level.offerSplit === undefined ? [] : [{ offerSplit: level.offerSplit }]),
    ],
  )
}

// --- Acceptor levels (PD-012, concept §5.6) ---------------------------------------------------------

/** First words of a new acceptor level: the empty word (Ja) and one blossom (Nein). */
const STARTER_WORDS: readonly WordEntry[] = [
  { id: 'w1', word: [], expected: 'accept' },
  { id: 'w2', word: ['pink'], expected: 'reject' },
]

/**
 * Switches between program/direct and acceptor. An acceptor level has example words instead of test
 * worlds; switching back starts with one empty main world. The caller warns before data is lost.
 */
export function setLevelKind(level: Level, mode: LevelMode, mainName: string, world: World): Level {
  // Given programs are of the old kind: the task starts again as „Programm bauen“ (PD-034).
  if ((mode === 'acceptor') !== (level.acceptor !== undefined)) level = withoutTaskFields(level)
  if (mode === 'acceptor') {
    if (level.acceptor !== undefined) return level
    return {
      ...setMode(level, 'acceptor'),
      testCases: [],
      acceptor: { alphabet: ['none', 'pink'], stage: 'explicit', words: STARTER_WORDS },
    }
  }
  const rest: { -readonly [K in keyof Level]: Level[K] } = { ...setMode(level, mode) }
  delete rest.acceptor
  if (level.acceptor === undefined) return rest
  return { ...rest, testCases: createLevel(level.id, '', mainName, world).testCases }
}

function editSpec(level: Level, fn: (spec: AcceptorSpec) => AcceptorSpec): Level {
  if (level.acceptor === undefined) throw new Error(`level command: ${level.id} is not an acceptor level`)
  return { ...level, acceptor: fn(level.acceptor) }
}

export function setAlphabet(level: Level, alphabet: readonly WordSymbol[]): Level {
  return editSpec(level, (s) => ({ ...s, alphabet: normalizeAlphabet(['none', ...alphabet]) }))
}

/** Questions about several runs (PD-079): only a nondeterministic level asks them. */
const SEVERAL_RUNS_KINDS: ReadonlySet<Question['kind']> = new Set(['statesAfter', 'runCount', 'why'])

/**
 * „Art des Automaten“ (PD-079): several next states, and jumps, need „Ohne Falle“. One next state per
 * symbol drops what only several runs have: the start view, trying runs while answering and the
 * questions about several runs. „Lauf finden“ always has several runs, and so does a „Zustandstabelle“
 * of a program with several next states or jumps, so they keep them.
 */
export function setNondeterminism(level: Level, nondeterminism: Nondeterminism | undefined): Level {
  if (
    nondeterminism === undefined &&
    (level.task?.type === 'findRun' ||
      (level.task?.type === 'stateTable' && needsSeveralRuns(level.task.program)))
  )
    return level
  const edited = editSpec(level, (s) => {
    const next: Mutable<AcceptorSpec> = { ...s }
    if (nondeterminism !== undefined) return { ...next, nondeterminism, stage: stageOfTrap('optional') }
    delete next.nondeterminism
    delete next.runView
    delete next.tryRuns
    return next
  })
  const task = edited.task
  // The jump table (PD-098) needs jumps.
  if (task?.type === 'stateTable') return withJumpTable(edited, task.table === 'jumps')
  // „Mitlaufen“ with one next state per symbol has only one run: no rows of runs to merge.
  if (nondeterminism === undefined && task?.type === 'followRun') return setShowRuns(edited, false)
  if (nondeterminism !== undefined || task?.type !== 'predict') return edited
  return {
    ...edited,
    task: { ...task, questions: task.questions.filter((q) => !SEVERAL_RUNS_KINDS.has(q.kind)) },
  }
}

/** How the debugger starts (PD-079): „Alle Läufe“ is the default and is not stored. */
export function setRunView(level: Level, view: RunView): Level {
  return editSpec(level, (s) => {
    const next: Mutable<AcceptorSpec> = { ...s }
    delete next.runView
    return view === 'all' ? next : { ...next, runView: view }
  })
}

/** „Was passiert?“ with several runs (ADR-135): the debugger is open while answering. */
export function setTryRuns(level: Level, on: boolean): Level {
  return editSpec(level, (s) => {
    const next: Mutable<AcceptorSpec> = { ...s }
    delete next.tryRuns
    return on ? { ...next, tryRuns: true } : next
  })
}

/** The automaton to convert, read-only beside the task (PD-079, chapters 3 and 5); none removes it. */
export function setGiven(level: Level, automaton: Automaton | undefined): Level {
  return editSpec(level, (s) => {
    const next: Mutable<AcceptorSpec> = { ...s }
    delete next.given
    // The table of the given automaton goes with it (PD-083).
    if (automaton === undefined) delete next.givenTable
    // The jump table needs a jump (PD-098); without one the table of sets stays.
    else if (next.givenTable === 'jumps' && !automaton.transitions.some(isJump)) next.givenTable = true
    return automaton === undefined ? next : { ...next, given: automaton }
  })
}

/**
 * „Als Zustandstabelle zeigen“ (PD-083): the given automaton beside the task as its filled table;
 * `'jumps'` as its „Sprungtabelle“ (PD-098), only if it has a jump.
 */
export function setGivenTable(level: Level, table: boolean | 'jumps'): Level {
  return editSpec(level, (s) => {
    const next: Mutable<AcceptorSpec> = { ...s }
    delete next.givenTable
    if (s.given === undefined || table === false) return next
    return { ...next, givenTable: table === 'jumps' && s.given.transitions.some(isJump) ? 'jumps' : true }
  })
}

/** What a build level does with a pattern (PD-081): the learner writes one, or one stands beside the task. */
export type BuildPatternRole = 'write' | 'given'

/**
 * The pattern of a build level (PD-081): „Muster schreiben“ (`writePattern`, which needs several next
 * states „Ohne Falle“, the rules of the position automaton), a pattern beside the task
 * (`givenPattern`), or none. The text is stored as it is; validation names a pattern that does not parse.
 */
export function setBuildPattern(level: Level, role: BuildPatternRole | undefined, text: string): Level {
  return editSpec(level, (s) => {
    const next: Mutable<AcceptorSpec> = { ...s }
    delete next.writePattern
    delete next.givenPattern
    if (role === undefined) return next
    if (role === 'given') return { ...next, givenPattern: text }
    return { ...next, writePattern: text, nondeterminism: 'nextStates', stage: stageOfTrap('optional') }
  })
}

/**
 * „Passt das Wort?“ and „Gleich oder verschieden?“ with patterns (PD-081): the level shows the
 * patterns, and the given programs become their position automata (start called `startName`). A
 * predict task takes the first pattern, a comparison both. A pattern that does not parse changes
 * nothing; `undefined` shows the programs again and keeps them. Position automata may have several
 * next states, so a deterministic level gets „Mehrere Folgezustände“.
 */
export function setTaskPatterns(
  level: Level,
  patterns: readonly [string, string] | readonly [string] | undefined,
  startName: string,
): Level {
  const task = level.task
  if (task?.type !== 'predict' && task?.type !== 'distinguish')
    throw new Error(`setTaskPatterns: ${level.id} shows no programs`)
  if (patterns === undefined) {
    const next: Mutable<typeof task> = { ...task }
    if (next.type === 'predict') delete next.pattern
    else delete next.patterns
    return { ...level, task: next }
  }
  const alphabet = level.acceptor?.alphabet
  const automata = patterns.map((p) => {
    const parsed = parsePatternText(p, alphabet)
    return parsed.ok ? patternAutomaton(parsed.node, startName) : undefined
  })
  const [first, second] = automata
  const [p0, p1] = patterns
  if (first === undefined || automata.includes(undefined)) return level
  const withRuns =
    level.acceptor?.nondeterminism === undefined ? setNondeterminism(level, 'nextStates') : level
  // „Warum?“ asks about the runs of an automaton, which a pattern level does not show (PD-089).
  const questions = task.type === 'predict' ? task.questions.filter((q) => q.kind !== 'why') : []
  if (task.type === 'predict')
    return { ...withRuns, task: { ...task, program: first, pattern: p0, questions } }
  if (second === undefined || p1 === undefined) return level
  return { ...withRuns, task: { ...task, programs: [first, second], patterns: [p0, p1] } }
}

/** „Mit Falle“ or „Ohne Falle“ (PD-076), stored as `stage` (ADR-133). */
export function setTrap(level: Level, trap: AcceptorTrap): Level {
  return editSpec(level, (s) => ({ ...s, stage: stageOfTrap(trap) }))
}

export function setLanguageNotation(level: Level, notation: string): LevelEdit {
  if (notation.length > LIMITS.languageNotationMaxLength) {
    return limit('languageNotationMaxLength', LIMITS.languageNotationMaxLength, {
      kind: 'level',
      id: level.id,
    })
  }
  const metadata: { -readonly [K in keyof LevelMetadata]: LevelMetadata[K] } = { ...level.metadata }
  if (notation.trim() === '') delete metadata.languageNotation
  else metadata.languageNotation = notation.trim()
  return ok({ ...level, metadata })
}

const wordTarget = (id: string) => ({ kind: 'word', id }) as const

export function addWord(level: Level, id: string, word: Word, expected: Verdict): LevelEdit {
  const spec = level.acceptor
  if (spec === undefined) throw new Error(`level command: ${level.id} is not an acceptor level`)
  if (spec.words.length >= LIMITS.wordsMax)
    return limit('wordsMax', LIMITS.wordsMax, { kind: 'level', id: level.id })
  if (word.length > LIMITS.wordLengthMax) return limit('wordLengthMax', LIMITS.wordLengthMax, wordTarget(id))
  if (spec.words.some((w) => wordKey(w.word) === wordKey(word))) {
    return { ok: false, diagnostic: error('DUPLICATE_WORD', wordTarget(id)) }
  }
  return ok(
    withDerivedVerdicts(editSpec(level, (s) => ({ ...s, words: [...s.words, { id, word, expected }] }))),
  )
}

export function removeWord(level: Level, id: string): Level {
  return editSpec(level, (s) => ({ ...s, words: s.words.filter((w) => w.id !== id) }))
}

export function setWordExpected(level: Level, id: string, expected: Verdict): Level {
  // „Mitlaufen“ and „Finde alle Läufe“: the given program decides (PD-085, PD-088).
  if (derivedVerdicts(level) !== undefined) return level
  return editSpec(level, (s) => ({ ...s, words: s.words.map((w) => (w.id === id ? { ...w, expected } : w)) }))
}

/** The main word is the first one; it is shown when the level opens. */
export function setMainWord(level: Level, id: string): Level {
  return editSpec(level, (s) => {
    const main = s.words.find((w) => w.id === id)
    return main === undefined ? s : { ...s, words: [main, ...s.words.filter((w) => w.id !== id)] }
  })
}

/**
 * "Wörter bis Länge n ergänzen" (concept §4.2): adds every missing word up to `maxLength`, in order,
 * with the verdict "Nein" for the author to set; stops at `wordsMax`.
 */
export function addWordsUpTo(
  level: Level,
  maxLength: number,
  nextId: (taken: readonly string[]) => string,
): Level {
  const edited = editSpec(level, (s) => {
    const words = [...s.words]
    const known = new Set(words.map((w) => wordKey(w.word)))
    for (const word of wordsUpTo(s.alphabet, maxLength)) {
      if (words.length >= LIMITS.wordsMax) break
      if (known.has(wordKey(word))) continue
      known.add(wordKey(word))
      words.push({ id: nextId(words.map((w) => w.id)), word, expected: 'reject' })
    }
    return { ...s, words }
  })
  return withDerivedVerdicts(edited)
}
