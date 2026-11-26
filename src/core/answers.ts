// Answer forms of „Was passiert?“ questions (ADR-098) that core, simulation and UI share.
import type { Cell } from './types'

/** Answer form of a cell: „x,y“ in world coordinates. */
export const cellAnswer = (cell: Cell): string => `${String(cell.x)},${String(cell.y)}`

export function parseCellAnswer(answer: string): Cell | undefined {
  const match = /^(\d+),(\d+)$/.exec(answer)
  return match === null ? undefined : { x: Number(match[1]), y: Number(match[2]) }
}
