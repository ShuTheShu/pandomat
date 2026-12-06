// Path difficulty (PD-080): the notice on the hardest path („Meisterklasse“) is shown until the learner
// chooses „Trotzdem anschauen“, once per profile; "Lernpfad zurücksetzen" shows it again (PD-065).
import { readFlag, writeFlag } from '../platform/preferences'
import { LEARN_PATHS } from './learn-path'

const flagOf = (pathId: string): string => `path-notice-seen-${pathId}`

export function pathNoticeSeen(pathId: string): boolean {
  return readFlag(flagOf(pathId))
}

export function markPathNoticeSeen(pathId: string): void {
  writeFlag(flagOf(pathId), true)
}

/** "Lernpfad zurücksetzen": every path shows its notice again. */
export function resetPathNoticesSeen(): void {
  for (const path of LEARN_PATHS) writeFlag(flagOf(path.id), false)
}
