// Introductions before levels with new concepts or controls (PD-016, ADR-046). The terms come from
// learn-path.json ("concepts"); lessons.json adds a title, a lead and sections with examples.
import type { Lesson } from '../core/lesson'
import data from './lessons.json'
import { localizeContent } from './localize'
import { contentOverlay } from './overlays'

export const LESSONS: readonly Lesson[] = localizeContent(
  data as { lessons: Lesson[] },
  contentOverlay('lessons'),
).lessons

export function lessonContent(levelId: string): Lesson | undefined {
  return LESSONS.find((l) => l.levelId === levelId)
}
