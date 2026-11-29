import { describe, expect, it } from 'vitest'
import { addTestCase, removeTestCase } from '../core/level-commands'
import { createWorld } from '../core/world-commands'
import { levelLibrary, testWorldEditor } from './hooks'
import { findLevel } from './level-library'
import { createTestWorldEditor } from './test-world-editor'
import { currentWorld } from './world-editor'

const worldOf = (levelId: string, testCaseId: string) =>
  findLevel(levelLibrary().getState(), levelId)?.level.testCases.find((tc) => tc.id === testCaseId)?.world

describe('test world editors of custom levels', () => {
  it('keep their undo history while they write the world themselves', () => {
    const id = levelLibrary().getState().createCustom()
    const tcId = findLevel(levelLibrary().getState(), id)?.level.testCases[0]?.id ?? ''
    const editor = testWorldEditor(id, tcId)
    editor.getState().rotate('left')
    expect(worldOf(id, tcId)).toBe(currentWorld(editor.getState()))
    expect(testWorldEditor(id, tcId)).toBe(editor)
  })

  it('follow a restored version instead of writing an outdated world back', () => {
    const library = levelLibrary()
    const id = library.getState().createCustom()
    const before = findLevel(library.getState(), id)?.level
    const tcId = before?.testCases[0]?.id ?? ''
    const editor = testWorldEditor(id, tcId)
    editor.getState().rotate('left')
    editor.getState().rotate('left')
    if (before === undefined) throw new Error('level missing')
    library.getState().restoreCustom(before)

    const fresh = testWorldEditor(id, tcId)
    expect(fresh).not.toBe(editor)
    expect(currentWorld(fresh.getState())).toBe(before.testCases[0]?.world)
    fresh.getState().rotate('right')
    expect(worldOf(id, tcId)?.panda.direction).not.toBe(currentWorld(editor.getState()).panda.direction)
  })

  it('show the new world when a test world id is reused after deleting one', () => {
    const library = levelLibrary()
    const id = library.getState().createCustom()
    library.getState().editCustom(id, (l) => addTestCase(l, 'world-2', 'Testgarten 2', createWorld(5, 5)))
    const old = testWorldEditor(id, 'world-2')
    old.getState().newWorld(7, 7)
    library.getState().editCustom(id, (l) => removeTestCase(l, 'world-2'))
    library.getState().editCustom(id, (l) => addTestCase(l, 'world-2', 'Testgarten 2', createWorld(4, 4)))
    expect(currentWorld(testWorldEditor(id, 'world-2').getState()).width).toBe(4)
  })

  it('write nothing for changes that leave the world as it is', () => {
    const id = levelLibrary().getState().createCustom()
    const tcId = findLevel(levelLibrary().getState(), id)?.level.testCases[0]?.id ?? ''
    const editor = testWorldEditor(id, tcId)
    const before = findLevel(levelLibrary().getState(), id)?.level
    editor.getState().selectTool('blossom')
    editor.getState().setCursor({ x: 2, y: 2 })
    editor.getState().toggleGrid()
    expect(findLevel(levelLibrary().getState(), id)?.level).toBe(before)
  })

  it('refuse a test world the level does not have', () => {
    const id = levelLibrary().getState().createCustom()
    expect(() => createTestWorldEditor(levelLibrary(), id, 'missing')).toThrow(`unknown ${id}/missing`)
  })
})
