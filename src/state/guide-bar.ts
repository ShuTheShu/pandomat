// Slim guide (PD-060): the one-line explanation of the slim guide bar is shown once per profile.
import { readFlag, writeFlag } from '../platform/preferences'

const GUIDE_BAR_INTRO_FLAG = 'guide-bar-intro-seen'

export function guideBarIntroSeen(): boolean {
  return readFlag(GUIDE_BAR_INTRO_FLAG)
}

export function markGuideBarIntroSeen(): void {
  writeFlag(GUIDE_BAR_INTRO_FLAG, true)
}
