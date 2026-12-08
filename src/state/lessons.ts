// "Einführung" (owner feedback 26.11.2026, PD-016, ADR-046): a level of the path that brings new
// concepts or controls gets a page of its own before the puzzle. Its terms come from the path
// ("Neu in diesem Level"), title, lead and sections with examples from lessons.json. The first
// visit of the level goes through the page; afterwards the level opens directly and its task card
// links back to the page.
import { lessonContent } from '../content/lessons'
import { BUILTIN_LEVELS } from '../content/levels'
import type { LessonExample, LessonPlay, LessonSection } from '../core/lesson'
import { createAutomaton } from '../core/automaton-commands'
import { trapOfStage } from '../core/acceptor'
import { judgesByHand, showsPattern } from '../core/types'
import { readFlag, writeFlag } from '../platform/preferences'
import { t } from '../i18n'
import {
  glossaryTerm,
  LEARN_PATH,
  pathEntries,
  pathEntry,
  newViewAt,
  previousAcceptorTrap,
  showsLevelRule,
  sensorsAvailableAt,
  type Chapter,
  type PathEntry,
} from './learn-path'
import type { Route } from './navigation'
import { createProgramEditorStore, currentAutomaton, type ProgramEditorState } from './program-editor'
import type { ProgressStatus } from './progress'
import { programEditorStateFrom } from './projects'
import { createSimulationStore } from './simulation'

export interface LessonPageContent {
  readonly levelId: string
  /** From lessons.json, otherwise "Neu: ‹terms›" or, for a new level rule only, "Neu in diesem Level". */
  readonly title: string
  readonly lead: string | undefined
  /** Terms of the level that no section explains; shown first. */
  readonly terms: readonly string[]
  readonly sections: readonly LessonSection[]
  /** Acceptor levels that bring a new view or another level rule (PD-076): „Neu in diesem Level“. */
  readonly acceptorNews: boolean
}

/**
 * An acceptor level of the path brings news (PD-076): it introduces a view of the rules, or its
 * level rule differs from the acceptor level before it (L39 „Ohne Falle“, L43 „Mit Falle“ again).
 */
export function hasAcceptorNews(levelId: string): boolean {
  const level = BUILTIN_LEVELS.find((l) => l.id === levelId)
  if (level?.acceptor === undefined || judgesByHand(level) || showsPattern(level)) return false
  const previous = previousAcceptorTrap(levelId)
  return (
    newViewAt(levelId) !== undefined ||
    (showsLevelRule(level) && previous !== undefined && previous !== trapOfStage(level.acceptor.stage))
  )
}

