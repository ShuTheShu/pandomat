// The panda's paw trail (ADR-035): the cells it has stood on during a run, from the initial world
// and the actions of the recorded steps. Successful steps never contain a failed action (errors roll
// the whole step back and end the run), so the way follows from the actions alone.
import type { ActionId, Cell, Direction, World } from '../core/types'
import { neighbor, turnLeft, turnRight } from '../core/world'
import { recordAt } from './history'
import type { Run } from './run'

export interface TrailMark extends Cell {
  /** Direction the panda left the cell in. */
  readonly direction: Direction
}

/** At most this many marks are kept (the most recent ones); long runs stay cheap to draw. */
export const TRAIL_MAX = 300

/** Cells the panda walked off, oldest first; a cell visited twice keeps its latest mark. */
export function trailOf(initial: World, actions: readonly ActionId[]): TrailMark[] {
  let cell: Cell = initial.panda
  let direction = initial.panda.direction
  const marks = new Map<string, TrailMark>()
  for (const action of actions) {
    if (action === 'turnLeft') direction = turnLeft(direction)
    else if (action === 'turnRight') direction = turnRight(direction)
    else if (action === 'move') {
      const key = `${String(cell.x)},${String(cell.y)}`
      marks.delete(key)
      marks.set(key, { x: cell.x, y: cell.y, direction })
      cell = neighbor(initial, cell, direction)
    }
  }
  return [...marks.values()].slice(-TRAIL_MAX)
}

/** Trail of a run up to the step it currently shows. */
export function runTrail(run: Run): TrailMark[] {
  const actions: ActionId[] = []
  for (let step = 1; step <= run.snapshot.step; step++)
    actions.push(...(recordAt(run.history, step)?.actions ?? []))
  return trailOf(run.config.initialWorld, actions)
}
