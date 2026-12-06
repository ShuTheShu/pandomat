// The suggested next station of the learning path (ADR-048): used by the path map (the waiting
// panda) and by the start page („Weiterspielen“, PD-058). One rule for both places. With two paths
// (PD-078) the rule stays the same: the first open main level of path 1, once path 1 is done the
// first open main level of path 2 – a learner who tries path 2 early is still led back to path 1.
import type { Level } from '../../core/types'
import { LEARN_PATHS, levelsOfPath, pathEntries, type LearnPath } from '../../state/learn-path'
import { lessonFor, lessonSeen } from '../../state/lessons'
import { statusOf, type ProgressState } from '../../state/progress'

export interface Suggestion {
  /** The introduction before the level, or the level itself. */
  readonly kind: 'lesson' | 'level'
  readonly level: Level
  /** Number of the level within its path (1, 2, 3 …). */
  readonly number: number | undefined
  /** The path of the level (PD-078) and its number (1, 2 …). */
  readonly path: LearnPath
  readonly pathNumber: number
  /** Number of its chapter within the path (1, 2, 3 …). */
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
  const path = LEARN_PATHS.find((p) => p.id === entry?.pathId)
  if (entry === undefined || level === undefined || path === undefined) return undefined
  const unread =
    lessonFor(level.id) !== undefined &&
    !lessonSeen(level.id) &&
    statusOf(progress, level.id, level.revision) === 'notStarted'
  const kind = unread ? 'lesson' : 'level'
  return {
    kind,
    level,
    number: entry.number,
    path,
    pathNumber: entry.pathNumber,
    chapter: entry.chapterNumber,
    key: `${kind}:${level.id}`,
  }
}

/** Whether the learner has done anything on the path yet (a new child sees „Los geht's“). */
export function hasStarted(progress: ProgressState): boolean {
  return Object.keys(progress.entries).length > 0
}

/** Where a learner stands on one path (PD-078): the path cards, the start page, the dialog. */
export interface PathProgress {
  readonly path: LearnPath
  /** 1, 2 … */
  readonly number: number
  /** Completed levels of the path, „Knobel“ levels included, of all its levels. */
  readonly done: number
  readonly total: number
  /** Every main level is completed: the path is „Geschafft ✓“. */
  readonly complete: boolean
  /** At least one level of the path has been started. */
  readonly started: boolean
}

export function pathProgress(levels: readonly Level[], progress: ProgressState): PathProgress[] {
  return LEARN_PATHS.map((path, index) => {
    const status = (id: string) => {
      const level = levels.find((l) => l.id === id)
      return level === undefined ? undefined : statusOf(progress, id, level.revision)
    }
    const all = levelsOfPath(path).filter((id) => status(id) !== undefined)
    const main = levelsOfPath(path, true).filter((id) => status(id) !== undefined)
    return {
      path,
      number: index + 1,
      done: all.filter((id) => status(id) === 'completed').length,
      total: all.length,
      complete: main.length > 0 && main.every((id) => status(id) === 'completed'),
      started: all.some((id) => status(id) !== 'notStarted'),
    }
  })
}
