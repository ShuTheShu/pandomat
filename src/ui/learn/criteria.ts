// German texts for success criteria (task goals, results, level editor).
import type { SuccessCriterion } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { DIRECTION_KEYS } from '../world-editor/describe'

export const CRITERION_TYPE_LABELS = {
  haltedNormally: 'criterion.type.haltedNormally',
  noBlossomsRemaining: 'criterion.type.noBlossomsRemaining',
  pandaAt: 'criterion.type.pandaAt',
  pandaFacing: 'criterion.type.pandaFacing',
  blossomAt: 'criterion.type.blossomAt',
  bonsaiAt: 'criterion.type.bonsaiAt',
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
    case 'pandaFacing':
      return t('criterion.pandaFacing', { direction: t(DIRECTION_KEYS[c.direction]) })
  }
}
