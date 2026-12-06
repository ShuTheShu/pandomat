// fixtures/golden/task-cases.json: the further task types (PD-034, ADR-096 to ADR-101) – computed
// answers of predict questions, cycle proofs, edit locks and the state limit, acceptor equivalence
// and the validation of the new level fields. tools/validate_bundle.py checks the same cases with
// its own implementation.
import { describe, expect, it } from 'vitest'
import { trapOfStage } from '../../src/core/acceptor'
import { acceptorsEquivalent } from '../../src/core/acceptor-equivalence'
import { validateAutomaton } from '../../src/core/automaton'
import { codesOf, type Diagnostic, type DiagnosticTarget } from '../../src/core/diagnostics'
import { levelRequirements, validateLevel } from '../../src/core/level'
import { programChanges } from '../../src/core/locks'
import type { Automaton, Level } from '../../src/core/types'
import { readValue } from '../../src/persistence/import'
import { runToCompletion } from '../../src/simulation/headless'
import { expectedAnswer } from '../../src/simulation/prediction'
import { taskCases, type AutomatonRef, type LevelFragment, type TaskCase } from './fixtures'

const { automata, cases } = taskCases()

function named(ref: AutomatonRef): Automaton {
  if (typeof ref !== 'string') return ref
  const automaton = automata[ref]
  if (automaton === undefined) throw new Error(`unknown automaton ${ref}`)
  return automaton
}

/** A level from a case fragment: header, empty test worlds, named automata resolved. */
function levelOf(id: string, fragment: LevelFragment): Level {
  const level = {
    format: 'pandomat-level',
    schemaVersion: 1,
    id,
    revision: 1,
    metadata: { title: 'Golden case', description: '', difficulty: 1 },
    testCases: [],
    ...fragment,
  } as unknown as Level & {
    start?: { automaton: AutomatonRef }
    task?: { program?: AutomatonRef; programs?: AutomatonRef[] }
    acceptor?: { given?: AutomatonRef }
  }
  const start =
    level.start === undefined ? {} : { start: { ...level.start, automaton: named(level.start.automaton) } }
  const task = level.task
  const resolvedTask =
    task === undefined
      ? {}
      : {
          task: {
            ...task,
            ...(task.program === undefined ? {} : { program: named(task.program) }),
            ...(task.programs === undefined ? {} : { programs: task.programs.map(named) }),
          },
        }
  const given = level.acceptor?.given
  const acceptor = given === undefined ? {} : { acceptor: { ...level.acceptor, given: named(given) } }
  return { ...level, ...start, ...resolvedTask, ...acceptor } as Level
}

const target = (t: DiagnosticTarget): string =>
  t.kind === 'automaton' ? 'automaton' : `${t.kind}:${t.id ?? ''}`

/** `CODE target k=v …` with params sorted by key, the form of the fixture. */
function describeDiagnostic(d: Diagnostic): string {
  const params = Object.entries(d.params)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${String(v)}`)
  return [d.code, target(d.target), ...params].join(' ')
}

const byCategory = <C extends TaskCase['category']>(category: C) =>
  cases
    .filter((c): c is Extract<TaskCase, { category: C }> => c.category === category)
    .map((c) => [c.id, c] as const)

describe('task golden cases – predict questions (ADR-098)', () => {
  it.each(byCategory('predict'))('%s', (id, c) => {
    const level = levelOf(id, c.level)
    const questions = level.task?.type === 'predict' ? level.task.questions : []
    expect(questions.map((q) => q.id).sort()).toEqual(Object.keys(c.expected).sort())
    for (const q of questions) {
      const result = expectedAnswer(level, q)
      const actual = result.ok
        ? { answer: result.answer }
        : { undefined: String(result.diagnostic.params.reason), code: result.diagnostic.code }
      const want = c.expected[q.id]
      expect({ question: q.id, ...actual }).toEqual({
        question: q.id,
        ...want,
        ...(want?.undefined === undefined ? {} : { code: 'QUESTION_UNDEFINED' }),
      })
    }
  })
})

describe('task golden cases – cycle detection (ADR-098)', () => {
  it.each(byCategory('cycle'))('%s', (_id, c) => {
    const automaton = named(c.automaton)
    expect(validateAutomaton(automaton).errors).toEqual([])
    const result = runToCompletion(automaton, c.world, c.maxSteps, undefined, { detectCycles: true })
    expect({
      status: result.status,
      steps: result.steps,
      stateId: result.stateId,
      panda: result.world.panda,
      cycle: (result.status === 'stepLimitExceeded' ? result.cycle : undefined) ?? null,
    }).toEqual(c.expected)
  })
})

describe('task golden cases – locks and state limit (ADR-096, ADR-101)', () => {
  it.each(byCategory('requirements'))('%s', (id, c) => {
    const level = levelOf(id, c.level)
    const automaton = named(c.automaton)
    const base = c.snapshot ?? level.start?.automaton
    if (c.expected.changes !== undefined) {
      if (base === undefined) throw new Error(`${id}: changes need a start program`)
      const changes = programChanges(base, automaton).map((ch) => `${ch.kind} ${target(ch.target)}`)
      expect(changes.sort()).toEqual([...c.expected.changes].sort())
    }
    const requirements = levelRequirements(level, automaton, c.snapshot).map(describeDiagnostic)
    expect(requirements.sort()).toEqual([...c.expected.requirements].sort())
  })
})

describe('task golden cases – acceptor equivalence (ADR-099)', () => {
  it.each(byCategory('equivalence'))('%s', (_id, c) => {
    const context = { alphabet: c.alphabet, trap: trapOfStage(c.stage) }
    const [a, b] = [named(c.a), named(c.b)]
    expect(validateAutomaton(a, context).errors).toEqual([])
    expect(validateAutomaton(b, context).errors).toEqual([])
    const want = c.expected.equivalent
      ? { equivalent: true }
      : { equivalent: false, shortest: c.expected.shortest }
    expect(acceptorsEquivalent(a, b, context)).toEqual(want)
    expect(acceptorsEquivalent(b, a, context)).toEqual(want)
  })
})

describe('task golden cases – level validation (ADR-100)', () => {
  it.each(byCategory('levelValidation'))('%s', (id, c) => {
    const level = levelOf(id, c.level)
    expect(codesOf(validateLevel(level).errors)).toEqual([...c.expected.errors].sort())
    // The file form passes the level schema; only the semantic check rejects it.
    const read = readValue(level, { expected: ['level'] })
    expect(read.ok ? [] : codesOf(read.diagnostics)).toEqual([...c.expected.errors].sort())
  })
})
