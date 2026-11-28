// The suggested next station of the learning path (ADR-048): used by the path map (the waiting
// panda) and by the start page („Weiterspielen“, PD-058). One rule for both places.
import type { Level } from '../../core/types'
import { LEARN_PATH, pathEntries } from '../../state/learn-path'
import { lessonFor, lessonSeen } from '../../state/lessons'
import { statusOf, type ProgressState } from '../../state/progress'

export interface Suggestion {
  /** The introduction before the level, or the level itself. */
  readonly kind: 'lesson' | 'level'
  readonly level: Level
  /** Number of the level along the main path (1, 2, 3 …). */
  readonly number: number | undefined
  /** Number of its chapter (1, 2, 3 …). */
  readonly chapter: number
  /** Key of the station on the map: `kind:levelId`. */
  readonly key: string
}

/**
 * The first main level not completed yet – or its introduction while that is unread and the level
 * not started. Undefined once every main level is completed.
 */
export function suggestion(levels: readonly Level[], progress: ProgressState): Suggestion | undefined {
  const entry = pathEntries()
    .filter((e) => e.optional !== true)
    .find((e) => {
      const level = levels.find((l) => l.id === e.levelId)
      return level !== undefined && statusOf(progress, level.id, level.revision) !== 'completed'
    })
  const level = entry === undefined ? undefined : levels.find((l) => l.id === entry.levelId)
  if (entry === undefined || level === undefined) return undefined
  const unread =
    lessonFor(level.id) !== undefined &&
    !lessonSeen(level.id) &&
    statusOf(progress, level.id, level.revision) === 'notStarted'
  const kind = unread ? 'lesson' : 'level'
  return {
    kind,
    level,
    number: entry.number,
    chapter: LEARN_PATH.findIndex((c) => c.id === entry.chapterId) + 1,
    key: `${kind}:${level.id}`,
  }
}

/** Whether the learner has done anything on the path yet (a new child sees „Los geht's“). */
export function hasStarted(progress: ProgressState): boolean {
  return Object.keys(progress.entries).length > 0
}
