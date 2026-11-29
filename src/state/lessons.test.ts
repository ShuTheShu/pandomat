// "Einführung" first (ADR-046): a new level of the path opens its introduction once; started levels,
// levels without one and a second visit open the puzzle. Both resets bring the introduction back.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { validateWorld } from '../core/world'
import { runToCompletion } from '../simulation/headless'
import {
  EXAMPLE_CHANGE_MS,
  EXAMPLE_MAX_STEPS,
  EXAMPLE_PAUSE_MS,
  createLessonExample,
  createLessonPlay,
  forgetLessonSeen,
  lessonBook,
  lessonDone,
  lessonFor,
  lessonMissions,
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

  it('is read-only until „Selbst ausprobieren“; „Beispiel zurücksetzen“ brings it back, still editable', () => {
    const { program, reset, tryIt } = createLessonExample(example, L04)
    program.getState().addState()
    expect(currentAutomaton(program.getState()).states).toHaveLength(1)
    expect(program.getState().rejection?.code).toBe('READ_ONLY_PROGRAM')
    tryIt()
    program.getState().addState()
    expect(currentAutomaton(program.getState()).states).toHaveLength(2)
    reset()
    expect(currentAutomaton(program.getState())).toEqual(example.automaton)
    // The actions survive the reset.
    program.getState().addState()
    expect(currentAutomaton(program.getState()).states).toHaveLength(2)
  })

  it('plays in its garden again and again, and soon after every change (#10, ADR-113)', () => {
    vi.useFakeTimers()
    try {
      const { simulation, program, tryIt, loop } = createLessonExample(example, L04)
      let halts = 0
      simulation.subscribe((now, before) => {
        if (now.run?.snapshot.status === 'haltedNormally' && before.run?.snapshot.status !== 'haltedNormally')
          halts++
      })
      let rounds = 0
      const stop = loop(() => {
        rounds++
      })
      vi.advanceTimersByTime(100)
      expect(simulation.getState().speed).toBe('slow')
      // „Links drehen“, then „Stopp“: the run ends normally and waits before it plays again.
      expect(halts).toBe(1)
      expect(simulation.getState().run?.snapshot.world.panda.direction).toBe('north')
      vi.advanceTimersByTime(EXAMPLE_PAUSE_MS - 200)
      expect(halts).toBe(1)
      vi.advanceTimersByTime(200)
      expect(halts).toBe(2)
      // Each new run after the pause starts a round (the graph example switches its view there).
      expect(rounds).toBe(1)
      // A change of the program plays the new program.
      tryIt()
      const rule = currentAutomaton(program.getState()).transitions[0]?.id ?? ''
      program.getState().setActionAt(rule, 0, 'turnRight')
      vi.advanceTimersByTime(EXAMPLE_CHANGE_MS + 5000)
      expect(simulation.getState().run?.snapshot.world.panda.direction).toBe('south')
      // A restart after a change is no new round.
      expect(rounds).toBeGreaterThanOrEqual(1)
      stop()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('every example has a valid garden in which it shows what its text says (#10)', () => {
    const outcomes = LESSONS.flatMap((l) =>
      l.sections.flatMap((s, i) => {
        if (s.example === undefined) return []
        expect(validateWorld(s.example.world), `${l.levelId} ${String(i)}`).toEqual([])
        const run = runToCompletion(s.example.automaton, s.example.world, EXAMPLE_MAX_STEPS)
        return [`${l.levelId}#${String(i)}:${run.status}:${String(run.steps)}`]
      }),
    )
    expect(outcomes).toEqual([
      'L04-bluete-ablegen#1:haltedNormally:1',
      'L47-anleitung-zwei-schritte#0:haltedNormally:1',
      'L48-anleitung-bis-zum-felsen#2:haltedNormally:3',
      // „egal“: on the bamboo the panda turns until the rock, then harvests.
      'L03-zwei-blueten#0:haltedNormally:3',
      // Two states: turn once, then walk to the rock; the graph example is the same program.
      'L49-anleitung-erst-bluete-dann-felsen#1:haltedNormally:4',
      'L49-anleitung-erst-bluete-dann-felsen#3:haltedNormally:4',
      'L09-spiegelbild#1:haltedNormally:5',
      'L50-kehrtwende-einzeln#0:haltedNormally:1',
      'L56-loch-in-der-reihe#1:haltedNormally:3',
      // The open spot: without an action the panda stands still until the step limit.
      'L57-ergaenze-bonsai#1:stepLimitExceeded:12',
    ])
  })

  it('offers only the sensors of its level', () => {
    const { program } = createLessonExample(example, L04)
    expect(program.getState().availableSensors).toEqual([])
  })
})

describe('a world to steer in an introduction (ADR-049)', () => {
  const play = LESSONS.flatMap((l) => l.sections).find(
    (s) => s.play?.actions.includes('turnLeft') === true,
  )?.play
  if (play === undefined) throw new Error('no introduction with a world to steer and „Links drehen“')

  it('steers a practice copy with the buttons, never the world of the introduction, without a limit', () => {
    const simulation = createLessonPlay(play)
    const original = structuredClone(play.world)
    const left = { north: 'west', west: 'south', south: 'east', east: 'north' } as const
    // Turning never fails, so every press counts; 25 presses are one left turn in the end.
    for (let i = 0; i < 25; i++) simulation.getState().directAction('turnLeft')
    expect(simulation.getState().practiceActions).toBe(25)
    expect(simulation.getState().practiceError).toBeUndefined()
    expect(simulation.getState().practice?.panda.direction).toBe(left[original.panda.direction])
    expect(play.world).toEqual(original)
  })
})

describe('introductions and their levels (ADR-048)', () => {
  it('lead to their level and the following ones up to the next introduction', () => {
    expect(lessonMissions(L04).map((m) => m.levelId)).toEqual([L04, 'L05-bonsai-schieben'])
    // Optional levels belong to it too, but are not required.
    const l03 = lessonMissions('L03-zwei-blueten')
    expect(l03.map((m) => [m.levelId, m.optional === true])).toEqual([
      ['L03-zwei-blueten', false],
      ['L18-luecken-fuellen', true],
      ['L19-bis-zur-bluete-schieben', false],
    ])
    expect(lessonMissions('L05-bonsai-schieben')).toEqual([])
    expect(lessonMissions('no-such-level')).toEqual([])
  })

  it('a level without an introduction is never a done chapter', () => {
    expect(lessonDone('L05-bonsai-schieben', () => true)).toBe(false)
  })

  it('are done once every required level is completed', () => {
    const done = new Set(['L03-zwei-blueten'])
    expect(lessonDone('L03-zwei-blueten', (id) => done.has(id))).toBe(false)
    done.add('L19-bis-zur-bluete-schieben')
    expect(lessonDone('L03-zwei-blueten', (id) => done.has(id))).toBe(true)
  })

  it('make up the book in path order, every introduction exactly once', () => {
    const ids = lessonBook().flatMap((part) => part.lessons)
    expect(ids[0]).toBe('L10-erste-schritte')
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain(L04)
  })

  it('have a title of their own (owner feedback, ADR-049)', () => {
    expect(lessonFor('L10-erste-schritte')?.title).toBe('Willkommen im Garten')
    expect(lessonFor(L04)?.title).toBe('Dein erstes Programm')
    // L11 brings no new term, but the new button "Blüte ablegen".
    expect(lessonFor('L11-blueten-pflanzen')?.title).toBe('Der Panda als Gärtner')
  })
})
