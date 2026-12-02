// "Was muss ich nochmal tun?" (PD-017, ADR-047): the task of every built-in level once more in other,
// simpler words. Own levels have none; the help then shows their task text.
import data from './task-retell.json'
import { localizeContent } from './localize'
import { contentOverlay } from './overlays'

const RETELL: Readonly<Record<string, string>> = localizeContent(
  data as { retell: Record<string, string> },
  contentOverlay('task-retell'),
).retell

export function taskRetell(levelId: string): string | undefined {
  return RETELL[levelId]
}

export const TASK_RETELLS: Readonly<Record<string, string>> = RETELL
