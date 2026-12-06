// Answer forms of „Was passiert?“ questions (ADR-098) that core, simulation and UI share.
import type { Cell } from './types'

/** Answer form of a cell: „x,y“ in world coordinates. */
export const cellAnswer = (cell: Cell): string => `${String(cell.x)},${String(cell.y)}`

export function parseCellAnswer(answer: string): Cell | undefined {
  const match = /^(\d+),(\d+)$/.exec(answer)
  return match === null ? undefined : { x: Number(match[1]), y: Number(match[2]) }
}

/** The answer „kein Zustand“ (the empty set): an id never starts with „-“, and „“ means no answer yet. */
export const NO_STATE = '-'

/** A set of states as an answer: the ids in program order, or `NO_STATE`. */
export const setAnswer = (ids: readonly string[]): string => (ids.length === 0 ? NO_STATE : ids.join(','))
