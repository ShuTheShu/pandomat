// Layout of the learning path map (ADR-035), computed from the path data alone: main levels zigzag
// between two lanes, optional levels branch off to the third lane beside their main level. Adding
// or removing a level in learn-path.json changes the map without any hand-made graphics.
import type { Chapter } from '../../state/learn-path'

export const PATH_COLUMNS = 3
/** Vertical position of a node's circle within its row (0 = top, 1 = bottom). */
export const NODE_Y = 0.32

export interface NodePlacement {
  readonly levelId: string
  readonly optional: boolean
  /** Number along the main path; undefined for optional levels. */
  readonly number: number | undefined
  readonly row: number
  readonly column: number
}

export interface Connector {
  readonly from: { readonly x: number; readonly y: number }
  readonly to: { readonly x: number; readonly y: number }
  readonly kind: 'main' | 'branch'
}

export interface ChapterLayout {
  readonly chapter: Chapter
  readonly rows: number
  readonly nodes: readonly NodePlacement[]
  readonly connectors: readonly Connector[]
}

const MAIN_LANES = [0, 1] as const
const BRANCH_LANE = 2
const center = (column: number, row: number) => ({ x: column + 0.5, y: row + NODE_Y })

/** Places every chapter; main lanes continue across chapters so the path reads as one way. */
export function layoutPath(path: readonly Chapter[]): ChapterLayout[] {
  let mainIndex = 0
  let number = 0
  return path.map((chapter, chapterIndex) => {
    const nodes: NodePlacement[] = []
    const connectors: Connector[] = []
    let row = -1
    let lastMain: NodePlacement | undefined
    let lastBranch: NodePlacement | undefined
    for (const level of chapter.levels) {
      if (level.optional === true && lastMain !== undefined) {
        const branchRow = lastBranch === undefined ? lastMain.row : lastBranch.row + 1
        const node: NodePlacement = {
          levelId: level.levelId,
          optional: true,
          number: undefined,
          row: branchRow,
          column: BRANCH_LANE,
        }
        const from = lastBranch ?? lastMain
        connectors.push({
          from: center(from.column, from.row),
          to: center(node.column, node.row),
          kind: 'branch',
        })
        nodes.push(node)
        lastBranch = node
        row = Math.max(row, branchRow)
        continue
      }
      row = Math.max(row + 1, lastBranch === undefined ? row + 1 : lastBranch.row + 1)
      number++
      const node: NodePlacement = {
        levelId: level.levelId,
        optional: false,
        number,
        row,
        column: MAIN_LANES[mainIndex % 2] ?? 0,
      }
      mainIndex++
      const to = center(node.column, node.row)
      // The first level of a later chapter continues the way coming in from the chapter above.
      if (lastMain !== undefined || chapterIndex > 0)
        connectors.push({
          from: lastMain === undefined ? { x: to.x, y: 0 } : center(lastMain.column, lastMain.row),
          to,
          kind: 'main',
        })
      nodes.push(node)
      lastMain = node
      lastBranch = undefined
    }
    const rows = row + 1
    // The next main level (first of the next chapter) takes the next lane of the zigzag.
    const nextHasMain = path[chapterIndex + 1]?.levels.some((l) => l.optional !== true) === true
    const nextColumn = nextHasMain ? MAIN_LANES[mainIndex % 2] : undefined
    if (lastMain !== undefined && nextColumn !== undefined) {
      connectors.push({
        from: center(lastMain.column, lastMain.row),
        to: { x: nextColumn + 0.5, y: rows },
        kind: 'main',
      })
    }
    return { chapter, rows, nodes, connectors }
  })
}

/** SVG path between two points (a smooth curve; straight within one row). */
export function connectorPath(c: Connector): string {
  const { from, to } = c
  if (from.y === to.y) return `M ${String(from.x)} ${String(from.y)} L ${String(to.x)} ${String(to.y)}`
  const mid = (from.y + to.y) / 2
  return `M ${String(from.x)} ${String(from.y)} C ${String(from.x)} ${String(mid)} ${String(to.x)} ${String(mid)} ${String(to.x)} ${String(to.y)}`
}
