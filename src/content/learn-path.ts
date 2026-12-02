// The learning path of the built-in levels (ADR-035): chapters with main levels and optional
// "Knobel" levels that branch off the main level before them. The path map is drawn from this data
// alone, so adding, moving or removing a level means editing learn-path.json – no graphics.
import type { ActionId } from '../core/types'
import data from './learn-path.json'
import { localizeContent } from './localize'
import { contentOverlay } from './overlays'

export interface PathLevel {
  readonly levelId: string
  /** Optional, harder level that branches off the preceding main level of its chapter. */
  readonly optional?: boolean
  /** Glossary keys introduced in this level ("Neu in diesem Level"). */
  readonly concepts?: readonly string[]
  /** Actions offered from this level on (ADR-049); the first levels offer only what they need. */
  readonly actions?: readonly ActionId[]
}

export interface Chapter {
  readonly id: string
  readonly title: string
  readonly intro: string
  readonly levels: readonly PathLevel[]
}

export const LEARN_PATH: readonly Chapter[] = localizeContent(
  data as { chapters: Chapter[] },
  contentOverlay('learn-path'),
).chapters

export interface PathEntry extends PathLevel {
  readonly chapterId: string
  /** Number of a main level along the path (1, 2, 3 …); optional levels have none. */
  readonly number: number | undefined
  /** For an optional level: the main level it branches off. */
  readonly branchOf: string | undefined
}

/** All levels in path order with numbering and branch points. */
export function pathEntries(path: readonly Chapter[] = LEARN_PATH): PathEntry[] {
  const entries: PathEntry[] = []
  let number = 0
  let lastMain: string | undefined
  for (const chapter of path) {
    for (const level of chapter.levels) {
      if (level.optional === true) {
        entries.push({ ...level, chapterId: chapter.id, number: undefined, branchOf: lastMain })
      } else {
        number++
        lastMain = level.levelId
        entries.push({ ...level, chapterId: chapter.id, number, branchOf: undefined })
      }
    }
  }
  return entries
}

/** The main level that follows a level on the path ("Weiter mit …"); optional levels are skipped. */
export function nextMainLevel(levelId: string, path: readonly Chapter[] = LEARN_PATH): string | undefined {
  const entries = pathEntries(path)
  const index = entries.findIndex((e) => e.levelId === levelId)
  if (index < 0) return undefined
  return entries.slice(index + 1).find((e) => e.optional !== true)?.levelId
}

/** Optional levels that branch off a main level. */
export function branchesOf(levelId: string, path: readonly Chapter[] = LEARN_PATH): string[] {
  return pathEntries(path)
    .filter((e) => e.branchOf === levelId)
    .map((e) => e.levelId)
}

export function pathEntry(levelId: string, path: readonly Chapter[] = LEARN_PATH): PathEntry | undefined {
  return pathEntries(path).find((e) => e.levelId === levelId)
}
