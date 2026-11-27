// Layout of the learning path map (ADR-035), computed from the path data alone: main levels zigzag
// between two lanes, optional levels branch off to the third lane beside their main level. Adding
// or removing a level in learn-path.json changes the map without any hand-made graphics. An
// introduction (ADR-046) is a station of its own on the way, right before its level (ADR-048).
import type { Chapter } from '../../state/learn-path'

export const PATH_COLUMNS = 3
/** Vertical position of a node's circle within its row (0 = top, 1 = bottom). */
export const NODE_Y = 0.32

export interface NodePlacement {
  /** A level, or the introduction before the level `levelId` (book station, ADR-048). */
  readonly kind: 'level' | 'lesson'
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
  /** Levels at both ends (undefined where the way enters or leaves the chapter). */
  readonly fromLevelId?: string | undefined
  readonly toLevelId?: string | undefined
}

/** Garden decoration beside the way (ADR-038, PD-044): purely visual, placed on free cells. */
export interface Decoration {
  readonly row: number
  readonly column: number
  readonly kind: DecorationKind
  /** Where in its cell, so the plants do not stand in one straight line. */
  readonly align: 'start' | 'center' | 'end'
}

export interface ChapterLayout {
  readonly chapter: Chapter
  readonly rows: number
  readonly nodes: readonly NodePlacement[]
  readonly connectors: readonly Connector[]
  readonly decorations: readonly Decoration[]
  /** Larger scenery in the margins left (column -1) and right (column PATH_COLUMNS) of the way. */
  readonly margins: readonly Decoration[]
}

/** Order of the scenery along the way: plants alternate with the quieter things (PD-044). */
export const DECORATION_KINDS = ['bush', 'lantern', 'flower', 'stones', 'bamboo', 'pond', 'cherry'] as const
export type DecorationKind = (typeof DECORATION_KINDS)[number]
const ALIGNS = ['center', 'end', 'start'] as const

/** Small things for the left lane: lower and narrower than the plants on the right. */
const SMALL_KINDS = ['flower', 'stones', 'lantern', 'bamboo'] as const

/**
 * One decoration in the side lane of every row that the way does not use there (no branch), and a
 * small one in the left lane of every row whose station stands in the middle lane: the way leaves
 * that cell free between its curves (PD-044). The kind rotates deterministically, so the map looks
 * the same on every device.
 */
function decorate(nodes: readonly NodePlacement[], rows: number, chapterIndex: number): Decoration[] {
  const used = new Set(nodes.filter((n) => n.column === BRANCH_LANE).map((n) => n.row))
  const middle = new Set(nodes.filter((n) => !n.optional && n.column === MAIN_LANES[1]).map((n) => n.row))
  const result: Decoration[] = []
  for (let row = 0; row < rows; row++) {
    if (middle.has(row)) {
      const kind = SMALL_KINDS[(row + chapterIndex) % SMALL_KINDS.length] ?? 'flower'
      result.push({ row, column: MAIN_LANES[0], kind, align: 'start' })
    }
    if (used.has(row)) continue
    // Each chapter starts elsewhere in the order, so neighbouring chapters do not repeat.
    const kind = DECORATION_KINDS[(row + chapterIndex * 3) % DECORATION_KINDS.length] ?? 'bush'
    const align = ALIGNS[row % ALIGNS.length] ?? 'center'
    result.push({ row, column: BRANCH_LANE, kind, align })
  }
  return result
}

/** Order of the scenery in the margins: the larger things first. */
const MARGIN_KINDS = ['cherry', 'bush', 'lantern', 'pond', 'bamboo', 'flower', 'stones'] as const

/**
 * Scenery in the margins beside the way, shown on wide screens only (PD-044): one thing per row,
 * alternating between left and right, so each side gets one every second row.
 */
