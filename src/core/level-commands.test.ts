import { describe, expect, it } from 'vitest'
import { codesOf } from './diagnostics'
import { QUESTIONS_MAX, validateLevel } from './level'
import { LIMITS } from './limits'
import { nfaVerdict } from './nfa'
import {
  addCriterion,
  addQuestion,
  addTestCase,
  addWord,
  addWordsUpTo,
  copyLevel,
  createLevel,
  duplicateTestCase,
  levelSemantics,
  removeCriterion,
  removeQuestion,
  removeTestCase,
  removeWord,
  renameTestCase,
  setAlphabet,
  setBuildPattern,
  setDistinguishName,
  setFromLevel,
  setGiven,
  setGivenTable,
  setHints,
  setLanguageNotation,
  setLevelKind,
  setLocks,
  setMainTestCase,
  setMainWord,
  setMaxActionsPerRule,
  setMaxStates,
  setMaxSteps,
  setMetadata,
  setMode,
  setNondeterminism,
  setOfferSplit,
  setRequired,
  setRunView,
  setFindAll,
  setJumpTable,
  setShowRuns,
  setTrap,
  setTryRuns,
  setStartProgram,
  setTaskChoice,
  setTaskPatterns,
  setTaskProgram,
  setTestCaseWorld,
  setWordExpected,
  type LevelEdit,
  updateCriterion,
  updateQuestion,
} from './level-commands'
import { isPositionAutomatonOf } from './pattern'
import type { Automaton, Level } from './types'
import { createWorld } from './world-commands'

const take = (r: LevelEdit): Level => {
  if (!r.ok) throw new Error(r.diagnostic.code)
  return r.level
}
const code = (r: LevelEdit) => (r.ok ? 'ok' : r.diagnostic.code)

const base = createLevel('custom-1', 'Mein Level', 'Hauptgarten', createWorld(5, 5))

describe('level commands', () => {
  it('creates a valid level with one required main world and haltedNormally', () => {
    expect(validateLevel(base)).toEqual({ errors: [], warnings: [] })
    expect(base.testCases[0]).toMatchObject({ role: 'main', required: true, maxSteps: 500 })
  })

  it('copies with a new id, revision 1 and the source noted (PD-002)', () => {
    const builtIn = { ...base, id: 'L01', revision: 3 }
    expect(copyLevel(builtIn, 'custom-2')).toMatchObject({
      id: 'custom-2',
      revision: 1,
      sourceLevel: { id: 'L01', revision: 3 },
    })
  })

  it('edits metadata and hints within PD-007 limits', () => {
    const edited = take(setMetadata(base, { title: '  Neuer Titel ', description: 'Text', difficulty: 3 }))
    expect(edited.metadata).toMatchObject({ title: 'Neuer Titel', difficulty: 3 })
    expect(code(setMetadata(base, { title: ' ' }))).toBe('LIMIT_EXCEEDED')
    expect(code(setMetadata(base, { description: 'x'.repeat(2001) }))).toBe('LIMIT_EXCEEDED')
    expect(code(setMetadata(base, { difficulty: 6 }))).toBe('LIMIT_EXCEEDED')
    expect(code(setMetadata(base, { difficulty: -1 }))).toBe('LIMIT_EXCEEDED')
    // ADR-035: difficulty 0 (direct control) and a story line; an empty story is stored as absent.
    const story = take(setMetadata(base, { difficulty: 0, story: '  Hallo!  ' }))
    expect(story.metadata).toMatchObject({ difficulty: 0, story: 'Hallo!' })
    expect('story' in take(setMetadata(story, { story: '  ' })).metadata).toBe(false)
    expect(code(setMetadata(base, { story: 'x'.repeat(301) }))).toBe('LIMIT_EXCEEDED')
    expect(take(setHints(base, [' Tipp 1 ', '', 'Tipp 2'])).hints).toEqual(['Tipp 1', 'Tipp 2'])
    expect(
      code(
        setHints(
          base,
          Array.from({ length: 11 }, () => 'x'),
        ),
      ),
    ).toBe('LIMIT_EXCEEDED')
    expect(code(setHints(base, ['x'.repeat(501)]))).toBe('LIMIT_EXCEEDED')
  })

  it('adds, duplicates, renames and removes test worlds; the main world stays', () => {
    let level = take(setMaxSteps(base, 'main', 80))
    level = take(addCriterion(level, 'main', { type: 'pandaAt', x: 1, y: 1 }))
    level = take(addTestCase(level, 'w2', 'Testgarten 2', createWorld(4, 4)))
    expect(level.testCases[1]).toMatchObject({ role: 'additional', required: true, maxSteps: 80 })
    level = take(duplicateTestCase(level, 'main', 'w3', 'Kopie'))
    expect(level.testCases[2]).toMatchObject({
      maxSteps: 80,
      successCriteria: level.testCases[0]?.successCriteria,
    })
    level = take(renameTestCase(level, 'w3', 'Variante'))
    expect(level.testCases[2]?.name).toBe('Variante')
    expect(code(renameTestCase(level, 'w3', ''))).toBe('LIMIT_EXCEEDED')
    expect(code(removeTestCase(level, 'main'))).toBe('NO_MAIN_TEST_CASE')
    level = take(removeTestCase(level, 'w3'))
    expect(level.testCases.map((tc) => tc.id)).toEqual(['main', 'w2'])
    expect(() => addTestCase(level, 'w2', 'x', createWorld(3, 3))).toThrow('taken')
    expect(() => renameTestCase(level, 'nope', 'x')).toThrow('unknown test case')
    let full = base
    for (let i = 2; i <= 10; i++) full = take(addTestCase(full, `w${String(i)}`, 'W', createWorld(3, 3)))
    expect(code(addTestCase(full, 'w11', 'W', createWorld(3, 3)))).toBe('LIMIT_EXCEEDED')
    expect(code(duplicateTestCase(full, 'main', 'w11', 'W'))).toBe('LIMIT_EXCEEDED')
  })

  it('moves the main role; the main world is always required (PD-005)', () => {
    let level = take(addTestCase(base, 'w2', 'Testgarten 2', createWorld(4, 4)))
    level = take(setRequired(level, 'w2', false))
    expect(code(setRequired(level, 'main', false))).toBe('MAIN_TEST_CASE_NOT_REQUIRED')
    level = take(setMainTestCase(level, 'w2'))
    expect(level.testCases.map((tc) => [tc.role, tc.required])).toEqual([
      ['additional', true],
      ['main', true],
    ])
    expect(validateLevel(level).errors).toEqual([])
  })

  it('keeps haltedNormally and edits further criteria', () => {
    let level = take(addCriterion(base, 'main', { type: 'noBlossomsRemaining' }))
    expect(take(addCriterion(level, 'main', { type: 'haltedNormally' }))).toBe(level)
    level = take(updateCriterion(level, 'main', 1, { type: 'pandaFacing', direction: 'west' }))
    expect(level.testCases[0]?.successCriteria.all).toEqual([
      { type: 'haltedNormally' },
      { type: 'pandaFacing', direction: 'west' },
    ])
    expect(code(updateCriterion(level, 'main', 0, { type: 'noBlossomsRemaining' }))).toBe(
      'MISSING_HALTED_NORMALLY',
    )
    expect(code(updateCriterion(level, 'main', 1, { type: 'haltedNormally' }))).toBe(
      'MISSING_HALTED_NORMALLY',
    )
    expect(code(removeCriterion(level, 'main', 0))).toBe('MISSING_HALTED_NORMALLY')
    level = take(removeCriterion(level, 'main', 1))
    expect(level.testCases[0]?.successCriteria.all).toEqual([{ type: 'haltedNormally' }])
    expect(() => removeCriterion(level, 'main', 5)).toThrow()
    expect(() => updateCriterion(level, 'main', 5, { type: 'noBlossomsRemaining' })).toThrow()
    let many = base
    for (let i = 1; i < 20; i++) many = take(addCriterion(many, 'main', { type: 'noBlossomsRemaining' }))
    expect(code(addCriterion(many, 'main', { type: 'noBlossomsRemaining' }))).toBe('LIMIT_EXCEEDED')
  })

  it('rejects step limits outside 1..100000 and replaces worlds', () => {
    expect(code(setMaxSteps(base, 'main', 0))).toBe('LIMIT_EXCEEDED')
    expect(code(setMaxSteps(base, 'main', 100001))).toBe('LIMIT_EXCEEDED')
    const world = createWorld(7, 3)
    expect(take(setTestCaseWorld(base, 'main', world)).testCases[0]?.world).toBe(world)
  })

  it('semantics change with worlds and criteria, not with texts', () => {
    const before = levelSemantics(base)
    expect(levelSemantics(take(setMetadata(base, { title: 'Anders', description: 'x' })))).toBe(before)
    expect(levelSemantics(take(setHints(base, ['Tipp'])))).toBe(before)
    expect(levelSemantics(take(setMaxSteps(base, 'main', 81)))).not.toBe(before)
    expect(levelSemantics(take(setTestCaseWorld(base, 'main', createWorld(6, 5))))).not.toBe(before)
    expect(levelSemantics(take(setMetadata(base, { title: 'x', story: 'Neu' })))).toBe(before)
    // A test world's name is display text, so renaming it needs no new revision (ADR-106).
    expect(levelSemantics(take(renameTestCase(base, 'main', 'Anderer Garten')))).toBe(before)
    const two = take(addTestCase(base, 'w2', 'Testgarten 2', createWorld(4, 4)))
    expect(levelSemantics(take(renameTestCase(two, 'w2', 'Am Felsen')))).toBe(levelSemantics(two))
    expect(levelSemantics(two)).not.toBe(before)
    // How the level is solved decides success, so the mode is part of the semantics (ADR-035).
    expect(levelSemantics(setMode(base, 'direct'))).not.toBe(before)
    expect(setMode(setMode(base, 'direct'), 'program')).toEqual(base)
    expect(setMode(base, 'direct').mode).toBe('direct')
  })
})

