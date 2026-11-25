// Program editor: one document (automaton + graph layout) shared by table and graph (ADR-009, ADR-022).
import { createStore } from 'zustand/vanilla'
import { validateAutomaton } from '../core/automaton'
import {
  addState,
  addTransition,
  appendAction,
  createAutomaton,
  moveAction,
  nextId,
  removeAction,
  removeState,
  removeTransition,
  renameState,
  setCondition,
  setStartState,
  setTransitionTarget,
  toggleSensor,
  type AutomatonEdit,
} from '../core/automaton-commands'
import type { Diagnostic, ValidationReport } from '../core/diagnostics'
import { STOP_STATE_ID } from '../core/limits'
import type { ActionId, Automaton, ConditionValue, SensorId } from '../core/types'
import { t } from '../i18n'
import {
  canRedo,
  canUndo,
  commit,
  createDocumentHistory,
  redo,
  undo,
  type DocumentHistory,
} from './document-history'

export interface NodePosition {
  readonly x: number
  readonly y: number
}

/** Graph layout lives beside the automaton and never affects its semantics or hash (ADR-020/022). */
export interface ProgramDocument {
  readonly automaton: Automaton
  readonly layout: Readonly<Record<string, NodePosition>>
}

export type Selection =
  | { readonly kind: 'state'; readonly id: string }
  | { readonly kind: 'transition'; readonly id: string }
  | undefined

export interface ProgramEditorState {
  readonly history: DocumentHistory<ProgramDocument>
  readonly selection: Selection
  readonly rejection: Diagnostic | undefined
}

// Room for an edge label (about 200 px) between neighbouring states (owner feedback on M5).
const GRID_X = 400
const GRID_Y = 260
const COLUMNS = 3

/** Deterministic default positions for nodes without a stored position (STOP after the states). */
export function layoutOf(doc: ProgramDocument): Record<string, NodePosition> {
  const ids = [...doc.automaton.states.map((s) => s.id), STOP_STATE_ID]
  const result: Record<string, NodePosition> = {}
  ids.forEach((id, index) => {
    result[id] = doc.layout[id] ?? {
      x: (index % COLUMNS) * GRID_X,
      y: Math.floor(index / COLUMNS) * GRID_Y,
    }
  })
  return result
}

export function defaultStateName(id: string): string {
  return t('program.defaultStateName', { n: Number(id.replace(/\D/g, '')) || 1 })
}

export function initialProgramEditorState(): ProgramEditorState {
  const automaton = createAutomaton('s1', defaultStateName('s1'))
  return {
    history: createDocumentHistory({ automaton, layout: {} }),
    selection: undefined,
    rejection: undefined,
  }
}

export const currentProgram = (s: ProgramEditorState): ProgramDocument => s.history.present
export const currentAutomaton = (s: ProgramEditorState): Automaton => s.history.present.automaton

const reports = new WeakMap<Automaton, ValidationReport>()
/** Memoised validation of the current automaton (graph and table show the same diagnostics). */
export function programReport(s: ProgramEditorState): ValidationReport {
  const automaton = currentAutomaton(s)
  let report = reports.get(automaton)
  if (report === undefined) {
    report = validateAutomaton(automaton)
    reports.set(automaton, report)
  }
  return report
}

function edit(
  s: ProgramEditorState,
  fn: (a: Automaton) => AutomatonEdit,
  layout?: (doc: ProgramDocument, next: Automaton) => ProgramDocument['layout'],
  selection?: Selection,
): ProgramEditorState {
  const doc = currentProgram(s)
  const result = fn(doc.automaton)
  if (!result.ok) return { ...s, rejection: result.diagnostic }
  const next: ProgramDocument = {
    automaton: result.automaton,
    layout: layout === undefined ? doc.layout : layout(doc, result.automaton),
  }
  return {
    ...s,
    rejection: undefined,
    history: result.automaton === doc.automaton ? s.history : commit(s.history, next),
    selection: selection ?? s.selection,
  }
}

/** Keeps a selection only while its element exists. */
function validSelection(selection: Selection, a: Automaton): Selection {
  if (selection === undefined) return undefined
  if (selection.kind === 'state') return a.states.some((st) => st.id === selection.id) ? selection : undefined
  return a.transitions.some((tr) => tr.id === selection.id) ? selection : undefined
}

