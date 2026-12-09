// German texts for success criteria (task goals, results, level editor).
import type { ActionErrorCode } from '../../core/actions'
import type { Diagnostic } from '../../core/diagnostics'
import type { Cell, SuccessCriterion } from '../../core/types'
import { t, tPlural, type MessageKey } from '../../i18n'
import { DIRECTION_KEYS } from '../world-editor/describe'

export const CRITERION_TYPE_LABELS = {
  haltedNormally: 'criterion.type.haltedNormally',
  noBlossomsRemaining: 'criterion.type.noBlossomsRemaining',
  pandaAt: 'criterion.type.pandaAt',
  pandaFacing: 'criterion.type.pandaFacing',
  blossomAt: 'criterion.type.blossomAt',
  bonsaiAt: 'criterion.type.bonsaiAt',
  noBlossomAt: 'criterion.type.noBlossomAt',
} as const satisfies Record<SuccessCriterion['type'], MessageKey>

const KIND_KEYS = { pink: 'criterion.kind.pink', white: 'criterion.kind.white' } as const

export function criterionText(c: SuccessCriterion): string {
  switch (c.type) {
    case 'haltedNormally':
      return t('criterion.haltedNormally')
    case 'noBlossomsRemaining':
      return c.kind === undefined
        ? t('criterion.noBlossomsRemaining')
        : t('criterion.noBlossomsOfKind', { kind: t(KIND_KEYS[c.kind]) })
    case 'pandaAt':
      return t('criterion.pandaAt', { x: c.x, y: c.y })
    case 'blossomAt':
      return c.kind === undefined
        ? t('criterion.blossomAt', { x: c.x, y: c.y })
        : t('criterion.blossomOfKindAt', { x: c.x, y: c.y, kind: t(KIND_KEYS[c.kind]) })
    case 'bonsaiAt':
      return t('criterion.bonsaiAt', { x: c.x, y: c.y })
    case 'noBlossomAt':
      return t('criterion.noBlossomAt', { x: c.x, y: c.y })
    case 'pandaFacing':
      return t('criterion.pandaFacing', { direction: t(DIRECTION_KEYS[c.direction]) })
  }
}

type PositionCriterion = Extract<SuccessCriterion, { readonly x: number }>

function isPosition(c: SuccessCriterion): c is PositionCriterion {
  return c.type === 'pandaAt' || c.type === 'blossomAt' || c.type === 'bonsaiAt' || c.type === 'noBlossomAt'
}

/**
 * A goal or error in words relative to what the child sees; `where` (coordinates) only for screen
 * readers (PD-055).
 */
export interface PlacedText {
  readonly text: string
  readonly where?: string
}

function whereOf(cells: readonly Cell[]): string {
  const list = cells.map((c) => t('goal.cell', { x: c.x, y: c.y })).join(', ')
  return tPlural('goal.where', cells.length, { cells: list })
}

/**
 * Text of one group of unmet position goals of the same type (and kind), with its cells: the garden
 * marks no goal cells (PD-055), so the coordinates stay visible here.
 */
function positionText(c: PositionCriterion, cells: readonly Cell[], total: number): string {
  const list = cells.map((cell) => t('goal.field', { x: cell.x, y: cell.y })).join(', ')
  const failed = cells.length
  switch (c.type) {
    case 'pandaAt':
      return t('goal.pandaAt', { cells: list })
    case 'bonsaiAt':
      return total === 1
        ? t('goal.bonsaiAt.single', { cells: list })
        : tPlural('goal.bonsaiAt.some', failed, { cells: list })
    case 'noBlossomAt':
      return total === 1
        ? t('goal.noBlossomAt.single', { cells: list })
        : tPlural('goal.noBlossomAt.some', failed, { cells: list })
    case 'blossomAt':
      if (c.kind === undefined)
        return total === 1
          ? t('goal.blossomAt.single', { cells: list })
          : tPlural('goal.blossomAt.some', failed, { cells: list })
      return total === 1
        ? t('goal.blossomOfKindAt.single', { kind: t(KIND_KEYS[c.kind]), cells: list })
        : tPlural('goal.blossomOfKindAt.some', failed, { kind: t(KIND_KEYS[c.kind]), cells: list })
  }
}

/**
 * Unmet goals as the child sees them (PD-055): position goals of one type and kind share one line
 * that counts them, the other goals keep their usual text.
 */
export function unmetGoalTexts(
  failed: readonly SuccessCriterion[],
  all: readonly SuccessCriterion[],
): PlacedText[] {
  const groupOf = (c: PositionCriterion) => `${c.type}-${c.type === 'blossomAt' ? (c.kind ?? '') : ''}`
  const lines: PlacedText[] = []
  const done = new Set<string>()
  for (const c of failed) {
    if (!isPosition(c)) {
      lines.push({ text: criterionText(c) })
      continue
    }
    const group = groupOf(c)
    if (done.has(group)) continue
    done.add(group)
    const same = failed.filter((x): x is PositionCriterion => isPosition(x) && groupOf(x) === group)
    const total = all.filter((x) => isPosition(x) && groupOf(x) === group).length
    lines.push({ text: positionText(c, same, total) })
  }
  return lines
}

const NEAR_KEYS = {
  BLOCKED_BY_ROCK: 'goal.near.BLOCKED_BY_ROCK',
  CANNOT_PUSH_BONSAI: 'goal.near.CANNOT_PUSH_BONSAI',
  NO_BLOSSOM_HERE: 'goal.near.NO_BLOSSOM_HERE',
  BLOSSOM_ALREADY_PRESENT: 'goal.near.BLOSSOM_ALREADY_PRESENT',
} as const satisfies Record<ActionErrorCode, MessageKey>

const isActionError = (code: string): code is ActionErrorCode => code in NEAR_KEYS

/**
 * A failed action in words relative to the panda („Vor dem Panda liegt ein Felsen.“); the cell
 * only for screen readers. `at` says when it happened. Undefined for other diagnostics.
 */
export function actionErrorText(d: Diagnostic, at: string | undefined): PlacedText | undefined {
  if (!isActionError(d.code)) return undefined
  const near = t(NEAR_KEYS[d.code])
  const { x, y } = d.params
  return {
    text: at === undefined ? near : `${at}: ${near}`,
    ...(typeof x === 'number' && typeof y === 'number' ? { where: whereOf([{ x, y }]) } : {}),
  }
}