describe('acceptor levels (PD-012)', () => {
  const base = createLevel('own', 'Eigenes', 'Hauptgarten', createWorld(5, 5))
  const acceptor = setLevelKind(base, 'acceptor', 'Hauptgarten', createWorld(5, 5))

  it('switches between test worlds and example words', () => {
    expect(acceptor.testCases).toEqual([])
    expect(acceptor.acceptor?.words.map((w) => w.expected)).toEqual(['accept', 'reject'])
    expect(validateLevel(acceptor).errors).toEqual([])
    const back = setLevelKind(acceptor, 'program', 'Hauptgarten', createWorld(5, 5))
    expect(back.acceptor).toBeUndefined()
    expect(back.testCases).toHaveLength(1)
    expect(levelSemantics(back)).not.toBe(levelSemantics(acceptor))
  })

  it('adds, judges and orders words; rejects duplicates and long words', () => {
    const added = addWord(acceptor, 'w3', ['pink', 'none'], 'accept')
    if (!added.ok) throw new Error('add failed')
    expect(addWord(added.level, 'w4', ['pink', 'none'], 'reject').ok).toBe(false)
    expect(
      addWord(added.level, 'w4', Array<'none'>(LIMITS.wordLengthMax + 1).fill('none'), 'reject').ok,
    ).toBe(false)
    const main = setMainWord(setWordExpected(added.level, 'w3', 'reject'), 'w3')
    expect(main.acceptor?.words[0]).toEqual({ id: 'w3', word: ['pink', 'none'], expected: 'reject' })
    expect(removeWord(main, 'w3').acceptor?.words).toHaveLength(2)
    expect(levelSemantics(setTrap(main, 'optional'))).not.toBe(levelSemantics(main))
    expect(setTrap(main, 'optional').acceptor?.stage).toBe('classic')
    expect(setTrap(main, 'required').acceptor?.stage).toBe('explicit')
  })

  it('completes all words up to a length without duplicates', () => {
    let n = 10
    const filled = addWordsUpTo(setAlphabet(acceptor, ['pink', 'white']), 2, () => `g${String(n++)}`)
    expect(filled.acceptor?.alphabet).toEqual(['none', 'pink', 'white'])
    expect(filled.acceptor?.words).toHaveLength(13)
    expect(validateLevel(filled).errors).toEqual([])
  })
})

