// REF-01/REF-02/REF-04 (PD-003, ADR-017): every built-in level's reference automaton passes all
// required test worlds unchanged with the real core engine; a broken solution fails and names
// level and test world. The further task types (PD-034, ADR-096 to ADR-101, concept §5.7) are
// proven well defined here too: start programs of fix and complete levels do not already solve
// them, continue levels start with their predecessor's reference, every question of a predict level
// has an answer, and the stored answer of a distinguish level is the computed one.
import { describe, expect, it } from 'vitest'
import { applyAction } from '../../src/core/actions'
import { openCasesOf } from '../../src/core/automaton'
import { setAnswer } from '../../src/core/answers'
import { canonicalAutomaton } from '../../src/core/canonical'
import {
  followCellId,
  followColumnsOf,
  followDone,
  followEndId,
  FOLLOW_WORD_MAX,
} from '../../src/core/follow-run'
import { acceptorContextOf, levelRequirements, validateLevel } from '../../src/core/level'
import { STOP_STATE_ID } from '../../src/core/limits'
import {
  ACTIONS,
  SENSORS,
  levelMode,
  taskType,
  type Automaton,
  type Level,
  type TestCase,
} from '../../src/core/types'
import { checkDistinguish, distinguishSolution } from '../../src/simulation/distinguish'
import { runToCompletion } from '../../src/simulation/headless'
import { checkLevel, checkTestCase } from '../../src/simulation/level-checker'
import { expectedAnswer, undefinedQuestions } from '../../src/simulation/prediction'
import { executeStep } from '../../src/simulation/step'
import { actionsAvailableAt, sensorsAvailableAt } from '../../src/state/learn-path'
import { referenceAnswers, referenceSolutions, seedLevels } from './fixtures'

const levels = seedLevels()
const solutions = referenceSolutions()
const answers = referenceAnswers()
const byTask = (type: ReturnType<typeof taskType>) => levels.filter((l) => taskType(l) === type)
const buildLevels = byTask('build')
const predictLevels = byTask('predict')
const distinguishLevels = byTask('distinguish')
const followLevels = byTask('followRun')
const cases = (list: readonly Level[]) => list.map((l) => [l.id, l] as const)

function referenceFor(level: Level): Automaton {
  const solution = solutions.find((s) => s.levelId === level.id && s.revision === level.revision)
  if (solution === undefined) throw new Error(`no reference automaton for ${level.id} r${level.revision}`)
  return solution.automaton
}

function levelById(id: string): Level {
  const level = levels.find((l) => l.id === id)
  if (level === undefined) throw new Error(`no level ${id}`)
  return level
}

/** Human-readable failures, e.g. "L01-vor-dem-felsen/main: fail" or a broken lock. */
function failures(level: Level, automaton: Automaton): string[] {
  const result = checkLevel(level, automaton)
  if (!result.ok) return result.errors.map((e) => `${level.id}: ${e.code}`)
  return [
    ...result.check.results
      .filter((r) => r.required && r.outcome !== 'pass')
      .map((r) => `${level.id}/${r.testCaseId}: ${r.outcome}`),
    ...(result.check.openItems ?? []).map((d) => `${level.id}: ${d.code} ${String(d.params.lock ?? '')}`),
  ]
}

describe('every built-in level is valid (PD-034, ADR-100)', () => {
  it.each(cases(levels))('%s has no validation errors', (_id, level) => {
    expect(validateLevel(level).errors).toEqual([])
  })

  it('has one fixture entry per build and distinguish level and revision, and none for others', () => {
    const entries = [...solutions, ...answers].map((e) => `${e.levelId} r${String(e.revision)}`)
    expect(new Set(entries).size).toBe(entries.length)
    const expected = [...buildLevels, ...distinguishLevels].map((l) => `${l.id} r${String(l.revision)}`)
    expect([...entries].sort()).toEqual([...expected].sort())
    for (const a of answers) expect(taskType(levelById(a.levelId)), a.levelId).toBe('distinguish')
  })
})

describe('REF-01 built-in build levels are solvable by their reference automata', () => {
  it('provides at least six build levels, each with a reference automaton for its revision', () => {
    expect(buildLevels.length).toBeGreaterThanOrEqual(6)
    for (const level of buildLevels) expect(() => referenceFor(level)).not.toThrow()
  })

  it.each(cases(buildLevels))('%s passes all required test worlds and respects its locks', (_id, level) => {
    const reference = referenceFor(level)
    expect(failures(level, reference)).toEqual([])
    expect(levelRequirements(level, reference)).toEqual([])
    const result = checkLevel(level, reference)
    expect(result.ok && result.check.completed).toBe(true)
  })
})