export interface ProgramEditorActions {
  addState(): void
  renameState(id: string, name: string): void
  removeState(id: string): void
  setStart(id: string): void
  toggleSensor(stateId: string, sensor: SensorId): void
  addTransition(from: string, to?: string): void
  removeTransition(id: string): void
  setTarget(id: string, to: string): void
  setCondition(id: string, sensor: SensorId, value: ConditionValue): void
  appendAction(id: string, action: ActionId): void
  removeAction(id: string, index: number): void
  moveAction(id: string, from: number, to: number): void
  moveNode(id: string, position: NodePosition, gesture?: string): void
  select(selection: Selection): void
  undo(): void
  redo(): void
  dismissRejection(): void
}

export type ProgramEditorStore = ProgramEditorState & ProgramEditorActions

export const programUndoAvailable = (s: ProgramEditorState): boolean => canUndo(s.history)
export const programRedoAvailable = (s: ProgramEditorState): boolean => canRedo(s.history)

export function createProgramEditorStore(initial: ProgramEditorState = initialProgramEditorState()) {
  return createStore<ProgramEditorStore>()((set) => {
    const update = (fn: (s: ProgramEditorState) => ProgramEditorState) => {
      set((s) => fn(s))
    }
    return {
      ...initial,
      addState: () => {
        update((s) => {
          const a = currentAutomaton(s)
          const id = nextId(
            's',
            a.states.map((st) => st.id),
          )
          return edit(s, (x) => addState(x, id, defaultStateName(id)), undefined, { kind: 'state', id })
        })
      },
      renameState: (id, name) => {
        update((s) => edit(s, (a) => renameState(a, id, name)))
      },
      removeState: (id) => {
        update((s) => {
          const next = edit(
            s,
            (a) => removeState(a, id),
            (doc) => Object.fromEntries(Object.entries(doc.layout).filter(([key]) => key !== id)),
          )
          return { ...next, selection: validSelection(next.selection, currentAutomaton(next)) }
        })
      },
      setStart: (id) => {
        update((s) => edit(s, (a) => setStartState(a, id)))
      },
      toggleSensor: (stateId, sensor) => {
        update((s) => edit(s, (a) => toggleSensor(a, stateId, sensor)))
      },
      addTransition: (from, to) => {
        update((s) => {
          const a = currentAutomaton(s)
          const id = nextId(
            't',
            a.transitions.map((tr) => tr.id),
          )
          return edit(s, (x) => addTransition(x, id, from, to ?? from), undefined, { kind: 'transition', id })
        })
      },
      removeTransition: (id) => {
        update((s) => {
          const next = edit(s, (a) => removeTransition(a, id))
          return { ...next, selection: validSelection(next.selection, currentAutomaton(next)) }
        })
      },
      setTarget: (id, to) => {
        update((s) => edit(s, (a) => setTransitionTarget(a, id, to)))
      },
      setCondition: (id, sensor, value) => {
        update((s) => edit(s, (a) => setCondition(a, id, sensor, value)))
      },
      appendAction: (id, action) => {
        update((s) => edit(s, (a) => appendAction(a, id, action)))
      },
      removeAction: (id, index) => {
        update((s) => edit(s, (a) => removeAction(a, id, index)))
      },
      moveAction: (id, from, to) => {
        update((s) => edit(s, (a) => moveAction(a, id, from, to)))
      },
      moveNode: (id, position, gesture) => {
        update((s) => {
          const doc = currentProgram(s)
          const rounded = { x: Math.round(position.x), y: Math.round(position.y) }
          const old = doc.layout[id]
          if (old?.x === rounded.x && old.y === rounded.y) return s
          return {
            ...s,
            history: commit(s.history, { ...doc, layout: { ...doc.layout, [id]: rounded } }, gesture),
          }
        })
      },
      select: (selection) => {
        update((s) => ({ ...s, selection: validSelection(selection, currentAutomaton(s)) }))
      },
      undo: () => {
        update((s) => {
          const history = undo(s.history)
          return {
            ...s,
            history,
            rejection: undefined,
            selection: validSelection(s.selection, history.present.automaton),
          }
        })
      },
      redo: () => {
        update((s) => {
          const history = redo(s.history)
          return {
            ...s,
            history,
            rejection: undefined,
            selection: validSelection(s.selection, history.present.automaton),
          }
        })
      },
      dismissRejection: () => {
        update((s) => ({ ...s, rejection: undefined }))
      },
    }
  })
}