describe('one action per rule as a level rule (PD-011)', () => {
  it('is set and cleared in the level, belongs to its semantics and leaves with another mode', async () => {
    const { setMaxActionsPerRule, levelSemantics, setMode } = await import('./level-commands')
    const { BUILTIN_LEVELS } = await import('../content/levels')
    const level = BUILTIN_LEVELS.find((l) => l.id === 'L16-kehrtwende')
    if (level === undefined) throw new Error('missing level')
    const one = setMaxActionsPerRule(level, 1)
    if (!one.ok) throw new Error('refused')
    expect(one.level.maxActionsPerRule).toBe(1)
    expect(levelSemantics(one.level)).not.toBe(levelSemantics(level))
    expect(setMode(one.level, 'direct').maxActionsPerRule).toBeUndefined()
    const cleared = setMaxActionsPerRule(one.level, undefined)
    expect(cleared.ok && cleared.level.maxActionsPerRule).toBeUndefined()
    expect(setMaxActionsPerRule(level, 0).ok).toBe(false)
  })
})

describe('limits and refusals report the limit by name (PD-007)', () => {
  const levelTarget = { kind: 'level', id: 'custom-1' }
  const refusal = (r: LevelEdit) => (r.ok ? undefined : r.diagnostic)

  it('names the exceeded metadata limit and its maximum', () => {
    expect(refusal(setMetadata(base, { title: 'x'.repeat(81) }))).toEqual({
      code: 'LIMIT_EXCEEDED',
      severity: 'error',
      target: levelTarget,
      params: { limit: 'titleMaxLength', actual: 81, max: 80 },
    })
    expect(refusal(setMetadata(base, { description: 'x'.repeat(2001) }))?.params).toEqual({
      limit: 'descriptionMaxLength',
      actual: 2001,
      max: 2000,
    })
    expect(refusal(setMetadata(base, { difficulty: 2.5 }))?.params.limit).toBe('difficulty')
    expect(refusal(setMetadata(base, { story: 'x'.repeat(301) }))?.params.limit).toBe('storyMaxLength')
    // A title of exactly the maximum length is accepted.
    expect(take(setMetadata(base, { title: 'x'.repeat(80) })).metadata.title).toHaveLength(80)
  })

  it('accepts a state limit of 1 to 50 and removes it with undefined (ADR-101)', () => {
    const fifty = take(setMaxStates(base, LIMITS.statesMax))
    expect(fifty.maxStates).toBe(50)
    expect(refusal(setMaxStates(base, 51))).toMatchObject({
      code: 'LIMIT_EXCEEDED',
      target: levelTarget,
      params: { limit: 'statesMax', max: 50 },
    })
    expect(code(setMaxStates(base, 2.5))).toBe('LIMIT_EXCEEDED')
    expect('maxStates' in take(setMaxStates(fifty, undefined))).toBe(false)
  })

  it('accepts 1 to 20 actions per rule as a level rule (PD-011)', () => {
    expect(take(setMaxActionsPerRule(base, 20)).maxActionsPerRule).toBe(20)
    expect(refusal(setMaxActionsPerRule(base, 21))?.params).toEqual({
      limit: 'actionsPerTransitionMax',
      actual: 21,
      max: 20,
    })
    expect(code(setMaxActionsPerRule(base, 1.5))).toBe('LIMIT_EXCEEDED')
  })

  it('targets the test world when its name or step limit is refused', () => {
    expect(refusal(renameTestCase(base, 'main', 'x'.repeat(81)))).toMatchObject({
      target: { kind: 'testCase', id: 'main' },
      params: { limit: 'titleMaxLength' },
    })
    expect(refusal(setMaxSteps(base, 'main', 2.5))).toMatchObject({
      code: 'LIMIT_EXCEEDED',
      target: { kind: 'testCase', id: 'main' },
      params: { limit: 'maxSteps', actual: 2.5, max: 100_000 },
    })
    expect(take(setMaxSteps(base, 'main', 100_000)).testCases[0]?.maxSteps).toBe(100_000)
    expect(refusal(removeTestCase(base, 'main'))?.target).toEqual({ kind: 'testCase', id: 'main' })
  })

  it('refuses a 21st criterion but always accepts haltedNormally unchanged', () => {
    let level = base
    for (let i = 1; i < 20; i++)
      level = take(addCriterion(level, 'main', { type: 'pandaFacing', direction: 'north' }))
    expect(refusal(addCriterion(level, 'main', { type: 'noBlossomsRemaining' }))?.params).toEqual({
      limit: 'criteria',
      actual: 21,
      max: 20,
    })
    expect(take(addCriterion(level, 'main', { type: 'haltedNormally' }))).toBe(level)
  })
})

describe('test worlds keep exactly one required main world (PD-005)', () => {
  it('moves the main role without touching the other additional worlds', () => {
    let level = take(addTestCase(base, 'w2', 'Zwei', createWorld(4, 4)))
    level = take(addTestCase(level, 'w3', 'Drei', createWorld(4, 4)))
    level = take(setRequired(level, 'w3', false))
    const moved = take(setMainTestCase(level, 'w2'))
    expect(moved.testCases.map((tc) => [tc.id, tc.role, tc.required])).toEqual([
      ['main', 'additional', true],
      ['w2', 'main', true],
      ['w3', 'additional', false],
    ])
    expect(moved.testCases[2]).toBe(level.testCases[2])
    expect(() => setMainTestCase(level, 'nope')).toThrow('unknown test case')
  })

  it('makes an optional world required when it becomes the main world', () => {
    let level = take(addTestCase(base, 'w2', 'Zwei', createWorld(4, 4)))
    level = take(setRequired(level, 'w2', false))
    level = take(setMainTestCase(level, 'w2'))
    expect(level.testCases[1]).toMatchObject({ role: 'main', required: true })
    expect(take(setRequired(level, 'w2', true)).testCases[1]?.required).toBe(true)
  })

  it('gives a world added to a level without a main world the default step limit', () => {
    const imported: Level = { ...base, testCases: [] }
    const added = take(addTestCase(imported, 'w1', 'Neu', createWorld(3, 3)))
    expect(added.testCases[0]).toMatchObject({
      role: 'additional',
      maxSteps: LIMITS.defaultTestCaseMaxSteps,
    })
  })
})