describe('PD-008 coverage, counted on the Mealy references of build levels only (PD-034)', () => {
  const mealy = buildLevels
    .filter((l) => levelMode(l) !== 'acceptor')
    .map((l) => [l, referenceFor(l)] as const)

  /** True if a single move of the reference run in this world wraps around the torus. */
  function crossesEdge(automaton: Automaton, tc: TestCase): boolean {
    let state = automaton.startStateId
    let world = tc.world
    for (let step = 1; step <= tc.maxSteps && state !== STOP_STATE_ID; step++) {
      const outcome = executeStep(automaton, state, world, step)
      if (!outcome.ok) return false
      let current = world
      for (const action of outcome.record.actions) {
        const next = applyAction(current, action)
        if (!next.ok) return false
        const dx = Math.abs(next.world.panda.x - current.panda.x)
        const dy = Math.abs(next.world.panda.y - current.panda.y)
        if (dx > 1 || dy > 1) return true
        current = next.world
      }
      world = outcome.world
      state = outcome.record.toStateId
    }
    return false
  }

  it('at least two references have two or more normal states', () => {
    expect(mealy.filter(([, a]) => a.states.length >= 2).length).toBeGreaterThanOrEqual(2)
  })

  it('every action and every sensor occurs in a reference', () => {
    const actions = new Set(mealy.flatMap(([, a]) => a.transitions.flatMap((t) => t.actions)))
    const sensors = new Set(mealy.flatMap(([, a]) => a.states.flatMap((s) => s.selectedSensors)))
    expect([...actions].sort()).toEqual([...ACTIONS].sort())
    expect([...sensors].sort()).toEqual([...SENSORS].sort())
  })

  it('at least one reference run crosses a torus edge', () => {
    expect(mealy.some(([level, a]) => level.testCases.some((tc) => crossesEdge(a, tc)))).toBe(true)
  })
})

describe('start programs (PD-034, ADR-096, ADR-097)', () => {
  const withStart = buildLevels.filter((l) => l.start !== undefined)
  const fixOrComplete = withStart.filter((l) => l.start?.purpose !== 'continue')
  const continueLevels = withStart.filter((l) => l.start?.purpose === 'continue')

  it('there are fix, complete and continue levels', () => {
    const purposes = new Set(withStart.map((l) => l.start?.purpose))
    expect([...purposes].sort()).toEqual(['complete', 'continue', 'fix'])
  })

  it.each(cases(fixOrComplete))('%s: the start program does not already solve the level', (_id, level) => {
    const start = level.start?.automaton
    if (start === undefined) throw new Error('no start program')
    const result = checkLevel(level, start)
    if (!result.ok) throw new Error(`start program does not run: ${result.errors.map((e) => e.code).join()}`)
    expect(result.check.completed).toBe(false)
    const outcomes = result.check.results.filter((r) => r.required).map((r) => r.outcome)
    // A fix level's bug and a complete level's gap show in at least one required world.
    expect(outcomes.some((o) => o !== 'pass')).toBe(true)
  })

  it.each(cases(continueLevels))(
    '%s: the example program is the reference of the previous level',
    (_id, level) => {
      const start = level.start
      if (start?.fromLevel === undefined) throw new Error('no previous level')
      const previous = levelById(start.fromLevel)
      expect(levels.indexOf(previous)).toBeLessThan(levels.indexOf(level))
      expect(levelMode(previous)).toBe(levelMode(level))
      const semantic = (a: Automaton) => canonicalAutomaton(a, { semantic: true })
      expect(semantic(start.automaton)).toEqual(semantic(referenceFor(previous)))
      // So a learner who passed the previous level with this program gets it as the start (ADR-097).
      const result = checkLevel(previous, start.automaton)
      expect(result.ok && result.check.completed).toBe(true)
    },
  )

  it.each(cases(continueLevels))('%s: the example program alone does not solve the level', (_id, level) => {
    const start = level.start?.automaton
    if (start === undefined) throw new Error('no start program')
    const result = checkLevel(level, start)
    expect(result.ok && result.check.completed).toBe(false)
  })
})

