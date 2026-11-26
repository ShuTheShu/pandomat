// "Einführung" (owner feedback 26.11.2026, PD-016, ADR-046): a level of the path that brings new
// concepts or controls gets a page of its own before the puzzle. Its terms come from the path
// ("Neu in diesem Level"), title, lead and sections with examples from lessons.json. The first
// visit of the level goes through the page; afterwards the level opens directly and its task card
// links back to the page.
import { lessonContent } from '../content/lessons'
import { BUILTIN_LEVELS } from '../content/levels'
import type { LessonExample, LessonSection } from '../core/lesson'
import { createWorld } from '../core/world-commands'
import { readFlag, writeFlag } from '../platform/preferences'
import { pathEntries, pathEntry, previousAcceptorStage, sensorsAvailableAt } from './learn-path'
import type { Route } from './navigation'
import { createProgramEditorStore, currentAutomaton, type ProgramEditorState } from './program-editor'
import type { ProgressStatus } from './progress'
import { programEditorStateFrom } from './projects'
import { createSimulationStore } from './simulation'

export interface LessonPageContent {
  readonly levelId: string
  /** Undefined: no text of its own, the page is called "Neu in diesem Level". */
  readonly title: string | undefined
  readonly lead: string | undefined
  /** Terms of the level that no section explains; shown first. */
  readonly terms: readonly string[]
  readonly sections: readonly LessonSection[]
  /** Acceptor levels whose help stage changes (PD-012): the before/after of the stage. */
  readonly stageIntro: boolean
}

/** The help stage of an acceptor level differs from the acceptor level before it on the path. */
function newStage(levelId: string): boolean {
  const stage = BUILTIN_LEVELS.find((l) => l.id === levelId)?.acceptor?.stage
  return stage !== undefined && previousAcceptorStage(levelId) !== stage
}

/** The introduction of a level of the path, or undefined when the level brings nothing new. */
export function lessonFor(levelId: string): LessonPageContent | undefined {
  const entry = pathEntry(levelId)
  if (entry === undefined) return undefined
  const concepts = entry.concepts ?? []
  const content = lessonContent(levelId)
  const stageIntro = newStage(levelId)
  if (concepts.length === 0 && content === undefined && !stageIntro) return undefined
  const sections = content?.sections ?? []
  const explained = new Set(sections.flatMap((s) => s.terms ?? []))
  return {
    levelId,
    title: content?.title,
    lead: content?.lead,
    terms: concepts.filter((c) => !explained.has(c)),
    sections,
    stageIntro,
  }
}

/** Levels of the path that have an introduction, in path order. */
export function levelsWithLesson(): string[] {
  return pathEntries()
    .map((e) => e.levelId)
    .filter((id) => lessonFor(id) !== undefined)
}

const flag = (levelId: string) => `lesson-seen-${levelId}`

/** Stored per profile like the other help flags (PD-014). */
export function lessonSeen(levelId: string): boolean {
  return readFlag(flag(levelId))
}

export function markLessonSeen(levelId: string): void {
  if (!lessonSeen(levelId)) writeFlag(flag(levelId), true)
}

/** "Level neu beginnen": the introduction comes first again. */
export function forgetLessonSeen(levelId: string): void {
  writeFlag(flag(levelId), false)
}

/** "Lernpfad zurücksetzen": every introduction comes first again. */
export function resetLessonsSeen(): void {
  for (const id of levelsWithLesson()) forgetLessonSeen(id)
}

/**
 * Where a link to a level leads (path map, "Weiter mit …"): to its introduction while that was not
 * seen and the level was not started, otherwise to the level itself.
 */
export function levelEntryRoute(levelId: string, status: ProgressStatus): Route {
  return status === 'notStarted' && !lessonSeen(levelId) && lessonFor(levelId) !== undefined
    ? { area: 'lesson', levelId }
    : { area: 'level', levelId, view: 'task' }
}

/**
 * A program of an introduction to try: a real editor of its own, never saved. It offers the sensors
 * the level offers; the simulation only exists because the editor shows the active rule of a run.
 */
export function createLessonExample(example: LessonExample, levelId: string) {
  const sensors = sensorsAvailableAt(levelId)
  const initial: ProgramEditorState = {
    ...programEditorStateFrom({ automaton: example.automaton, layout: {} }),
    ...(sensors === undefined ? {} : { availableSensors: sensors }),
  }
  const program = createProgramEditorStore(initial)
  const simulation = createSimulationStore({
    world: () => createWorld(5, 5),
    automaton: () => currentAutomaton(program.getState()),
  })
  return {
    program,
    simulation,
    /** "Beispiel zurücksetzen". */
    reset: () => {
      program.setState(initial)
    },
  }
}
