// "Einführung" pages (PD-016, ADR-046): every level of the path that brings new terms gets one and
// shows all of them; examples are valid programs with the sensors of the level and never solve the
// level; every "Probier es aus" task is open at the start and can be done in the example.
import { describe, expect, it } from 'vitest'
import { glossaryTerm } from '../../src/content/glossary'
import { pathEntries, pathEntry } from '../../src/content/learn-path'
import { LESSONS } from '../../src/content/lessons'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import { applyAction } from '../../src/core/actions'
import { validateAutomaton } from '../../src/core/automaton'
import {
  lessonTaskDone,
  worldTaskDone,
  type LessonCheck,
  type LessonExample,
  type LessonView,
} from '../../src/core/lesson'
import type { ActionId, Automaton, World } from '../../src/core/types'
import { validateWorld } from '../../src/core/world'
import { checkLevel } from '../../src/simulation/level-checker'
import { actionsAvailableAt, sensorsAvailableAt } from '../../src/state/learn-path'
import { lessonFor, levelsWithLesson } from '../../src/state/lessons'

const examples = LESSONS.flatMap((l) =>
  l.sections.flatMap((s) =>
    s.example === undefined
      ? []
      : [{ levelId: l.levelId, heading: s.heading, example: s.example, task: s.task }],
  ),
)

describe('introductions', () => {
  it('belong to built-in levels of the path, at most one per level', () => {
    const ids = LESSONS.map((l) => l.levelId)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      expect(pathEntry(id), id).toBeDefined()
      expect(BUILTIN_LEVELS.some((l) => l.id === id)).toBe(true)
    }
  })

  it('exist for every level with new terms and show each of its terms exactly once', () => {
    for (const entry of pathEntries().filter((e) => (e.concepts ?? []).length > 0)) {
      const lesson = lessonFor(entry.levelId)
      expect(lesson, entry.levelId).toBeDefined()
      const shown = [...(lesson?.terms ?? []), ...(lesson?.sections ?? []).flatMap((s) => s.terms ?? [])]
      expect([...shown].sort(), entry.levelId).toEqual([...(entry.concepts ?? [])].sort())
    }
  })

  it('introduce the controls the owner named: renaming states and the graph view', () => {
    const checks = LESSONS.flatMap((l) =>
      l.sections.flatMap((s) => (s.task === undefined ? [] : [s.task.done])),
    )
    // Renaming is shown in pictures (tester feedback on L49); the graph example switches by itself.
    const figures = LESSONS.flatMap((l) =>
      l.sections.flatMap((s) => (s.figure === undefined ? [] : [s.figure])),
    )
    expect(figures.some((f) => f.kind === 'renameState')).toBe(true)
    expect(checks.some((c) => c.type === 'view' && c.view === 'graph')).toBe(true)
  })

  it('exist for levels with new terms, a new rule view or another level rule, in path order', () => {
    const order = pathEntries().map((e) => e.levelId)
    const withLesson = levelsWithLesson()
    expect(withLesson).toEqual(order.filter((id) => withLesson.includes(id)))
    // „Neu in diesem Level“ for acceptors (PD-076): a new view, or the level rule changes.
    expect(lessonFor('L34-das-erste-zeichen')?.acceptorNews).toBe(true)
    expect(lessonFor('L39-nur-blueten')?.acceptorNews).toBe(true)
    expect(lessonFor('L44-nach-weiss-kein-rosa')?.acceptorNews).toBe(true)
    expect(lessonFor('L37-gerade-bluetenzahl')?.acceptorNews).toBe(false)
    expect(lessonFor('L05-bonsai-schieben')).toBeUndefined()
  })

  it('every introduction has a title, a lead and sections of its own, not only terms (ADR-049)', () => {
    for (const id of levelsWithLesson()) {
      const content = LESSONS.find((l) => l.levelId === id)
      expect(content, id).toBeDefined()
      expect(content?.lead.length ?? 0, id).toBeGreaterThan(20)
      expect(content?.sections.length ?? 0, id).toBeGreaterThan(0)
    }
  })

  it('are named differently from their level, so the path map does not say the same twice', () => {
    for (const lesson of LESSONS) {
      const level = BUILTIN_LEVELS.find((l) => l.id === lesson.levelId)
      expect(lesson.title, lesson.levelId).not.toBe(level?.metadata.title)
    }
  })

  it('only use terms of the glossary', () => {
    for (const lesson of LESSONS)
      for (const id of lesson.sections.flatMap((s) => s.terms ?? []))
        expect(glossaryTerm(id), id).toBeDefined()
  })
})

const usedSensors = (a: Automaton) => new Set(a.states.flatMap((s) => s.selectedSensors))