describe('„Was passiert?“ levels (PD-034, ADR-098)', () => {
  it('there are predict levels about programs and about words', () => {
    expect(predictLevels.some((l) => levelMode(l) === 'program')).toBe(true)
    expect(predictLevels.some((l) => levelMode(l) === 'acceptor')).toBe(true)
  })

  it.each(cases(predictLevels))('%s: every question has a defined answer', (_id, level) => {
    expect(undefinedQuestions(level)).toEqual([])
  })

  it.each(cases(predictLevels))(
    '%s: question runs have at most 30 steps, except „Wie endet der Lauf?“',
    (_id, level) => {
      const task = level.task
      if (task?.type !== 'predict') throw new Error('not a predict level')
      const program = task.program
      // Acceptor questions are about visible words: one step per symbol.
      if (program === undefined || levelMode(level) === 'acceptor') return
      for (const q of task.questions.filter((x) => x.kind !== 'outcome')) {
        const worlds =
          q.kind === 'failingWorld' ? level.testCases : level.testCases.filter((tc) => tc.id === q.testCaseId)
        expect(worlds.length, q.id).toBeGreaterThan(0)
        for (const tc of worlds) {
          const run = runToCompletion(program, tc.world, tc.maxSteps)
          expect(run.steps, `${level.id}/${q.id} in ${tc.id}`).toBeLessThanOrEqual(30)
        }
      }
    },
  )

  it.each(cases(predictLevels))(
    '%s: „In welchen Testgärten scheitert das Programm?“ has a failing and a passing world',
    (_id, level) => {
      const task = level.task
      if (task?.type !== 'predict') throw new Error('not a predict level')
      const program = task.program
      for (const q of task.questions.filter((x) => x.kind === 'failingWorld')) {
        if (program === undefined) throw new Error(`${q.id} needs a program`)
        const outcomes = level.testCases.map((tc) => checkTestCase(program, tc).outcome)
        expect(outcomes.filter((o) => o === 'pass').length, q.id).toBeGreaterThan(0)
        expect(outcomes.filter((o) => o !== 'pass').length, q.id).toBeGreaterThan(0)
        expect(expectedAnswer(level, q).ok).toBe(true)
      }
    },
  )

  it.each(cases(predictLevels))(
    '%s: the given program uses only sensors and actions the path has introduced',
    (_id, level) => {
      const task = level.task
      if (task?.type !== 'predict') throw new Error('not a predict level')
      if (task.program === undefined) return
      const offered = actionsAvailableAt(level.id)
      for (const action of task.program.transitions.flatMap((t) => t.actions))
        expect(offered, action).toContain(action)
      if (levelMode(level) === 'acceptor') return
      const sensors = sensorsAvailableAt(level.id) ?? []
      for (const sensor of task.program.states.flatMap((s) => s.selectedSensors))
        expect(sensors, sensor).toContain(sensor)
    },
  )
})

describe('„Gleich oder verschieden?“ levels (PD-034, ADR-099)', () => {
  it('there are distinguish levels', () => {
    expect(distinguishLevels.length).toBeGreaterThan(0)
  })

  it.each(cases(distinguishLevels))('%s: the stored answer is the computed one', (_id, level) => {
    const stored = answers.find((a) => a.levelId === level.id && a.revision === level.revision)
    if (stored === undefined) throw new Error(`no stored answer for ${level.id} r${level.revision}`)
    expect(stored.answer).toEqual(distinguishSolution(level))
    expect(checkDistinguish(level, stored.answer)).toEqual({ correct: true })
    // The opposite claim is wrong.
    const claim = stored.answer.kind === 'word' ? ({ kind: 'same' } as const) : undefined
    if (claim !== undefined) expect(checkDistinguish(level, claim).correct).toBe(false)
  })

  it.each(cases(distinguishLevels))(
    '%s: both acceptors are complete where the level rule asks for it',
    (_id, level) => {
      const context = acceptorContextOf(level)
      if (context === undefined || level.task?.type !== 'distinguish')
        throw new Error('not a distinguish level')
      // openCasesOf is empty by definition „Ohne Falle“ (a gap says „Nein“); „Mit Falle“ a gap would end a run
      // without a verdict.
      for (const program of level.task.programs) expect(openCasesOf(program, context)).toEqual([])
    },
  )
})

describe('„Mitlaufen“ levels (PD-085)', () => {
  /** The answers of a learner who follows every word without a mistake. */
  function rightAnswers(level: Level): Record<string, string> {
    const answers: Record<string, string> = {}
    for (const word of level.acceptor?.words ?? []) {
      const columns = followColumnsOf(level, word.id)
      if (columns === undefined) throw new Error(`${level.id}: no columns for ${word.id}`)
      columns.sets.forEach((set, i) => {
        if (i > 0) answers[followCellId(word.id, i)] = setAnswer(set)
      })
      answers[followEndId(word.id)] = columns.verdict
    }
    return answers
  }

  it('there are follow-along levels, some showing the runs to merge', () => {
    expect(followLevels.length).toBeGreaterThan(0)
    expect(followLevels.some((l) => l.task?.type === 'followRun' && l.task.showRuns === true)).toBe(true)
  })

  it.each(cases(followLevels))('%s: following every word without a mistake completes it', (_id, level) => {
    const answers = rightAnswers(level)
    expect(followDone(level, answers)).toBe(true)
    // One wrong verdict at the end of a word is not done.
    const [endId, verdict] = Object.entries(answers).find(([id]) => id.endsWith('-end')) ?? []
    if (endId === undefined) throw new Error('no word')
    expect(followDone(level, { ...answers, [endId]: verdict === 'accept' ? 'reject' : 'accept' })).toBe(false)
  })

  it.each(cases(followLevels))('%s: every word is short enough to follow on a phone', (_id, level) => {
    for (const w of level.acceptor?.words ?? [])
      expect(w.word.length, w.id).toBeLessThanOrEqual(FOLLOW_WORD_MAX)
  })
})

