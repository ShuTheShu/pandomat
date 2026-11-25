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

export function criterionText(c: SuccessCriterion): string {
  switch (c.type) {
    case 'haltedNormally':
      return t('criterion.haltedNormally')
    case 'noBlossomsRemaining':
      return t('criterion.noBlossomsRemaining')
    case 'pandaAt':
      return t('criterion.pandaAt', { x: c.x, y: c.y })
    case 'blossomAt':
      return t('criterion.blossomAt', { x: c.x, y: c.y })
    case 'bonsaiAt':
      return t('criterion.bonsaiAt', { x: c.x, y: c.y })
    case 'pandaFacing':
      return t('criterion.pandaFacing', { direction: t(DIRECTION_KEYS[c.direction]) })
  }
}