describe('task fields of a level (PD-034, ADR-096 to ADR-101)', () => {
  const program: Automaton = {
    startStateId: 'S0',
    states: [
      { id: 'S0', name: 'A', selectedSensors: [] },
      { id: 'S1', name: 'B', selectedSensors: [] },
    ],
    transitions: [
      { id: 't1', from: 'S0', to: 'S1', conditions: {}, actions: ['move'] },
      { id: 't2', from: 'S1', to: 'STOP', conditions: {}, actions: [] },
    ],
  }
  const other: Automaton = { ...program, transitions: [] }
  const acceptorProgram: Automaton = {
    kind: 'acceptor',
    startStateId: 's',
    states: [{ id: 's', name: 's', selectedSensors: ['blossomKind'], accepting: true }],
    transitions: [{ id: 't', from: 's', to: 's', conditions: { blossomKind: 'any' }, actions: ['move'] }],
  }
  const acceptorLevel = setLevelKind(base, 'acceptor', 'Hauptgarten', createWorld(5, 5))

  it('keeps the one-action rule of the level whichever task is chosen', () => {
    const one = take(setMaxActionsPerRule(base, 1))
    for (const choice of ['build', 'fix', 'predict'] as const)
      expect(setTaskChoice(one, choice, program).maxActionsPerRule).toBe(1)
  })

  it('keeps start program, locks, state limit and split choice between fix, complete and continue', () => {
    let fix = setTaskChoice(base, 'fix', program)
    fix = setLocks(fix, { editable: ['actions'], lockedStates: ['S0'], lockedRules: ['t1'] })
    fix = setOfferSplit(take(setMaxStates(fix, 3)), false)
    const complete = setTaskChoice(fix, 'complete', other)
    expect(complete).toMatchObject({
      start: { purpose: 'complete', automaton: program },
      locks: { editable: ['actions'], lockedStates: ['S0'], lockedRules: ['t1'] },
      maxStates: 3,
      offerSplit: false,
    })
    expect(validateLevel(complete).errors).toEqual([])
    const cont = setFromLevel(setTaskChoice(complete, 'continue', other), 'L01')
    expect(setTaskChoice(cont, 'continue', other).start).toEqual({
      purpose: 'continue',
      automaton: program,
      fromLevel: 'L01',
    })
    expect(setTaskChoice(cont, 'fix', other).start).toEqual({ purpose: 'fix', automaton: program })
  })

  it('keeps the questions and program of a predict level when predict is chosen again', () => {
    const predict = take(
      addQuestion(setTaskChoice(base, 'predict', program), { id: 'q2', kind: 'steps', testCaseId: 'main' }),
    )
    expect(setTaskChoice(predict, 'predict', other).task).toEqual(predict.task)
  })

  it('asks a verdict question about the main word in an acceptor level', () => {
    const predict = setTaskChoice(acceptorLevel, 'predict', acceptorProgram)
    expect(predict.task).toEqual({
      type: 'predict',
      program: acceptorProgram,
      questions: [{ id: 'q1', kind: 'verdict', testCaseId: 'w1' }],
    })
    expect(validateLevel(predict).errors).toEqual([])
  })

  it('asks its first question about no word while the acceptor level has no words', () => {
    const distinguish = setTaskChoice(acceptorLevel, 'distinguish', acceptorProgram)
    const predict = setTaskChoice(distinguish, 'predict', acceptorProgram)
    expect(predict.task?.type === 'predict' && predict.task.questions).toEqual([
      { id: 'q1', kind: 'verdict' },
    ])
    expect(codesOf(validateLevel(predict).errors)).toContain('QUESTION_TARGET_MISSING')
  })

  it('keeps both acceptors and their names when distinguish is chosen again', () => {
    const named = setDistinguishName(setTaskChoice(acceptorLevel, 'distinguish', acceptorProgram), 1, 'Ben')
    expect(setTaskChoice(named, 'distinguish', other).task).toEqual(named.task)
  })

  it('leaves a distinguish task on a program level to validation, which reports the mode', () => {
    const level = setTaskChoice(base, 'distinguish', program)
    expect(level.acceptor).toBeUndefined()
    expect(level.task).toEqual({ type: 'distinguish', programs: [program, program], names: ['A', 'B'] })
    expect(validateLevel(level).errors.map((d) => [d.code, d.params])).toContainEqual([
      'TASK_SPEC_MISMATCH',
      { part: 'mode' },
    ])
  })

  it('a new start program keeps the edit kinds and drops locks on removed rules', () => {
    const fix = setLocks(setTaskChoice(base, 'fix', program), {
      editable: ['targets'],
      lockedRules: ['t1', 't2'],
    })
    const smaller: Automaton = { ...program, transitions: program.transitions.slice(1) }
    expect(setStartProgram(fix, smaller).locks).toEqual({ editable: ['targets'], lockedRules: ['t2'] })
    const onlyState = setLocks(fix, { lockedStates: ['S1'] })
    const withoutS1: Automaton = { ...program, states: program.states.slice(0, 1) }
    expect('locks' in setStartProgram(onlyState, withoutS1)).toBe(false)
    const unlocked = setTaskChoice(base, 'complete', program)
    expect(setStartProgram(unlocked, other)).toEqual({
      ...unlocked,
      start: { purpose: 'complete', automaton: other },
    })
  })

  it('treats start, task and question commands on the wrong kind of level as programming errors', () => {
    expect(() => setStartProgram(base, program)).toThrow('has no start program')
    expect(() => setFromLevel(setTaskChoice(base, 'fix', program), 'L01')).toThrow('not a continue level')
    expect(() => setTaskProgram(base, program)).toThrow('has no given program')
    expect(() => setDistinguishName(base, 0, 'Mia')).toThrow('not a distinguish level')
    expect(() => updateQuestion(base, { id: 'q1', kind: 'steps' })).toThrow('not a predict level')
    expect(() => removeQuestion(base, 'q1')).toThrow('not a predict level')
    expect(() => addQuestion(base, { id: 'q1', kind: 'steps', testCaseId: 'main' })).toThrow(
      'not a predict level',
    )
  })

  it('replaces the given program of a predict level and either acceptor of a distinguish level', () => {
    const predict = setTaskProgram(setTaskChoice(base, 'predict', program), other)
    expect(predict.task?.type === 'predict' && predict.task.program).toBe(other)
    const rejecting: Automaton = {
      ...acceptorProgram,
      states: [{ id: 's', name: 's', selectedSensors: ['blossomKind'], accepting: false }],
    }
    const distinguish = setTaskChoice(acceptorLevel, 'distinguish', acceptorProgram)
    const first = setTaskProgram(distinguish, rejecting, 0)
    expect(first.task?.type === 'distinguish' && first.task.programs).toEqual([rejecting, acceptorProgram])
  })

  it('trims and shortens the names of the two acceptors; a blank name changes nothing', () => {
    const distinguish = setTaskChoice(acceptorLevel, 'distinguish', acceptorProgram)
    expect(setDistinguishName(distinguish, 0, '   ')).toBe(distinguish)
    const long = setDistinguishName(distinguish, 1, `  ${'n'.repeat(45)}  `)
    expect(long.task?.type === 'distinguish' && long.task.names).toEqual(['A', 'n'.repeat(40)])
    expect(validateLevel(long).errors).toEqual([])
  })

  it('refuses an 11th question (ADR-098)', () => {
    let predict = setTaskChoice(base, 'predict', program)
    for (let i = 2; i <= QUESTIONS_MAX; i++)
      predict = take(addQuestion(predict, { id: `q${String(i)}`, kind: 'steps', testCaseId: 'main' }))
    expect(predict.task?.type === 'predict' && predict.task.questions).toHaveLength(10)
    expect(addQuestion(predict, { id: 'q11', kind: 'steps', testCaseId: 'main' })).toMatchObject({
      ok: false,
      diagnostic: { code: 'LIMIT_EXCEEDED', params: { limit: 'questionsMax', actual: 11, max: 10 } },
    })
  })

  it('counts task, locks and the split choice to the semantics (PD-004)', () => {
    const fix = setTaskChoice(base, 'fix', program)
    const before = levelSemantics(fix)
    expect(levelSemantics(setLocks(fix, { lockedStates: ['S0'] }))).not.toBe(before)
    expect(levelSemantics(setOfferSplit(fix, false))).not.toBe(before)
    const predict = setTaskChoice(base, 'predict', program)
    expect(levelSemantics(predict)).not.toBe(levelSemantics(base))
    expect(levelSemantics(setTaskProgram(predict, other))).not.toBe(levelSemantics(predict))
  })
})