describe('a conversion checks every word, not only the listed ones (PD-084)', () => {
  const passesWords = (level: Level, automaton: Automaton) => {
    const result = checkLevel(level, automaton)
    if (!result.ok) throw new Error(`${level.id}: unexpected validation failure`)
    expect(result.check.results.every((r) => r.outcome === 'pass')).toBe(true)
    return result.check
  }

  it('a wrong rule that no listed word reads fails beside the given automaton', () => {
    const level = levelById('L74-aus-mengen-werden-zustaende')
    const reference = referenceFor(level)
    const id = (name: string) => reference.states.find((st) => st.name === name)?.id
    // From A, „Lücke“ now leads to „A+C“: Ja to „Lücke“, which no listed word tries.
    const wrong: Automaton = {
      ...reference,
      transitions: reference.transitions.map((t) =>
        t.from === id('A') && t.conditions.blossomKind === 'none' ? { ...t, to: id('A+C') ?? t.to } : t,
      ),
    }
    const check = passesWords(level, wrong)
    expect(check.completed).toBe(false)
    expect(check.openItems?.map((d) => [d.code, d.params.word, d.params.fits, d.params.pattern])).toEqual([
      ['GIVEN_LANGUAGE_DIFFERS', 'L', true, false],
    ])
  })

  it('a jump back too many fails beside the given pattern', () => {
    const level = levelById('L97-ein-baustein-pro-zeichen')
    const reference = referenceFor(level)
    const last = reference.states.find((st) => st.accepting === true)?.id ?? ''
    // A jump from the end back to the start: „Bambus, Lücke“ any number of times.
    const wrong: Automaton = {
      ...reference,
      transitions: [
        ...reference.transitions,
        {
          id: 'back',
          from: last,
          to: reference.startStateId,
          conditions: { blossomKind: 'any' },
          actions: [],
        },
      ],
    }
    const check = passesWords(level, wrong)
    expect(check.completed).toBe(false)
    expect(check.openItems?.map((d) => [d.code, d.params.word, d.params.fits, d.params.pattern])).toEqual([
      ['GIVEN_LANGUAGE_DIFFERS', 'BLBL', true, true],
    ])
  })

  it('a build level without anything to convert does not compare', () => {
    const level = levelById('L69-das-vorletzte-zeichen')
    expect(levelRequirements(level, referenceFor(level))).toEqual([])
  })
})

describe('REF-02/REF-04 broken solutions fail and name level and test world', () => {
  it('a reference with removed transitions fails with a runtime error in a named world', () => {
    const level = levels[0]
    if (level === undefined) throw new Error('no seed levels')
    const broken: Automaton = {
      ...referenceFor(level),
      transitions: referenceFor(level).transitions.slice(1),
    }
    const messages = failures(level, broken)
    expect(messages.length).toBeGreaterThan(0)
    expect(messages.every((m) => m.startsWith(`${level.id}/`))).toBe(true)
    const result = checkLevel(level, broken)
    expect(result.ok && result.check.completed).toBe(false)
  })

  it('a solution that never stops ends at the step limit without success (REF-03)', () => {
    const level = levels[0]
    if (level === undefined) throw new Error('no seed levels')
    const spinning: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'Drehen', selectedSensors: [] }],
      transitions: [{ id: 't1', from: 'S0', to: 'S0', conditions: {}, actions: ['turnLeft'] }],
    }
    const result = checkLevel(level, spinning)
    if (!result.ok) throw new Error('unexpected validation failure')
    expect(result.check.results.map((r) => r.outcome)).toEqual(level.testCases.map(() => 'stepLimitExceeded'))
    expect(result.check.completed).toBe(false)
  })

  it('a solution that passes every world but breaks a locked state is not completed', () => {
    const level = buildLevels.find((l) => (l.locks?.lockedStates?.length ?? 0) > 0)
    if (level === undefined) throw new Error('no level with a locked state')
    const reference = referenceFor(level)
    const locked = level.locks?.lockedStates?.[0]
    // Same behavior, but the locked state's rules are replaced by copies with new ids.
    const replaced: Automaton = {
      ...reference,
      transitions: reference.transitions.map((t) => (t.from === locked ? { ...t, id: `${t.id}-neu` } : t)),
    }
    const result = checkLevel(level, replaced)
    if (!result.ok) throw new Error('unexpected validation failure')
    expect(result.check.results.every((r) => r.outcome === 'pass')).toBe(true)
    expect(result.check.completed).toBe(false)
    expect(result.check.openItems?.map((d) => d.code)).toContain('LOCKED_PART_CHANGED')
  })
})
