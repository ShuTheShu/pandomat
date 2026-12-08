// The learning path of the built-in levels (ADR-035): chapters with main levels and optional
// "Knobel" levels that branch off the main level before them. The path map is drawn from this data
// alone, so adding, moving or removing a level means editing learn-path.json – no graphics.
// The chapters form two paths (PD-078, ADR-134): „Panda-Programme“ and „Panda-Profi“. Each path
// numbers its levels and chapters from 1; the rules that read the path in order (sensors, actions,
// views) still read every chapter, so path 2 knows everything path 1 introduced.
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

/** „Das kannst du jetzt“ (PD-090): what a chapter taught, in two sentences and a small example. */
export interface ChapterRecap {
  readonly text: string
  readonly example: string
}

export interface Chapter {
  readonly id: string
  readonly title: string
  readonly intro: string
  readonly levels: readonly PathLevel[]
  readonly recap?: ChapterRecap
}

/** One of the learning paths (PD-078): a run of chapters with its own numbering and its own end. */
export interface LearnPath {
  readonly id: string
  /** „Panda-Programme“, „Panda-Profi“. */
  readonly title: string
  /**
   * How hard the path is (PD-080): 1 „Einstieg“, 2 „Fortgeschritten“, 3 „Meisterklasse“. The path card
   * shows it as bamboo stalks; a „Meisterklasse“ path also gets an honest note and a one-time notice.
   */
  readonly difficulty: Difficulty
  /** One sentence on the path card. */
  readonly intro: string
  /** The celebration when every main level of the path is completed. */
  readonly done: { readonly title: string; readonly text: string }
  readonly chapters: readonly Chapter[]
}

/** The difficulty of a path (PD-080). */
export type Difficulty = 1 | 2 | 3

interface PathData {
  readonly id: string
  readonly title: string
  readonly difficulty: Difficulty
  readonly intro: string
  readonly done: { readonly title: string; readonly text: string }
  readonly chapters: readonly string[]
}

const content = localizeContent(
  data as { paths: PathData[]; chapters: Chapter[] },
  contentOverlay('learn-path'),
)

/** Every chapter of every path, in order: the rules that read the path in order use this. */
export const LEARN_PATH: readonly Chapter[] = content.chapters

/**
 * The paths with their chapters. The paths take the chapters in order, each exactly once – a
 * content error otherwise, so a broken file fails on load instead of losing levels from the map.
 */
export function buildPaths(paths: readonly PathData[], chapters: readonly Chapter[]): LearnPath[] {
  const ids = paths.flatMap((p) => p.chapters)
  if (ids.join() !== chapters.map((c) => c.id).join())
    throw new Error('learn-path.json: the paths must take every chapter in order, each exactly once')
  return paths.map((p) => ({
    ...p,
    chapters: p.chapters.flatMap((id) => chapters.filter((c) => c.id === id)),
  }))
}

export const LEARN_PATHS: readonly LearnPath[] = buildPaths(content.paths, content.chapters)

export interface PathEntry extends PathLevel {
  readonly chapterId: string
  /** The path the level belongs to (PD-078). */
  readonly pathId: string
  /** Number of the path (1, 2 …). */
  readonly pathNumber: number
  /** Number of the chapter within its path (1, 2, 3 …). */
  readonly chapterNumber: number
  /** Number of a main level within its path (1, 2, 3 …); optional levels have none. */
  readonly number: number | undefined
  /** For an optional level: the main level it branches off. */
  readonly branchOf: string | undefined
}

/** All levels of every path in order, numbered within their path, with branch points. */
export function pathEntries(paths: readonly LearnPath[] = LEARN_PATHS): PathEntry[] {
  const entries: PathEntry[] = []
  paths.forEach((path, pathIndex) => {
    let number = 0
    let lastMain: string | undefined
    path.chapters.forEach((chapter, chapterIndex) => {
      const where = {
        chapterId: chapter.id,
        pathId: path.id,
        pathNumber: pathIndex + 1,
        chapterNumber: chapterIndex + 1,
      }
      for (const level of chapter.levels) {
        if (level.optional === true) {
          entries.push({ ...level, ...where, number: undefined, branchOf: lastMain })
        } else {
          number++
          lastMain = level.levelId
          entries.push({ ...level, ...where, number, branchOf: undefined })
        }
      }
    })
  })
  return entries
}

/**
 * The main level that follows a level within its path ("Weiter mit …"); optional levels are
 * skipped. Undefined after the last main level of a path: a path ends there (PD-078).
 */
export function nextMainLevel(
  levelId: string,
  paths: readonly LearnPath[] = LEARN_PATHS,
): string | undefined {
  const entries = pathEntries(paths)
  const index = entries.findIndex((e) => e.levelId === levelId)
  const entry = entries[index]
  if (entry === undefined) return undefined
  return entries.slice(index + 1).find((e) => e.optional !== true && e.pathId === entry.pathId)?.levelId
}

/**
 * „Das kannst du jetzt“ (PD-090): the recap of the chapter whose last main level this is. Undefined
 * for every other level and for chapters without a recap.
 */
export function chapterRecapAt(
  levelId: string,
  paths: readonly LearnPath[] = LEARN_PATHS,
): { readonly chapter: Chapter; readonly recap: ChapterRecap } | undefined {
  for (const chapter of paths.flatMap((p) => p.chapters)) {
    const last = chapter.levels.filter((l) => l.optional !== true).at(-1)
    if (last?.levelId === levelId && chapter.recap !== undefined) return { chapter, recap: chapter.recap }
  }
  return undefined
}

/** Optional levels that branch off a main level. */
export function branchesOf(levelId: string, paths: readonly LearnPath[] = LEARN_PATHS): string[] {
  return pathEntries(paths)
    .filter((e) => e.branchOf === levelId)
    .map((e) => e.levelId)
}

export function pathEntry(levelId: string, paths: readonly LearnPath[] = LEARN_PATHS): PathEntry | undefined {
  return pathEntries(paths).find((e) => e.levelId === levelId)
}

/** The path a level belongs to; undefined for levels off the path (own levels, copies). */
export function pathOf(levelId: string, paths: readonly LearnPath[] = LEARN_PATHS): LearnPath | undefined {
  const entry = pathEntry(levelId, paths)
  return entry === undefined ? undefined : paths.find((p) => p.id === entry.pathId)
}

/** Level ids of a path in order; `main` leaves out the optional ("Knobel") levels. */
export function levelsOfPath(path: LearnPath, main = false): string[] {
  return path.chapters
    .flatMap((c) => c.levels)
    .filter((l) => !main || l.optional !== true)
    .map((l) => l.levelId)
}
