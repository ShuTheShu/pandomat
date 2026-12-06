// "Einführung" pages (owner feedback 26.11.2026, PD-016, ADR-046): before a level with new concepts
// or new controls, a page of its own explains them, with small example programs to try. Lessons are
// content; this module holds their shape and the check whether a "Probier es aus" task is done. It
// knows nothing of React or the editor store.
import { stepDone, type GuideCheck } from './guide'
import { evaluateCriterion } from './level'
import type { ActionId, Automaton, SuccessCriterion, Word, World } from './types'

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
  /** A small world to steer (`play`): every goal holds in the world as the learner left it. */
  | { readonly type: 'world'; readonly all: readonly SuccessCriterion[] }

/** Things of the garden shown with their real pictures (ADR-049). */
export type LessonObject = 'panda' | 'blossom' | 'rock' | 'bonsai'

/** Buttons of direct control that a figure can explain: the actions and the bar below them. */
export type LessonControl = ActionId | 'finish' | 'undo' | 'restart'

/**
 * A picture in a section (ADR-049): things of the garden, buttons, the four directions, the
 * buttons of direct control next to the same actions in a rule (tester feedback 2026-11-27, #3:
 * „Warum habe ich denn keine Knöpfe mehr?“), or the steps of renaming a state.
 */
export type LessonFigure =
  | { readonly kind: 'objects'; readonly objects: readonly LessonObject[] }
  | { readonly kind: 'controls'; readonly controls: readonly LessonControl[] }
  | { readonly kind: 'facing' }
  | { readonly kind: 'buttonsToRule'; readonly actions: readonly ActionId[] }
  /** Renaming a state in three pictures: click the name, type a new one, press Enter. */
  | { readonly kind: 'renameState'; readonly from: string; readonly to: string }
  /** Words as small beds (PD-072): a soil bed per symbol, the flag at the end, then the rock. */
  | { readonly kind: 'beds'; readonly words: readonly Word[] }
  /** One state of an acceptor in the views „Mit Zeichen“ and „Kurz“ side by side (PD-076). */
  | { readonly kind: 'ruleLayouts' }
  /** The rules of one state „Mit Sensoren“ and „Mit Zeichen“ side by side (PD-075, PD-076). */
  | { readonly kind: 'sensorsToSymbol' }
  /** The same language with a trap and with „Nein“, as tables and graph sketches (PD-076). */
  | { readonly kind: 'noInsteadOfTrap' }
  /**
   * The Lauf-Tabelle of a given nondeterministic acceptor and word (PD-079): every run as a row,
   * the states merged into a set in the last row.
   */
  | { readonly kind: 'runTable'; readonly automaton: Automaton; readonly word: Word }
  /**
   * A pattern as tiles (PD-081, stored letters); with a word, the tiles lit at the start and after
   * each symbol, one row each.
   */
  | { readonly kind: 'pattern'; readonly pattern: string; readonly word?: Word }

/** A small world in which the learner steers the panda with the buttons of the level (ADR-049). */
export interface LessonPlay {
  readonly world: World
  readonly actions: readonly ActionId[]
}

export interface LessonTask {
  /** What to try, e.g. "Gib dem Zustand einen eigenen Namen." */
  readonly text: string
  readonly done: LessonCheck
}

export interface LessonExample {
  readonly automaton: Automaton
  /**
   * The small garden in which the panda plays the example over and over (tester feedback 2026-11-27,
   * #10): the example is watched first and changed only on request.
   */
  readonly world: World
  /** The example follows the rule "one action per rule" (PD-011), e.g. to show the split. */
  readonly maxActionsPerRule?: number
  /** Views offered, the first is shown at the start. One view: no switch. */
  readonly views: readonly LessonView[]
}

export interface LessonSection {
  readonly heading: string
  /** The core of the section: one or two short sentences, always shown. */
  readonly paragraphs: readonly string[]
  /** Further explanation behind „Mehr lesen“ (tester feedback 2026-11-27, #11), with the terms. */
  readonly more?: readonly string[]
  /** Glossary terms explained in this section, shown behind „Mehr lesen“ as well. */
  readonly terms?: readonly string[]
  readonly example?: LessonExample
  readonly figure?: LessonFigure
  readonly play?: LessonPlay
  /** Checked on `example` (program) or on `play` (world). */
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
    case 'world':
      return false
    default:
      return stepDone(check, current, { ran: false, passed: false }, false)
  }
}

/** True when the world the learner steered shows every goal of a `world` task. */
export function worldTaskDone(check: LessonCheck, world: World): boolean {
  return check.type === 'world' && check.all.every((c) => evaluateCriterion(c, world, false))
}
