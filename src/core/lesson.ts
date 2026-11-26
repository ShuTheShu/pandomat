// "Einführung" pages (owner feedback 26.11.2026, PD-016, ADR-046): before a level with new concepts
// or new controls, a page of its own explains them, with small example programs to try. Lessons are
// content; this module holds their shape and the check whether a "Probier es aus" task is done. It
// knows nothing of React or the editor store.
import { stepDone, type GuideCheck } from './guide'
import type { Automaton } from './types'

/** Program views an example can show. */
export type LessonView = 'table' | 'graph'

/**
 * When a task counts as done. Besides the program checks of the guides (PD-013): `renamed` (the
 * state has another name than in the example) and `view` (the example is shown in this view).
 */
export type LessonCheck =
  | Exclude<GuideCheck, { readonly type: 'confirm' } | { readonly type: 'ran' } | { readonly type: 'passed' }>
  | { readonly type: 'renamed'; readonly state: number }
  | { readonly type: 'view'; readonly view: LessonView }

export interface LessonTask {
  /** What to try, e.g. "Gib dem Zustand einen eigenen Namen." */
  readonly text: string
  readonly done: LessonCheck
}

export interface LessonExample {
  readonly automaton: Automaton
  /** Views offered, the first is shown at the start. One view: no switch. */
  readonly views: readonly LessonView[]
}

export interface LessonSection {
  readonly heading: string
  readonly paragraphs: readonly string[]
  /** Glossary terms explained in this section (the rest of the level's terms come first). */
  readonly terms?: readonly string[]
  readonly example?: LessonExample
  readonly task?: LessonTask
}

/** Extra content for the introduction of one level; its terms come from the learning path. */
export interface Lesson {
  readonly levelId: string
  readonly title: string
  readonly lead: string
  readonly sections: readonly LessonSection[]
}

/** True when the example, as the learner changed it, shows what the task asks for. */
export function lessonTaskDone(
  check: LessonCheck,
  current: Automaton,
  original: Automaton,
  view: LessonView,
): boolean {
  switch (check.type) {
    case 'renamed': {
      const before = original.states[check.state]
      const now = current.states.find((s) => s.id === before?.id)
      return before !== undefined && now !== undefined && now.name.trim() !== before.name.trim()
    }
    case 'view':
      return view === check.view
    default:
      return stepDone(check, current, { ran: false, passed: false }, false)
  }
}