describe('acceptor level words and kind (PD-012)', () => {
  const acceptor = setLevelKind(base, 'acceptor', 'Hauptgarten', createWorld(5, 5))
  const levelTarget = { kind: 'level', id: 'custom-1' }

  it('keeps an acceptor level unchanged when acceptor is chosen again', () => {
    const edited = take(addWord(acceptor, 'w3', ['pink', 'pink'], 'accept'))
    expect(setLevelKind(edited, 'acceptor', 'Hauptgarten', createWorld(5, 5))).toBe(edited)
  })

  it('starts with one empty main world when an acceptor level becomes a direct-control level', () => {
    const world = createWorld(6, 4)
    const direct = setLevelKind(acceptor, 'direct', 'Garten', world)
    expect(direct.acceptor).toBeUndefined()
    expect(direct.mode).toBe('direct')
    expect(direct.testCases).toEqual([expect.objectContaining({ id: 'main', name: 'Garten', world })])
    expect(validateLevel(direct).errors).toEqual([])
  })

  it('keeps the test worlds when a program level becomes a direct-control level', () => {
    const two = take(addTestCase(base, 'w2', 'Zwei', createWorld(4, 4)))
    const direct = setLevelKind(two, 'direct', 'Garten', createWorld(3, 3))
    expect(direct.testCases).toBe(two.testCases)
    expect(direct.mode).toBe('direct')
  })

  it('refuses a duplicate or too long word with the word as target', () => {
    expect(addWord(acceptor, 'w3', ['pink'], 'accept')).toEqual({
      ok: false,
      diagnostic: {
        code: 'DUPLICATE_WORD',
        severity: 'error',
        target: { kind: 'word', id: 'w3' },
        params: {},
      },
    })
    const tooLong = Array<'pink'>(LIMITS.wordLengthMax + 1).fill('pink')
    expect(addWord(acceptor, 'w3', tooLong, 'accept')).toMatchObject({
      ok: false,
      diagnostic: { target: { kind: 'word', id: 'w3' }, params: { limit: 'wordLengthMax', max: 40 } },
    })
    const longest = take(addWord(acceptor, 'w3', tooLong.slice(1), 'accept'))
    expect(longest.acceptor?.words).toHaveLength(3)
  })

  it('stops filling at 63 words and then refuses a further word with the level as target', () => {
    let n = 0
    const full = addWordsUpTo(setAlphabet(acceptor, ['pink', 'white']), 4, () => `g${String(n++)}`)
    const keys = full.acceptor?.words.map((w) => w.word.join(','))
    expect(keys).toHaveLength(LIMITS.wordsMax)
    expect(new Set(keys).size).toBe(LIMITS.wordsMax)
    // 1 + 3 + 9 + 27 = 40 words up to length 3; the rest are words of length 4.
    expect(keys?.slice(40).every((k) => k.split(',').length === 4)).toBe(true)
    expect(addWord(full, 'x', ['white', 'white', 'white', 'white', 'white'], 'accept')).toMatchObject({
      ok: false,
      diagnostic: { target: levelTarget, params: { limit: 'wordsMax', max: 63 } },
    })
    expect(validateLevel(full).errors).toEqual([])
  })

  it('fills words shortest first and keeps the existing words and verdicts in front', () => {
    let n = 0
    const filled = addWordsUpTo(acceptor, 2, () => `g${String(n++)}`)
    expect(filled.acceptor?.words.map((w) => [w.word.join(','), w.expected])).toEqual([
      ['', 'accept'],
      ['pink', 'reject'],
      ['none', 'reject'],
      ['none,none', 'reject'],
      ['none,pink', 'reject'],
      ['pink,none', 'reject'],
      ['pink,pink', 'reject'],
    ])
    expect(addWordsUpTo(filled, 2, () => 'unused').acceptor?.words).toEqual(filled.acceptor?.words)
  })

  it('ignores an unknown id as main word', () => {
    expect(setMainWord(acceptor, 'nope').acceptor?.words).toEqual(acceptor.acceptor?.words)
  })

  it('treats word, alphabet and stage commands on a program level as programming errors', () => {
    expect(() => addWord(base, 'w1', [], 'accept')).toThrow('not an acceptor level')
    expect(() => removeWord(base, 'w1')).toThrow('not an acceptor level')
    expect(() => setWordExpected(base, 'w1', 'reject')).toThrow('not an acceptor level')
    expect(() => setMainWord(base, 'w1')).toThrow('not an acceptor level')
    expect(() => setAlphabet(base, ['pink'])).toThrow('not an acceptor level')
    expect(() => setTrap(base, 'optional')).toThrow('not an acceptor level')
    expect(() => addWordsUpTo(base, 1, () => 'x')).toThrow('not an acceptor level')
  })

  it('stores the language notation trimmed, removes a blank one and keeps it out of the semantics', () => {
    const noted = take(setLanguageNotation(acceptor, '  {pⁿ | n gerade}  '))
    expect(noted.metadata.languageNotation).toBe('{pⁿ | n gerade}')
    expect(levelSemantics(noted)).toBe(levelSemantics(acceptor))
    expect('languageNotation' in take(setLanguageNotation(noted, '   ')).metadata).toBe(false)
    expect(take(setLanguageNotation(acceptor, 'x'.repeat(120))).metadata.languageNotation).toHaveLength(120)
    expect(setLanguageNotation(acceptor, 'x'.repeat(121))).toEqual({
      ok: false,
      diagnostic: {
        code: 'LIMIT_EXCEEDED',
        severity: 'error',
        target: levelTarget,
        params: { limit: 'languageNotationMaxLength', actual: 121, max: 120 },
      },
    })
  })
})

