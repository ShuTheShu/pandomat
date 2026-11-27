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

const keyOf = (cell: Cell) => `${String(cell.x)},${String(cell.y)}`

/**
 * Cells the panda walked off, oldest first; a cell visited twice keeps its latest mark. `earlier`
 * continues a trail that ended in `initial` (the marks of the steps before).
 */
export function trailOf(
  initial: World,
  actions: readonly ActionId[],
  earlier: readonly TrailMark[] = [],
): TrailMark[] {
  let cell: Cell = initial.panda
  let direction = initial.panda.direction
  const marks = new Map<string, TrailMark>(earlier.map((m) => [keyOf(m), m]))
  for (const action of actions) {
    if (action === 'turnLeft') direction = turnLeft(direction)
    else if (action === 'turnRight') direction = turnRight(direction)
    else if (action === 'move') {
      const key = keyOf(cell)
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

/**
 * The trail while one step is played action by action (owner feedback 2026-11-27, ADR-108): entry i
 * is the trail after the first i actions of the step, starting from the trail `before` it in
 * `world`. The last entry equals the trail after the step.
 */
export function stepTrails(
  before: readonly TrailMark[],
  world: World,
  actions: readonly ActionId[],
): TrailMark[][] {
  return Array.from({ length: actions.length + 1 }, (_, i) => trailOf(world, actions.slice(0, i), before))
}
