// "Einführung" first (ADR-046): a new level of the path opens its introduction once; started levels,
// levels without one and a second visit open the puzzle. Both resets bring the introduction back.
import { beforeEach, describe, expect, it } from 'vitest'
import {
  createLessonExample,
  forgetLessonSeen,
  lessonSeen,
  levelEntryRoute,
  markLessonSeen,
  resetLessonsSeen,
} from './lessons'
import { formatRoute, parseHash } from './navigation'
import { currentAutomaton } from './program-editor'
import { LESSONS } from '../content/lessons'

const L04 = 'L04-bluete-ablegen'
const level = (id: string) => ({ area: 'level', levelId: id, view: 'task' })

describe('introduction before a level', () => {
  beforeEach(() => {
    resetLessonsSeen()
  })

  it('leads a new level to its introduction once', () => {
    expect(levelEntryRoute(L04, 'notStarted')).toEqual({ area: 'lesson', levelId: L04 })
    markLessonSeen(L04)
    expect(lessonSeen(L04)).toBe(true)
    expect(levelEntryRoute(L04, 'notStarted')).toEqual(level(L04))
  })

  it('opens started levels and levels without an introduction directly', () => {
    expect(levelEntryRoute(L04, 'inProgress')).toEqual(level(L04))
    expect(levelEntryRoute(L04, 'completed')).toEqual(level(L04))
    expect(levelEntryRoute('L05-bonsai-schieben', 'notStarted')).toEqual(level('L05-bonsai-schieben'))
    expect(levelEntryRoute('own-level', 'notStarted')).toEqual(level('own-level'))
  })

  it('shows the introduction again after "Level neu beginnen" or "Lernpfad zurücksetzen"', () => {
    markLessonSeen(L04)
    forgetLessonSeen(L04)
    expect(lessonSeen(L04)).toBe(false)
    markLessonSeen(L04)
    resetLessonsSeen()
    expect(lessonSeen(L04)).toBe(false)
  })

  it('has a route of its own', () => {
    const route = { area: 'lesson', levelId: L04 } as const
    expect(formatRoute(route)).toBe(`#/learn/${L04}/intro`)
    expect(parseHash(formatRoute(route)).route).toEqual(route)
  })
})

describe('example of an introduction', () => {
  const example = LESSONS.find((l) => l.levelId === L04)?.sections.find((s) => s.example)?.example
  if (example === undefined) throw new Error('no example')

  it('is a real editor that "Beispiel zurücksetzen" brings back', () => {
    const { program, reset } = createLessonExample(example, L04)
    program.getState().addState()
    expect(currentAutomaton(program.getState()).states).toHaveLength(2)
    reset()
    expect(currentAutomaton(program.getState())).toEqual(example.automaton)
    // The actions survive the reset.
    program.getState().addState()
    expect(currentAutomaton(program.getState()).states).toHaveLength(2)
  })

  it('offers only the sensors of its level', () => {
    const { program } = createLessonExample(example, L04)
    expect(program.getState().availableSensors).toEqual([])
  })
})