function decorateMargins(rows: number, chapterIndex: number): Decoration[] {
  const result: Decoration[] = []
  for (let row = 0; row < rows; row++) {
    const left = (row + chapterIndex) % 2 === 0
    const kind = MARGIN_KINDS[(row + chapterIndex * 2) % MARGIN_KINDS.length] ?? 'cherry'
    const align = ALIGNS[(row + 1) % ALIGNS.length] ?? 'center'
    result.push({ row, column: left ? -1 : PATH_COLUMNS, kind, align })
  }
  return result
}

const MAIN_LANES = [0, 1] as const
const BRANCH_LANE = 2
const center = (column: number, row: number) => ({ x: column + 0.5, y: row + NODE_Y })

/**
 * Places every chapter; main lanes continue across chapters so the path reads as one way. Levels in
 * `lessons` get their introduction as a station right before them, on the same way.
 */
export function layoutPath(
  path: readonly Chapter[],
  lessons: ReadonlySet<string> = new Set(),
): ChapterLayout[] {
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
        let branchRow = lastBranch === undefined ? lastMain.row : lastBranch.row + 1
        let from: NodePlacement = lastBranch ?? lastMain
        if (lessons.has(level.levelId)) {
          const book: NodePlacement = {
            kind: 'lesson',
            levelId: level.levelId,
            optional: true,
            number: undefined,
            row: branchRow,
            column: BRANCH_LANE,
          }
          connectors.push({
            from: center(from.column, from.row),
            to: center(book.column, book.row),
            kind: 'branch',
            fromLevelId: from.kind === 'level' ? from.levelId : undefined,
            toLevelId: level.levelId,
          })
          nodes.push(book)
          from = book
          branchRow++
        }
        const node: NodePlacement = {
          kind: 'level',
          levelId: level.levelId,
          optional: true,
          number: undefined,
          row: branchRow,
          column: BRANCH_LANE,
        }
        connectors.push({
          from: center(from.column, from.row),
          to: center(node.column, node.row),
          kind: 'branch',
          fromLevelId: from.kind === 'level' ? from.levelId : undefined,
          toLevelId: node.levelId,
        })
        nodes.push(node)
        lastBranch = node
        row = Math.max(row, branchRow)
        continue
      }
      row = Math.max(row + 1, lastBranch === undefined ? row + 1 : lastBranch.row + 1)
      if (lessons.has(level.levelId)) {
        const book: NodePlacement = {
          kind: 'lesson',
          levelId: level.levelId,
          optional: false,
          number: undefined,
          row,
          column: MAIN_LANES[mainIndex % 2] ?? 0,
        }
        mainIndex++
        const to = center(book.column, book.row)
        if (lastMain !== undefined || chapterIndex > 0)
          connectors.push({
            from: lastMain === undefined ? { x: to.x, y: 0 } : center(lastMain.column, lastMain.row),
            to,
            kind: 'main',
            fromLevelId: lastMain?.levelId,
            toLevelId: level.levelId,
          })
        nodes.push(book)
        // The level follows on the next row; the way into it is walked once the level is started.
        lastMain = book
        row++
      }
      number++
      const node: NodePlacement = {
        kind: 'level',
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
          fromLevelId: lastMain?.kind === 'level' ? lastMain.levelId : undefined,
          toLevelId: node.levelId,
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
        fromLevelId: lastMain.levelId,
      })
    }
    return {
      chapter,
      rows,
      nodes,
      connectors,
      decorations: decorate(nodes, rows, chapterIndex),
      margins: decorateMargins(rows, chapterIndex),
    }
  })
}

/** SVG path between two points (a smooth curve; straight within one row). */
export function connectorPath(c: Connector): string {
  const { from, to } = c
  if (from.y === to.y) return `M ${String(from.x)} ${String(from.y)} L ${String(to.x)} ${String(to.y)}`
  const mid = (from.y + to.y) / 2
  return `M ${String(from.x)} ${String(from.y)} C ${String(from.x)} ${String(mid)} ${String(to.x)} ${String(mid)} ${String(to.x)} ${String(to.y)}`
}
