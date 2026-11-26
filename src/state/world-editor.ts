// World editor state and use cases (requirements §C). Pure reducer functions plus a Zustand store.
import { createStore } from 'zustand/vanilla'
import type { Diagnostic } from '../core/diagnostics'
import type { Cell, Direction, World } from '../core/types'
import { wrap } from '../core/world'
import {
  clearCell,
  createWorld,
  movePanda,
  placeObject,
  resizeWorld,
  rotatePanda,
  setPandaDirection,
  type EditResult,
  type ResizePreview,
} from '../core/world-commands'
import {
  canRedo,
  canUndo,
  commit,
  createDocumentHistory,
  redo,
  undo,
  type DocumentHistory,
} from './document-history'

export const WORLD_TOOLS = ['panda', 'rock', 'bonsai', 'blossom', 'whiteBlossom', 'erase', 'pan'] as const
export type WorldTool = (typeof WORLD_TOOLS)[number]

export const DEFAULT_WORLD_SIZE = 8

export interface WorldEditorState {
  readonly history: DocumentHistory<World>
  readonly tool: WorldTool
  readonly gridVisible: boolean
  readonly cursor: Cell
  /** Last rejected edit, shown to the user until the next successful edit. */
  readonly rejection: Diagnostic | undefined
}

export function initialWorldEditorState(
  world: World = createWorld(DEFAULT_WORLD_SIZE, DEFAULT_WORLD_SIZE),
): WorldEditorState {
  return {
    history: createDocumentHistory(world),
    tool: 'rock',
    gridVisible: true,
    cursor: { x: 0, y: 0 },
    rejection: undefined,
  }
}

export const currentWorld = (s: WorldEditorState): World => s.history.present

function withEdit(state: WorldEditorState, result: EditResult, gesture?: string): WorldEditorState {
  if (!result.ok) return { ...state, rejection: result.diagnostic }
  return { ...state, rejection: undefined, history: commit(state.history, result.world, gesture) }
}

/** Applies the selected tool to a cell. All cells touched by one pointer gesture share `gesture`. */
export function applyTool(state: WorldEditorState, cell: Cell, gesture?: string): WorldEditorState {
  const world = currentWorld(state)
  const moved = { ...state, cursor: cell }
  switch (state.tool) {
    case 'panda':
      return withEdit(moved, movePanda(world, cell), gesture)
    case 'rock':
    case 'bonsai':
    case 'blossom':
      return withEdit(moved, placeObject(world, state.tool, cell), gesture)
    case 'whiteBlossom':
      return withEdit(moved, placeObject(world, 'blossom', cell, 'white'), gesture)
    case 'erase':
      return withEdit(moved, clearCell(world, cell), gesture)
    case 'pan':
      return moved
  }
}

export function rotate(state: WorldEditorState, turn: 'left' | 'right'): WorldEditorState {
  return withEdit(state, { ok: true, world: rotatePanda(currentWorld(state), turn) })
}

export function faceDirection(state: WorldEditorState, direction: Direction): WorldEditorState {
  return withEdit(state, { ok: true, world: setPandaDirection(currentWorld(state), direction) })
}

export function previewResize(
  state: WorldEditorState,
  width: number,
  height: number,
): ResizePreview | Diagnostic {
  const result = resizeWorld(currentWorld(state), width, height)
  return result.ok ? result.preview : result.diagnostic
}

export function resize(state: WorldEditorState, width: number, height: number): WorldEditorState {
  const result = resizeWorld(currentWorld(state), width, height)
  if (!result.ok) return { ...state, rejection: result.diagnostic }
  const next = withEdit(state, { ok: true, world: result.world })
  return { ...next, cursor: clampCell(next.cursor, result.world) }
}

/** "Neuer Garten": an empty world of the given size; undoable like any other edit. */
export function newWorld(state: WorldEditorState, width: number, height: number): WorldEditorState {
  const next = withEdit(state, { ok: true, world: createWorld(width, height) })
  return { ...next, cursor: { x: 0, y: 0 } }
}

/** Keyboard cursor; wraps around like the torus. */
export function moveCursor(state: WorldEditorState, dx: number, dy: number): WorldEditorState {
  const world = currentWorld(state)
  return {
    ...state,
    cursor: { x: wrap(state.cursor.x + dx, world.width), y: wrap(state.cursor.y + dy, world.height) },
  }
}

function clampCell(cell: Cell, world: World): Cell {
  return { x: Math.min(cell.x, world.width - 1), y: Math.min(cell.y, world.height - 1) }
}

function afterHistoryChange(state: WorldEditorState, history: DocumentHistory<World>): WorldEditorState {
  return { ...state, rejection: undefined, history, cursor: clampCell(state.cursor, history.present) }
}

export const undoEdit = (s: WorldEditorState): WorldEditorState => afterHistoryChange(s, undo(s.history))
export const redoEdit = (s: WorldEditorState): WorldEditorState => afterHistoryChange(s, redo(s.history))
export const undoAvailable = (s: WorldEditorState): boolean => canUndo(s.history)
export const redoAvailable = (s: WorldEditorState): boolean => canRedo(s.history)

export interface WorldEditorActions {
  selectTool(tool: WorldTool): void
  applyTool(cell: Cell, gesture?: string): void
  rotate(turn: 'left' | 'right'): void
  faceDirection(direction: Direction): void
  resize(width: number, height: number): void
  newWorld(width: number, height: number): void
  /** Replaces the world with an imported one; undoable like any edit. */
  replaceWorld(world: World): void
  moveCursor(dx: number, dy: number): void
  setCursor(cell: Cell): void
  toggleGrid(): void
  undo(): void
  redo(): void
  dismissRejection(): void
}

export type WorldEditorStore = WorldEditorState & WorldEditorActions

export function createWorldEditorStore(initial: WorldEditorState = initialWorldEditorState()) {
  return createStore<WorldEditorStore>()((set) => {
    const update = (fn: (s: WorldEditorState) => WorldEditorState) => {
      set((s) => fn(s))
    }
    return {
      ...initial,
      selectTool: (tool) => {
        update((s) => ({ ...s, tool }))
      },
      applyTool: (cell, gesture) => {
        update((s) => applyTool(s, cell, gesture))
      },
      rotate: (turn) => {
        update((s) => rotate(s, turn))
      },
      faceDirection: (direction) => {
        update((s) => faceDirection(s, direction))
      },
      resize: (width, height) => {
        update((s) => resize(s, width, height))
      },
      newWorld: (width, height) => {
        update((s) => newWorld(s, width, height))
      },
      replaceWorld: (world) => {
        update((s) => ({ ...withEdit(s, { ok: true, world }), cursor: { x: 0, y: 0 } }))
      },
      moveCursor: (dx, dy) => {
        update((s) => moveCursor(s, dx, dy))
      },
      setCursor: (cell) => {
        update((s) => ({ ...s, cursor: clampCell(cell, currentWorld(s)) }))
      },
      toggleGrid: () => {
        update((s) => ({ ...s, gridVisible: !s.gridVisible }))
      },
      undo: () => {
        update(undoEdit)
      },
      redo: () => {
        update(redoEdit)
      },
      dismissRejection: () => {
        update((s) => ({ ...s, rejection: undefined }))
      },
    }
  })
}
