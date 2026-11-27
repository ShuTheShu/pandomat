// Text alternatives for the canvas (PD-010): cell contents and the object list.
import type { Cell, Direction, World } from '../../core/types'
import { t, type MessageKey } from '../../i18n'

export const DIRECTION_KEYS = {
  north: 'direction.north',
  east: 'direction.east',
  south: 'direction.south',
  west: 'direction.west',
} as const satisfies Record<Direction, MessageKey>

const has = (cells: readonly Cell[], cell: Cell) => cells.some((c) => c.x === cell.x && c.y === cell.y)

/** "Feld (2 | 3): Panda mit Blick nach unten, Bambus" – coordinates 0-based as in files. */
export function describeCell(world: World, cell: Cell): string {
  return t('worldEditor.cellDescription', { x: cell.x, y: cell.y, content: cellContent(world, cell) })
}

/**
 * „Feld 3 von links in Reihe 2 von oben“ (ADR-104): a position for children, counted from 1 and
 * with its starting edge named, instead of file coordinates.
 */
export function cellPosition(cell: Cell): string {
  return t('question.cellPosition', { column: cell.x + 1, row: cell.y + 1 })
}

/** The cell under the cursor while a „Was passiert?“ answer is picked, and whether it is chosen. */
export function describePickCell(world: World, cell: Cell, chosen: Cell | undefined): string {
  const text = `${cellPosition(cell)}: ${cellContent(world, cell)}`
  return chosen?.x === cell.x && chosen.y === cell.y ? `${text}. ${t('question.cellChosen')}` : text
}

function cellContent(world: World, cell: Cell): string {
  const parts: string[] = []
  if (world.panda.x === cell.x && world.panda.y === cell.y) {
    parts.push(t('worldEditor.content.panda', { direction: t(DIRECTION_KEYS[world.panda.direction]) }))
  }
  if (has(world.rocks, cell)) parts.push(t('worldEditor.content.rock'))
  if (has(world.bonsais, cell)) parts.push(t('worldEditor.content.bonsai'))
  const blossom = world.blossoms.find((b) => b.x === cell.x && b.y === cell.y)
  if (blossom !== undefined)
    parts.push(
      t(blossom.kind === 'white' ? 'worldEditor.content.whiteBlossom' : 'worldEditor.content.blossom'),
    )
  return parts.length === 0 ? t('worldEditor.cellEmpty') : parts.join(', ')
}

/** Sorted "(x | y)" list for the object overview. */
export function cellList(cells: readonly Cell[]): string {
  return [...cells]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((c) => `(${String(c.x)} | ${String(c.y)})`)
    .join(', ')
}