/** The introduction of a level of the path, or undefined when the level brings nothing new. */
export function lessonFor(levelId: string): LessonPageContent | undefined {
  const entry = pathEntry(levelId)
  if (entry === undefined) return undefined
  const concepts = entry.concepts ?? []
  const content = lessonContent(levelId)
  const acceptorNews = hasAcceptorNews(levelId)
  if (concepts.length === 0 && content === undefined && !acceptorNews) return undefined
  const sections = content?.sections ?? []
  const explained = new Set(sections.flatMap((s) => s.terms ?? []))
  const names = concepts.map((c) => glossaryTerm(c)?.term ?? c)
  const title =
    content?.title ??
    (names.length > 0 ? t('lesson.newTerms', { terms: names.join(', ') }) : t('lesson.newStage'))
  return {
    levelId,
    title,
    lead: content?.lead,
    terms: concepts.filter((c) => !explained.has(c)),
    sections,
    acceptorNews,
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

/** Steps an example plays before it starts again (examples that never stop, ADR-113). */
export const EXAMPLE_MAX_STEPS = 12
/** Pause after a run of an example before it plays again, so the end can be seen. */
export const EXAMPLE_PAUSE_MS = 2500
/** Pause after the learner changed the example before the new program plays. */
export const EXAMPLE_CHANGE_MS = 600

const FINAL_STATUSES: ReadonlySet<string> = new Set(['haltedNormally', 'error', 'stepLimitExceeded'])

/**
 * A program of an introduction (tester feedback 2026-11-27, #10; ADR-113): the panda plays it slowly
 * and over and over in a small garden, and the table marks the rule in use. It is read-only until
 * „Selbst ausprobieren“ (try it yourself); then every change plays at once. Never saved. The editor
 * offers the sensors the level offers.
 */
export function createLessonExample(example: LessonExample, levelId: string) {
  const sensors = sensorsAvailableAt(levelId)
  const initial: ProgramEditorState = {
    ...programEditorStateFrom({ automaton: example.automaton, layout: {} }),
    ...(sensors === undefined ? {} : { availableSensors: sensors }),
    ...(example.maxActionsPerRule === undefined
      ? {}
      : { rules: { maxActionsPerRule: example.maxActionsPerRule } }),
    readOnly: true,
  }
  const program = createProgramEditorStore(initial)
  const simulation = createSimulationStore({
    world: () => example.world,
    automaton: () => currentAutomaton(program.getState()),
    maxSteps: () => EXAMPLE_MAX_STEPS,
  })
  let editing = false
  return {
    program,
    simulation,
    /** „Selbst ausprobieren“: the program becomes editable. */
    tryIt: () => {
      editing = true
      program.setState({ readOnly: false })
    },
    /** "Beispiel zurücksetzen": the program of the introduction again, still editable. */
    reset: () => {
      program.setState({ ...initial, readOnly: !editing })
    },
    /**
     * Plays the example slowly, again and again: after a pause at the end of each run, and soon after
     * every change of the program. Returns the function that pauses it. `onRound` is called before
     * each new run after the pause (the graph example switches its view there).
     */
    loop: (onRound?: () => void): (() => void) => {
      const sim = () => simulation.getState()
      let timer: ReturnType<typeof setTimeout> | undefined
      const again = (ms: number, round = false) => {
        clearTimeout(timer)
        timer = setTimeout(() => {
          if (round) onRound?.()
          sim().reset()
          sim().play()
        }, ms)
      }
      sim().setSpeed('slow')
      const status = sim().run?.snapshot.status
      if (status === 'paused') sim().play()
      else if (status === undefined || FINAL_STATUSES.has(status)) again(0)
      let shown = currentAutomaton(program.getState())
      const offProgram = program.subscribe((s) => {
        const automaton = currentAutomaton(s)
        if (automaton === shown) return
        shown = automaton
        sim().reset()
        again(EXAMPLE_CHANGE_MS)
      })
      const offSimulation = simulation.subscribe((s, before) => {
        const now = s.run?.snapshot.status
        if (now !== before.run?.snapshot.status && now !== undefined && FINAL_STATUSES.has(now))
          again(EXAMPLE_PAUSE_MS, true)
      })
      return () => {
        offProgram()
        offSimulation()
        clearTimeout(timer)
        if (sim().run?.snapshot.status === 'running') sim().pause()
      }
    },
  }
}

/**
 * The levels an introduction leads to (ADR-048): its own level and the following ones up to the
 * next introduction, in path order. Optional ("Knobel") levels are listed but not required.
 */
export function lessonMissions(levelId: string): PathEntry[] {
  const order = pathEntries()
  const start = order.findIndex((e) => e.levelId === levelId)
  if (start < 0 || lessonFor(levelId) === undefined) return []
  const missions: PathEntry[] = []
  for (const entry of order.slice(start)) {
    if (missions.length > 0 && lessonFor(entry.levelId) !== undefined) break
    missions.push(entry)
  }
  return missions
}

/** Every required level of the introduction is completed: its chapter in the book turns golden. */
export function lessonDone(levelId: string, completed: (levelId: string) => boolean): boolean {
  const required = lessonMissions(levelId).filter((m) => m.optional !== true)
  return required.length > 0 && required.every((m) => completed(m.levelId))
}

/** "Lernbuch" (ADR-048): the introductions of every chapter of the path, in path order. */
export function lessonBook(): { readonly chapter: Chapter; readonly lessons: readonly string[] }[] {
  const withLesson = new Set(levelsWithLesson())
  return LEARN_PATH.map((chapter) => ({
    chapter,
    lessons: chapter.levels.map((l) => l.levelId).filter((id) => withLesson.has(id)),
  })).filter((part) => part.lessons.length > 0)
}

/**
 * A small world of an introduction to steer with the buttons (ADR-049): direct control as in the
 * first levels, never saved, without a limit of actions.
 */
export function createLessonPlay(play: LessonPlay) {
  const idle = createAutomaton('s1', '')
  return createSimulationStore({ world: () => play.world, automaton: () => idle })
}
