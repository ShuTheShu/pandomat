// Introductions before levels with new concepts or controls (PD-016, ADR-046). The terms come from
// learn-path.json ("concepts"); lessons.json adds a title, a lead and sections with examples.
import type { Lesson } from '../core/lesson'
import data from './lessons.json'

export const LESSONS: readonly Lesson[] = (data as { lessons: Lesson[] }).lessons

export function lessonContent(levelId: string): Lesson | undefined {
  return LESSONS.find((l) => l.levelId === levelId)
}
