import { describe, expect, it } from 'vitest'
import { createWorld } from '../core/world-commands'
import { canRedo, canUndo, commit, createDocumentHistory, redo, resetHistory, undo } from './document-history'
import { formatRoute, pageKey, parseHash, createNavigationStore } from './navigation'
import {
  applyTool,
  createWorldEditorStore,
  currentWorld,
  initialWorldEditorState,
  moveCursor,
  previewResize,
  redoAvailable,
  undoAvailable,
} from './world-editor'

describe('document history (ADR-022)', () => {
  it('undoes and redoes, ignores unchanged documents and clears redo on a new commit', () => {
    let h = createDocumentHistory('a')
    h = commit(h, 'b')
    h = commit(h, 'b')
    h = commit(h, 'c')
    expect(h.past).toEqual(['a', 'b'])
    h = undo(undo(h))
    expect(h.present).toBe('a')
    expect(undo(h)).toBe(h)
    h = redo(h)
    expect(h.present).toBe('b')
    h = commit(h, 'x')
    expect(canRedo(h)).toBe(false)
    expect(redo(h)).toBe(h)
  })

  it('a reset history has nothing to undo or redo', () => {
    const h = resetHistory('loaded')
    expect(h).toEqual({ past: [], present: 'loaded', future: [] })
    expect(canUndo(h)).toBe(false)
    expect(canRedo(h)).toBe(false)
  })

  it('merges commits of one gesture into one undo entry', () => {
    let h = createDocumentHistory(0)
    h = commit(h, 1, 'drag-1')
    h = commit(h, 2, 'drag-1')
    h = commit(h, 3, 'drag-2')
    // 1 and 2 belong to drag-1: undo goes from 3 to 2 and then straight back to 0.
    expect(h.past).toEqual([0, 2])
    expect(undo(h).present).toBe(2)
    expect(undo(undo(h)).present).toBe(0)
  })

  it('keeps at most 100 undo entries (PD-007)', () => {
    let h = createDocumentHistory(0)
    for (let i = 1; i <= 150; i++) h = commit(h, i)
    expect(h.past).toHaveLength(100)
    expect(h.past[0]).toBe(50)
  })
})

