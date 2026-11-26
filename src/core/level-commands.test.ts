import { describe, expect, it } from 'vitest'
import { validateLevel } from './level'
import { LIMITS } from './limits'
import {
  addCriterion,
  addTestCase,
  addWord,
  addWordsUpTo,
  copyLevel,
  createLevel,
  duplicateTestCase,
  levelSemantics,
  removeCriterion,
  removeTestCase,
  removeWord,
  renameTestCase,
  setAlphabet,
  setHints,
  setLevelKind,
  setMainTestCase,
  setMainWord,
  setMaxSteps,
  setMetadata,
  setMode,
  setRequired,
  setStage,
  setTestCaseWorld,
  setWordExpected,
  type LevelEdit,
  updateCriterion,
} from './level-commands'
import type { Level } from './types'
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
    expect(levelSemantics(setStage(main, 'classic'))).not.toBe(levelSemantics(main))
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