describe('acceptor levels with several runs (PD-079)', () => {
  const words = take(
    addWord(
      setLevelKind(base, 'acceptor', 'Hauptgarten', createWorld(5, 5)),
      'w9',
      ['pink', 'none', 'pink'],
      'reject',
    ),
  )
  const strict = setTrap(words, 'required')
  const nfa: Automaton = {
    kind: 'acceptor',
    startStateId: 'a',
    states: [
      { id: 'a', name: 'A', selectedSensors: ['blossomKind'], accepting: false },
      { id: 'b', name: 'B', selectedSensors: ['blossomKind'], accepting: true },
    ],
    transitions: [
      { id: 'r1', from: 'a', to: 'a', conditions: { blossomKind: 'pink' }, actions: ['move'] },
      { id: 'r2', from: 'a', to: 'b', conditions: { blossomKind: 'pink' }, actions: ['move'] },
    ],
  }

  it('„Art des Automaten“: several next states bring „Ohne Falle“; one next state per symbol drops the rest', () => {
    const several = setNondeterminism(strict, 'nextStates')
    expect(several.acceptor).toMatchObject({ nondeterminism: 'nextStates', stage: 'classic' })
    expect(validateLevel(several).errors).toEqual([])
    const choose = setTryRuns(setRunView(setNondeterminism(several, 'jumps'), 'choose'), true)
    const predict = take(
      addQuestion(setTaskChoice(choose, 'predict', nfa), {
        id: 'q2',
        kind: 'statesAfter',
        testCaseId: 'w9',
        step: 0,
      }),
    )
    expect(predict.acceptor).toMatchObject({ nondeterminism: 'jumps', runView: 'choose', tryRuns: true })
    expect(validateLevel(predict).errors).toEqual([])
    const back = setNondeterminism(predict, undefined)
    expect(back.acceptor?.nondeterminism).toBeUndefined()
    expect(back.acceptor?.runView).toBeUndefined()
    expect(back.acceptor?.tryRuns).toBeUndefined()
    // The question about several runs goes; „Ohne Falle“ stays as chosen.
    expect(back.task?.type === 'predict' ? back.task.questions.map((q) => q.kind) : []).toEqual(['verdict'])
    expect(back.acceptor?.stage).toBe('classic')
  })

  it('„Lauf finden“ always has several runs; trying runs while answering belongs to „Was passiert?“', () => {
    const find = setTaskChoice(words, 'findRun', nfa)
    expect(setNondeterminism(find, undefined)).toBe(find)
    const predict = setTryRuns(setTaskChoice(setNondeterminism(words, 'nextStates'), 'predict', nfa), true)
    expect(setTaskChoice(predict, 'build', nfa).acceptor?.tryRuns).toBeUndefined()
    expect(setTryRuns(predict, false).acceptor?.tryRuns).toBeUndefined()
  })

  it('„Alle Läufe“ is the default start view and is not stored', () => {
    const several = setNondeterminism(words, 'nextStates')
    expect(setRunView(setRunView(several, 'choose'), 'all').acceptor).toEqual(several.acceptor)
  })

  it('the automaton to convert stands beside the task until it is removed', () => {
    const given = setGiven(strict, nfa)
    expect(given.acceptor?.given).toBe(nfa)
    expect(validateLevel(given).errors).toEqual([])
    expect(setGiven(given, undefined).acceptor).toEqual(strict.acceptor)
  })

  it('„Zustandstabelle“ has several runs and no example words; its program can be replaced (PD-083)', () => {
    const table = setTaskChoice(words, 'stateTable', nfa)
    expect(table.task).toEqual({ type: 'stateTable', program: nfa })
    expect(table.acceptor).toMatchObject({ words: [], nondeterminism: 'nextStates', stage: 'classic' })
    expect(validateLevel(table).errors).toEqual([])
    expect(setNondeterminism(table, undefined)).toBe(table)
    // From „Lauf finden“ the given program is kept, and back to building it goes away.
    const fromFind = setTaskChoice(
      setTaskChoice(words, 'findRun', nfa),
      'stateTable',
      strict.acceptor?.given ?? nfa,
    )
    expect(fromFind.task).toEqual({ type: 'stateTable', program: nfa })
    const other = { ...nfa, states: nfa.states.map((st) => ({ ...st, name: `${st.name}!` })) }
    expect(setTaskProgram(table, other).task).toEqual({ type: 'stateTable', program: other })
    expect(setTaskProgram(setTaskChoice(words, 'findRun', nfa), other).task).toEqual({
      type: 'findRun',
      program: other,
    })
    expect(setTaskChoice(table, 'build', nfa).task).toBeUndefined()
  })

  it('a „Zustandstabelle“ of an automaton with one next state per symbol keeps the level as it is (PD-087)', () => {
    // The first rule of each state and symbol: one next state per symbol.
    const dfa = {
      ...nfa,
      transitions: nfa.transitions.filter(
        (t, i, all) =>
          all.findIndex((u) => u.from === t.from && u.conditions.blossomKind === t.conditions.blossomKind) ===
          i,
      ),
    }
    const table = setTaskChoice(words, 'stateTable', dfa)
    expect(table.task).toEqual({ type: 'stateTable', program: dfa })
    expect(table.acceptor?.nondeterminism).toBeUndefined()
    expect(table.acceptor?.stage).toBe(words.acceptor?.stage)
    expect(table.acceptor?.words).toEqual([])
    expect(validateLevel(table).errors).toEqual([])
    // Several next states can be switched off again: the program needs none.
    const several = setNondeterminism(table, 'nextStates')
    expect(setNondeterminism(several, undefined).acceptor?.nondeterminism).toBeUndefined()
  })

  it('„Finde alle Läufe“ takes the verdicts from the program; back to one run every word needs Ja (PD-088)', () => {
    const find = setTaskChoice(words, 'findRun', nfa)
    expect(find.acceptor?.words.every((w) => w.expected === 'accept')).toBe(true)
    const all = setFindAll(find, true)
    expect(all.task).toEqual({ type: 'findRun', program: nfa, all: true })
    for (const w of all.acceptor?.words ?? []) expect(w.expected).toBe(nfaVerdict(nfa, w.word))
    // The words cannot be set by hand, and a new program sets them again.
    const first = all.acceptor?.words[0]
    if (first === undefined) throw new Error('no word')
    expect(setWordExpected(all, first.id, first.expected === 'accept' ? 'reject' : 'accept')).toBe(all)
    const other = { ...nfa, states: nfa.states.map((st) => ({ ...st, accepting: !st.accepting })) }
    for (const w of setTaskProgram(all, other).acceptor?.words ?? [])
      expect(w.expected).toBe(nfaVerdict(other, w.word))
    // Choosing „Lauf finden“ again keeps the option.
    expect(setTaskChoice(all, 'findRun', nfa).task).toEqual({ type: 'findRun', program: nfa, all: true })
    const one = setFindAll(all, false)
    expect(one.task).toEqual({ type: 'findRun', program: nfa })
    expect(one.acceptor?.words.every((w) => w.expected === 'accept')).toBe(true)
    expect(setFindAll(words, true)).toBe(words)
  })

  it('„Mitlaufen“ takes its verdicts from the given program, never a chosen run (PD-085)', () => {
    const several = setRunView(setNondeterminism(words, 'nextStates'), 'choose')
    const follow = setTaskChoice(several, 'followRun', nfa)
    expect(follow.task).toEqual({ type: 'followRun', program: nfa })
    // „Selbst wählen“ goes: the debugger follows all runs at once.
    expect(follow.acceptor?.runView).toBeUndefined()
    // Every word says what the program says: „Bambus, Lücke, Bambus“ leaves no state, so Nein.
    for (const w of follow.acceptor?.words ?? []) expect(w.expected).toBe(nfaVerdict(nfa, w.word))
    expect(follow.acceptor?.words.find((w) => w.id === 'w9')?.expected).toBe('reject')
    expect(validateLevel(follow).errors).toEqual([])
    const added = take(addWord(follow, 'w10', ['pink', 'pink', 'pink', 'pink'], 'reject'))
    expect(added.acceptor?.words.at(-1)?.expected).toBe('accept')
    // The program decides: the verdict cannot be set by hand.
    expect(setWordExpected(added, 'w10', 'reject')).toBe(added)
    const generated = addWordsUpTo(follow, 2, (taken) => `g${String(taken.length)}`)
    expect(generated.acceptor?.words.find((w) => w.word.join() === 'pink,pink')?.expected).toBe('accept')
    // A new program brings new verdicts.
    const never: Automaton = { ...nfa, states: nfa.states.map((st) => ({ ...st, accepting: false })) }
    expect(setTaskProgram(added, never).acceptor?.words.every((w) => w.expected === 'reject')).toBe(true)
    expect(setTaskChoice(follow, 'build', nfa).task).toBeUndefined()
  })

  it('„Mitlaufen“ shows the runs to merge only with several runs (PD-085)', () => {
    const follow = setTaskChoice(setNondeterminism(words, 'nextStates'), 'followRun', nfa)
    const runs = setShowRuns(follow, true)
    expect(runs.task).toEqual({ type: 'followRun', program: nfa, showRuns: true })
    expect(setShowRuns(runs, false).task).toEqual(follow.task)
    // Kept when the program changes, gone with one next state per symbol.
    expect(setTaskChoice(runs, 'followRun', nfa).task).toEqual(runs.task)
    expect(setNondeterminism(runs, undefined).task).toEqual({ type: 'followRun', program: nfa })
    expect(setShowRuns(setNondeterminism(follow, undefined), true).task).toEqual({
      type: 'followRun',
      program: nfa,
    })
    expect(setShowRuns(words, true)).toBe(words)
  })

  it('the given automaton can stand beside the task as its state table, and goes with it (PD-083)', () => {
    const given = setGiven(strict, nfa)
    const table = setGivenTable(given, true)
    expect(table.acceptor?.givenTable).toBe(true)
    expect(validateLevel(table).errors).toEqual([])
    expect(setGivenTable(table, false).acceptor).toEqual(given.acceptor)
    // Without a given automaton there is no table.
    expect(setGivenTable(strict, true).acceptor).toEqual(strict.acceptor)
    expect(setGiven(table, undefined).acceptor).toEqual(strict.acceptor)
  })

  // „A springt nach B“: the same automaton with a jump.
  const jumpy: Automaton = {
    ...nfa,
    transitions: [
      ...nfa.transitions,
      { id: 'j', from: 'a', to: 'b', conditions: { blossomKind: 'any' }, actions: [] },
    ],
  }

  it('„Sprungtabelle“: one row per state, only with jumps; kept while it is possible (PD-098)', () => {
    const table = setTaskChoice(setNondeterminism(words, 'jumps'), 'stateTable', jumpy)
    const jumps = setJumpTable(table, true)
    expect(jumps.task).toEqual({ type: 'stateTable', program: jumpy, table: 'jumps' })
    expect(validateLevel(jumps).errors).toEqual([])
    expect(setJumpTable(jumps, false).task).toEqual(table.task)
    // Choosing the task again keeps it; a program without a jump or a level without jumps drops it.
    expect(setTaskChoice(jumps, 'stateTable', jumpy).task).toEqual(jumps.task)
    expect(setTaskProgram(jumps, nfa).task).toEqual({ type: 'stateTable', program: nfa })
    expect(setNondeterminism(jumps, 'nextStates').task).toEqual({ type: 'stateTable', program: jumpy })
    expect(setJumpTable(setTaskChoice(words, 'stateTable', nfa), true).task).toEqual({
      type: 'stateTable',
      program: nfa,
    })
    expect(setJumpTable(words, true)).toBe(words)
    // Written by hand, the level is checked: jumps at the level and in the program.
    const mismatches = (l: Level) =>
      validateLevel(l)
        .errors.filter((d) => d.code === 'TASK_SPEC_MISMATCH')
        .map((d) => String(d.params.part))
    const level = (program: Automaton, nondeterminism: 'jumps' | 'nextStates') =>
      ({
        ...jumps,
        acceptor: { ...jumps.acceptor, nondeterminism },
        task: { type: 'stateTable', program, table: 'jumps' },
      }) as Level
    expect(mismatches(level(nfa, 'jumps'))).toEqual(['table'])
    expect(mismatches(level(jumpy, 'nextStates'))).toContain('table')
    const given = (program: Automaton) =>
      ({ ...strict, acceptor: { ...strict.acceptor, given: program, givenTable: 'jumps' } }) as Level
    expect(mismatches(given(nfa))).toEqual(['givenTable'])
    expect(mismatches(given(jumpy))).toEqual([])
  })

  it('a given automaton with jumps can stand beside the task as its jump table (PD-098)', () => {
    const given = setGiven(strict, jumpy)
    const table = setGivenTable(given, 'jumps')
    expect(table.acceptor?.givenTable).toBe('jumps')
    expect(validateLevel(table).errors).toEqual([])
    // Without a jump it is the table of sets.
    expect(setGiven(table, nfa).acceptor?.givenTable).toBe(true)
    expect(setGivenTable(setGiven(strict, nfa), 'jumps').acceptor?.givenTable).toBe(true)
  })
})

