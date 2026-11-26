// Undo/redo over immutable document versions (ADR-022). Independent of the simulation history.
import { LIMITS } from '../core/limits'

export interface DocumentHistory<T> {
  readonly past: readonly T[]
  readonly present: T
  readonly future: readonly T[]
  /** Key of the gesture that produced `present`; commits with the same key are merged. */
  readonly gesture?: string
}

export function createDocumentHistory<T>(present: T): DocumentHistory<T> {
  return { past: [], present, future: [] }
}

/**
 * Records a new version. Unchanged documents are ignored. With `gesture`, consecutive commits of
 * the same gesture (e.g. one drag that paints many cells) form a single undo entry.
 */
export function commit<T>(history: DocumentHistory<T>, next: T, gesture?: string): DocumentHistory<T> {
  if (next === history.present) return history
  if (gesture !== undefined && gesture === history.gesture) {
    return { ...history, present: next, future: [] }
  }
  const past = [...history.past, history.present].slice(-LIMITS.undoHistoryMax)
  return gesture === undefined
    ? { past, present: next, future: [] }
    : { past, present: next, future: [], gesture }
}

export function undo<T>(history: DocumentHistory<T>): DocumentHistory<T> {
  const previous = history.past.at(-1)
  if (previous === undefined) return history
  return { past: history.past.slice(0, -1), present: previous, future: [history.present, ...history.future] }
}

export function redo<T>(history: DocumentHistory<T>): DocumentHistory<T> {
  const [next, ...rest] = history.future
  if (next === undefined) return history
  return { past: [...history.past, history.present], present: next, future: rest }
}

export const canUndo = <T>(h: DocumentHistory<T>): boolean => h.past.length > 0
export const canRedo = <T>(h: DocumentHistory<T>): boolean => h.future.length > 0

/** Replaces the whole history (e.g. "Neuer Garten" is itself undoable via commit; loading is not). */
export function resetHistory<T>(present: T): DocumentHistory<T> {
  return createDocumentHistory(present)
}