describe('world editor use cases', () => {
  it('places with the selected tool and records rejected edits without changing the world', () => {
    const store = createWorldEditorStore(initialWorldEditorState(createWorld(5, 5)))
    store.getState().applyTool({ x: 0, y: 0 })
    expect(currentWorld(store.getState()).rocks).toEqual([{ x: 0, y: 0 }])
    store.getState().selectTool('blossom')
    store.getState().applyTool({ x: 0, y: 0 })
    expect(store.getState().rejection?.code).toBe('OVERLAP_ROCK_BLOSSOM')
    expect(currentWorld(store.getState()).blossoms).toEqual([])
    store.getState().applyTool({ x: 1, y: 0 })
    expect(store.getState().rejection).toBeUndefined()
  })

  it('one drag gesture painting several cells is undone in one step', () => {
    const store = createWorldEditorStore(initialWorldEditorState(createWorld(5, 5)))
    for (const x of [0, 1, 2]) store.getState().applyTool({ x, y: 4 }, 'g1')
    expect(currentWorld(store.getState()).rocks).toHaveLength(3)
    store.getState().undo()
    expect(currentWorld(store.getState()).rocks).toEqual([])
    expect(redoAvailable(store.getState())).toBe(true)
    store.getState().redo()
    expect(currentWorld(store.getState()).rocks).toHaveLength(3)
  })

  it('moves and rotates the panda, erases, and ignores the pan tool', () => {
    const store = createWorldEditorStore(initialWorldEditorState(createWorld(5, 5)))
    const s = () => store.getState()
    s().selectTool('panda')
    s().applyTool({ x: 4, y: 4 })
    s().rotate('left')
    s().faceDirection('west')
    expect(currentWorld(s()).panda).toEqual({ x: 4, y: 4, direction: 'west' })
    s().selectTool('blossom')
    s().applyTool({ x: 1, y: 1 })
    s().selectTool('erase')
    s().applyTool({ x: 1, y: 1 })
    expect(currentWorld(s()).blossoms).toEqual([])
    const before = s().history
    s().selectTool('pan')
    s().applyTool({ x: 2, y: 2 })
    expect(s().history).toBe(before)
    expect(s().cursor).toEqual({ x: 2, y: 2 })
  })

  it('previews and applies resizing, keeps the cursor inside and rejects invalid sizes', () => {
    const store = createWorldEditorStore(initialWorldEditorState(createWorld(8, 8)))
    const s = () => store.getState()
    s().applyTool({ x: 7, y: 7 })
    s().setCursor({ x: 7, y: 7 })
    const preview = previewResize(s(), 4, 4)
    expect('removed' in preview && preview.removed).toEqual([{ kind: 'rock', cell: { x: 7, y: 7 } }])
    expect('code' in previewResize(s(), 2, 4)).toBe(true)
    s().resize(4, 4)
    expect(currentWorld(s())).toMatchObject({ width: 4, height: 4, rocks: [] })
    expect(s().cursor).toEqual({ x: 3, y: 3 })
    s().resize(30, 4)
    expect(s().rejection?.code).toBe('WORLD_SIZE_OUT_OF_RANGE')
    s().dismissRejection()
    expect(s().rejection).toBeUndefined()
    s().newWorld(12, 10)
    expect(currentWorld(s())).toMatchObject({ width: 12, height: 10, panda: { x: 5, y: 4 } })
    expect(undoAvailable(s())).toBe(true)
  })

  it('places white blossoms with their own tool (PD-012)', () => {
    const store = createWorldEditorStore(initialWorldEditorState(createWorld(5, 5)))
    store.getState().selectTool('whiteBlossom')
    store.getState().applyTool({ x: 2, y: 3 })
    expect(currentWorld(store.getState()).blossoms).toEqual([{ x: 2, y: 3, kind: 'white' }])
  })

  it('a loaded world replaces the edited one undoably and puts the cursor at the origin', () => {
    const store = createWorldEditorStore(initialWorldEditorState(createWorld(5, 5)))
    store.getState().setCursor({ x: 4, y: 4 })
    const loaded = createWorld(3, 3)
    store.getState().replaceWorld(loaded)
    expect(currentWorld(store.getState())).toBe(loaded)
    expect(store.getState().cursor).toEqual({ x: 0, y: 0 })
    store.getState().undo()
    expect(currentWorld(store.getState()).width).toBe(5)
  })

  it('moves the keyboard cursor with torus wrap and toggles the grid', () => {
    let state = initialWorldEditorState(createWorld(4, 3))
    state = moveCursor(state, -1, -1)
    expect(state.cursor).toEqual({ x: 3, y: 2 })
    expect(applyTool({ ...state, tool: 'pan' }, { x: 1, y: 1 }).cursor).toEqual({ x: 1, y: 1 })
    const store = createWorldEditorStore(state)
    store.getState().toggleGrid()
    expect(store.getState().gridVisible).toBe(false)
    store.getState().moveCursor(1, 0)
    expect(store.getState().cursor).toEqual({ x: 0, y: 2 })
  })
})

describe('navigation (ADR-024)', () => {
  it('parses and formats hashes; unknown hashes fall back to the start view with a hint', () => {
    expect(parseHash('')).toEqual({ route: { area: 'home' }, unknownRoute: false })
    expect(parseHash('#/sandbox/world/')).toEqual({
      route: { area: 'sandbox', view: 'world' },
      unknownRoute: false,
    })
    expect(parseHash('#/sandbox')).toMatchObject({ route: { area: 'sandbox' } })
    expect(parseHash('#/nowhere')).toEqual({ route: { area: 'home' }, unknownRoute: true })
    expect(formatRoute({ area: 'sandbox', view: 'world' })).toBe('#/sandbox/world')
    expect(formatRoute({ area: 'home' })).toBe('#/')
  })

  it('navigate updates the store and the location hash', () => {
    const location = { hash: '#/unknown' }
    const store = createNavigationStore(location)
    expect(store.getState().unknownRoute).toBe(true)
    store.getState().navigate({ area: 'sandbox', view: 'world' })
    expect(location.hash).toBe('#/sandbox/world')
    expect(store.getState()).toMatchObject({ route: { area: 'sandbox' }, unknownRoute: false })
  })

  it('a new page is a new level, introduction or area; views of one page are not (ADR-102)', () => {
    const level = (levelId: string, view: 'task' | 'table' | 'graph' | 'debugger') =>
      pageKey({ area: 'level', levelId, view })
    expect(level('L01', 'table')).toBe(level('L01', 'graph'))
    expect(level('L01', 'task')).not.toBe(level('L02', 'task'))
    expect(pageKey({ area: 'lesson', levelId: 'L01' })).not.toBe(level('L01', 'task'))
    expect(pageKey({ area: 'sandbox', view: 'table' })).toBe(pageKey({ area: 'sandbox', view: 'graph' }))
    expect(pageKey({ area: 'learn' })).not.toBe(pageKey({ area: 'book' }))
    expect(pageKey({ area: 'editLevel', levelId: 'a' })).not.toBe(
      pageKey({ area: 'editLevel', levelId: 'b' }),
    )
  })
})