describe('acceptor levels with patterns (PD-081)', () => {
  // One word that fits „B*“ and one that does not.
  const acceptor = setLevelKind(base, 'acceptor', 'Hauptgarten', createWorld(5, 5))
  const empty = (acceptor.acceptor?.words ?? []).reduce((l, w) => removeWord(l, w.id), acceptor)
  const words = take(
    addWord(take(addWord(empty, 'w1', ['pink', 'pink'], 'accept')), 'w2', ['none'], 'reject'),
  )
  const parts = (l: Level) =>
    validateLevel(l).errors.map((d) => (d.code === 'TASK_SPEC_MISMATCH' ? String(d.params.part) : d.code))

  it('„Muster schreiben“ brings several next states „Ohne Falle“; the words must fit the pattern', () => {
    const write = setBuildPattern(words, 'write', 'B*')
    expect(write.acceptor).toMatchObject({
      writePattern: 'B*',
      nondeterminism: 'nextStates',
      stage: 'classic',
    })
    expect(parts(write)).toEqual([])
    expect(parts(setBuildPattern(words, 'write', 'L*'))).toEqual(['writePattern.words'])
    expect(parts(setBuildPattern(words, 'write', 'B|'))).toEqual(['writePattern'])
    // Only one role at a time; none removes the pattern and keeps the rest.
    const given = setBuildPattern(write, 'given', 'B*')
    expect(given.acceptor?.writePattern).toBeUndefined()
    expect(given.acceptor?.givenPattern).toBe('B*')
    expect(setBuildPattern(given, undefined, '').acceptor?.givenPattern).toBeUndefined()
  })

  it('another kind of task drops the patterns that belong to building', () => {
    const write = setBuildPattern(words, 'write', 'B*')
    expect(setTaskChoice(write, 'fix', nfaOf()).acceptor?.writePattern).toBeUndefined()
    const given = setBuildPattern(words, 'given', 'B*')
    expect(setTaskChoice(given, 'fix', nfaOf()).acceptor?.givenPattern).toBe('B*')
    expect(setTaskChoice(given, 'predict', nfaOf()).acceptor?.givenPattern).toBeUndefined()
  })

  it('„Passt das Wort?“ shows a pattern and runs its position automaton', () => {
    const predict = setTaskChoice(words, 'predict', nfaOf())
    const shown = setTaskPatterns(predict, ['(BL)*'], 'Anfang')
    const task = shown.task
    expect(task?.type === 'predict' ? task.pattern : undefined).toBe('(BL)*')
    expect(
      task?.type === 'predict' && task.program !== undefined && isPositionAutomatonOf(task.program, '(BL)*'),
    ).toBe(true)
    expect(shown.acceptor?.nondeterminism).toBe('nextStates')
    expect(parts(shown)).toEqual([])
    // A pattern that does not parse changes nothing; none shows the program again.
    expect(setTaskPatterns(shown, ['(B'], 'Anfang')).toBe(shown)
    // „Warum?“ asks about the runs of an automaton, which a pattern level does not show (PD-089).
    const withWhy = take(addQuestion(predict, { id: 'y', kind: 'why', testCaseId: 'w1' }))
    const whyTask = setTaskPatterns(withWhy, ['(BL)*'], 'Anfang').task
    expect(whyTask?.type === 'predict' ? whyTask.questions.map((q) => q.kind) : []).not.toContain('why')
    const back = setTaskPatterns(shown, undefined, 'Anfang')
    expect(back.task?.type === 'predict' ? back.task.pattern : 'x').toBeUndefined()
    // Keeping the kind of task keeps the pattern.
    const again = setTaskChoice(shown, 'predict', nfaOf()).task
    expect(again?.type === 'predict' ? again.pattern : undefined).toBe('(BL)*')
  })

  it('„Gleich oder verschieden?“ compares two patterns', () => {
    const distinguish = setTaskChoice(words, 'distinguish', nfaOf())
    const shown = setTaskPatterns(distinguish, ['(BL)*', 'BL*'], 'Anfang')
    expect(shown.task?.type === 'distinguish' ? shown.task.patterns : undefined).toEqual(['(BL)*', 'BL*'])
    expect(parts(shown)).toEqual([])
    expect(setTaskPatterns(shown, ['B', 'B|'], 'Anfang')).toBe(shown)
    const back = setTaskPatterns(shown, undefined, 'Anfang')
    expect(back.task?.type === 'distinguish' ? back.task.patterns : 'x').toBeUndefined()
    expect(() => setTaskPatterns(words, ['B'], 'Anfang')).toThrow()
  })
})

function nfaOf(): Automaton {
  return {
    kind: 'acceptor',
    startStateId: 'a',
    states: [{ id: 'a', name: 'A', selectedSensors: ['blossomKind'], accepting: true }],
    transitions: [{ id: 'r1', from: 'a', to: 'a', conditions: { blossomKind: 'pink' }, actions: ['move'] }],
  }
}