describe.each(examples.map((e) => [`${e.levelId} – ${e.heading}`, e] as const))('example %s', (_name, e) => {
  const level = BUILTIN_LEVELS.find((l) => l.id === e.levelId)
  if (level === undefined) throw new Error(e.levelId)
  const a = e.example.automaton

  it('is a valid program with the sensors offered in the level', () => {
    expect(validateAutomaton(a).errors).toEqual([])
    const offered = sensorsAvailableAt(e.levelId) ?? []
    for (const sensor of usedSensors(a)) expect(offered, sensor).toContain(sensor)
    expect(e.example.views.length).toBeGreaterThan(0)
    expect(new Set(e.example.views).size).toBe(e.example.views.length)
  })

  it('does not solve the level', () => {
    const result = checkLevel(level, a)
    expect(result.ok && result.check.completed).toBe(false)
  })

  const task = e.task
  if (task !== undefined) {
    it('has a task that is open at the start and can be done in the example', () => {
      expect(lessonTaskDone(task.done, a, a, e.example.views[0] ?? 'table')).toBe(false)
      expect(lessonTaskDone(task.done, solved(task.done, a), a, viewFor(e.example, task.done))).toBe(true)
    })
  }
})

/** The view after a learner did what the task asks. */
function viewFor(example: LessonExample, check: LessonCheck): LessonView {
  if (check.type === 'view') {
    expect(example.views).toContain(check.view)
    return check.view
  }
  return example.views[0] ?? 'table'
}

/** The example after a learner did what the task asks (the kinds the lessons use). */
function solved(check: LessonCheck, a: Automaton): Automaton {
  switch (check.type) {
    case 'renamed':
      return { ...a, states: a.states.map((s, i) => (i === check.state ? { ...s, name: 'losgehen' } : s)) }
    case 'stateCount':
      return {
        ...a,
        states: [
          ...a.states,
          ...Array.from({ length: check.min - a.states.length }, (_, i) => ({
            id: `new${String(i)}`,
            name: `Neu ${String(i)}`,
            selectedSensors: [],
          })),
        ],
      }
    case 'action': {
      const rule = a.transitions.filter((t) => t.from === a.states[check.state]?.id)[check.rule]
      expect(rule).toBeDefined()
      return {
        ...a,
        transitions: a.transitions.map((t) => {
          if (t !== rule) return t
          const index = check.index ?? 0
          if (check.action === null) return { ...t, actions: t.actions.slice(0, index) }
          const actions = [...t.actions]
          actions[index] = check.action
          return { ...t, actions }
        }),
      }
    }
    case 'condition': {
      const rule = a.transitions.filter((t) => t.from === a.states[check.state]?.id)[check.rule]
      expect(rule).toBeDefined()
      return {
        ...a,
        transitions: a.transitions.map((t) =>
          t === rule ? { ...t, conditions: { ...t.conditions, [check.sensor]: check.value } } : t,
        ),
      }
    }
    case 'view':
      return a
    default:
      throw new Error(`task kind ${check.type} not covered by this test`)
  }
}

const plays = LESSONS.flatMap((l) =>
  l.sections.flatMap((s) =>
    s.play === undefined ? [] : [{ levelId: l.levelId, heading: s.heading, play: s.play, task: s.task }],
  ),
)

/** Fewest actions from `world` until `done` holds, or undefined within `max` actions. */
function shortest(world: World, actions: readonly ActionId[], done: (w: World) => boolean, max = 8) {
  let frontier: World[] = [world]
  const seen = new Set([JSON.stringify(world)])
  for (let depth = 0; depth <= max; depth++) {
    if (frontier.some(done)) return depth
    const next: World[] = []
    for (const w of frontier)
      for (const action of actions) {
        const result = applyAction(w, action)
        if (!result.ok) continue
        const key = JSON.stringify(result.world)
        if (seen.has(key)) continue
        seen.add(key)
        next.push(result.world)
      }
    frontier = next
  }
  return undefined
}

describe.each(plays.map((p) => [`${p.levelId} – ${p.heading}`, p] as const))('small world %s', (_name, p) => {
  it('is a valid world with only the buttons the level offers', () => {
    expect(validateWorld(p.play.world)).toEqual([])
    const offered = actionsAvailableAt(p.levelId)
    for (const action of p.play.actions) expect(offered).toContain(action)
  })

  const task = p.task
  if (task !== undefined) {
    it('has a task about the world that is open at the start and can be done with its buttons', () => {
      expect(task.done.type).toBe('world')
      expect(worldTaskDone(task.done, p.play.world)).toBe(false)
      const steps = shortest(p.play.world, p.play.actions, (w) => worldTaskDone(task.done, w))
      expect(steps, 'reachable within 8 actions').toBeDefined()
    })
  }
})

describe('pictures of buttons', () => {
  it('explain only buttons the level offers', () => {
    for (const lesson of LESSONS)
      for (const section of lesson.sections)
        if (section.figure?.kind === 'controls')
          for (const c of section.figure.controls)
            if (!['finish', 'undo', 'restart'].includes(c))
              expect(actionsAvailableAt(lesson.levelId), `${lesson.levelId}: ${c}`).toContain(c)
  })
})
