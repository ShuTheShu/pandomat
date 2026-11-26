import { describe, expect, it } from 'vitest'
import type { Automaton, Level, TestCase, World } from '../core/types'
import { currentAutomaton } from './program-editor'
import { createLevelLibrary } from './level-library'
import { createProgressStore, statusOf } from './progress'
import { createProjectLibrary, levelProjectFor, projectDocument } from './projects'
import { createWorkspace } from './workspace'

const world: World = {
  width: 5,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [{ x: 4, y: 1 }],
  bonsais: [],
  blossoms: [],
}

const tc = (id: string, w: World = world, main = true): TestCase => ({
  id,
  name: id,
  role: main ? 'main' : 'additional',
  required: true,
  visibility: 'visible',
  world: w,
  successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: 3, y: 1 }] },
  maxSteps: 50,
})

/** Walks to the rock and stops. */
const walker: Automaton = {
  startStateId: 'S0',
  states: [{ id: 'S0', name: 'Laufen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 'S0', to: 'S0', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 'S0', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}
/** The same with a bug: it turns instead of walking. */
const buggy: Automaton = {
  ...walker,
  transitions: walker.transitions.map((t) => (t.id === 't1' ? { ...t, actions: ['turnLeft' as const] } : t)),
}

const base = (id: string, fields: Partial<Level>): Level => ({
  format: 'panda-garden-level',
  schemaVersion: 1,
  id,
  revision: 1,
  metadata: { title: id, description: '', difficulty: 1 },
  testCases: [tc('main')],
  ...fields,
})

function saveProgram(
  projects: ReturnType<typeof createProjectLibrary>,
  levelId: string,
  automaton: Automaton,
) {
  projects.getState().upsert(
    projectDocument({
      id: `project-${levelId}`,
      title: levelId,
      program: { automaton, layout: {} },
      level: { id: levelId, revision: 1 },
    }),
  )
}

function setup(levels: Level[]) {
  const progress = createProgressStore(() => '2026-11-26T12:00:00.000Z')
  const library = createLevelLibrary({ progress, builtIn: levels })
  const projects = createProjectLibrary()
  const workspace = createWorkspace({ library, progress, projects })
  return { progress, library, projects, workspace }
}

describe('„Finde den Fehler“ with locks', () => {
  const fix = base('fix', {
    start: { purpose: 'fix', automaton: buggy },
    locks: { editable: ['actions'] },
  })

  it('starts with the given program and refuses locked edits', () => {
    const { workspace } = setup([fix])
    const { program } = workspace.levelSession('fix')
    expect(currentAutomaton(program.getState())).toBe(buggy)
    program.getState().setTarget('t2', 'S0')
    expect(program.getState().rejection?.code).toBe('LOCKED_PART_CHANGED')
    expect(currentAutomaton(program.getState())).toBe(buggy)
    program.getState().setActionAt('t1', 0, 'move')
    expect(program.getState().rejection).toBeUndefined()
  })

  it('completes once the repaired program passes', () => {
    const { workspace, progress } = setup([fix])
    const { program, session } = workspace.levelSession('fix')
    program.getState().setActionAt('t1', 0, 'move')
    session.getState().testAll()
    expect(session.getState().results?.check.completed).toBe(true)
    expect(statusOf(progress.getState(), 'fix', 1)).toBe('completed')
  })

  it('„Level neu beginnen“ brings the start program back', () => {
    const { workspace } = setup([fix])
    workspace.levelSession('fix').program.getState().setActionAt('t1', 0, 'move')
    workspace.resetLevel('fix')
    expect(currentAutomaton(workspace.levelSession('fix').program.getState())).toEqual(buggy)
  })
})

describe('state limit', () => {
  it('blocks completion but not runs', () => {
    const twoStates: Automaton = {
      startStateId: 'S0',
      states: [...walker.states, { id: 'S1', name: 'Extra', selectedSensors: [] }],
      transitions: walker.transitions,
    }
    const level = base('max', { start: { purpose: 'complete', automaton: twoStates }, maxStates: 1 })
    const { workspace } = setup([level])
    const { session, program } = workspace.levelSession('max')
    session.getState().testAll()
    const check = session.getState().results?.check
    expect(check?.results.every((r) => r.outcome === 'pass')).toBe(true)
    expect(check?.completed).toBe(false)
    expect(check?.openItems?.map((d) => d.code)).toEqual(['TOO_MANY_STATES'])
    program.getState().removeState('S1')
    session.getState().testAll()
    expect(session.getState().results?.check.completed).toBe(true)
  })
})

describe('„Baue weiter“', () => {
  const first = base('first', {})
  const next = base('next', {
    start: { purpose: 'continue', fromLevel: 'first', automaton: walker },
    locks: { editable: ['actions'] },
  })

  it('takes over the passing program of the previous level and stores the snapshot', () => {
    const { workspace, projects } = setup([first, next])
    const own: Automaton = { ...walker, states: walker.states.map((s) => ({ ...s, name: 'Mein Laufen' })) }
    saveProgram(projects, 'first', own)
    const session = workspace.levelSession('next')
    expect(session.session.getState().startSource).toBe('previous')
    expect(currentAutomaton(session.program.getState()).states[0]?.name).toBe(own.states[0]?.name)
    expect(levelProjectFor(projects.getState(), 'next')?.start?.states[0]?.name).toBe('Mein Laufen')
  })

  it('falls back to the example program and offers to restart with it', () => {
    const { workspace, projects } = setup([first, next])
    // A program of „first“ that does not pass there is not taken over.
    saveProgram(projects, 'first', buggy)
    const session = workspace.levelSession('next')
    expect(session.session.getState().startSource).toBe('example')
    expect(currentAutomaton(session.program.getState())).toBe(walker)
    workspace.restartWithExample('next')
    expect(workspace.levelSession('next').session.getState().startSource).toBe('example')
  })
})

describe('„Was passiert?“', () => {
  const predict = base('predict', {
    testCases: [tc('main'), tc('loop', { ...world, rocks: [] }, false)],
    task: {
      type: 'predict',
      program: walker,
      questions: [
        { id: 'q1', kind: 'endCell', testCaseId: 'main' },
        { id: 'q2', kind: 'outcome', testCaseId: 'loop' },
      ],
    },
  })

  it('shows the given program read-only and completes with all answers right', () => {
    const { workspace, progress, projects } = setup([predict])
    const { program, session } = workspace.levelSession('predict')
    program.getState().addState()
    expect(program.getState().rejection?.code).toBe('READ_ONLY_PROGRAM')
    const s = () => session.getState()
    s().setAnswer('q1', '2,1')
    s().checkAnswer('q1')
    expect(s().checked.q1?.correct).toBe(false)
    s().setAnswer('q1', '3,1')
    s().checkAnswer('q1')
    s().setAnswer('q2', 'neverStops')
    s().checkAnswer('q2')
    expect(s().checked.q2?.correct).toBe(true)
    expect(statusOf(progress.getState(), 'predict', 1)).toBe('completed')
    expect(levelProjectFor(projects.getState(), 'predict')?.answers).toEqual({ q1: '3,1', q2: 'neverStops' })
  })

  it('counts „zeig es mir“ as strong help', () => {
    const { workspace } = setup([predict])
    const { session } = workspace.levelSession('predict')
    session.getState().revealAnswer('q1')
    session.getState().revealAnswer('q1')
    expect(session.getState().strongHelp).toBe(1)
    expect(session.getState().revealed).toEqual(['q1'])
  })
})

describe('„Gleich oder verschieden?“', () => {
  const rule = (id: string, from: string, to: string, symbol: 'none' | 'pink' | 'any') => ({
    id,
    from,
    to,
    conditions: { blossomKind: symbol },
    actions: ['move' as const],
  })
  const all: Automaton = {
    kind: 'acceptor',
    startStateId: 'a',
    states: [{ id: 'a', name: 'A', selectedSensors: ['blossomKind'], accepting: true }],
    transitions: [rule('x', 'a', 'a', 'any')],
  }
  const onlyEmpty: Automaton = {
    kind: 'acceptor',
    startStateId: 'a',
    states: [{ id: 'a', name: 'A', selectedSensors: ['blossomKind'], accepting: true }],
    transitions: [rule('x', 'a', 'a', 'none')],
  }
  const level = base('distinguish', {
    mode: 'acceptor',
    testCases: [],
    acceptor: { alphabet: ['none', 'pink'], stage: 'classic', words: [] },
    task: { type: 'distinguish', programs: [all, onlyEmpty], names: ['Mia', 'Ben'] },
  })

  it('accepts a word on which the two differ', () => {
    const { workspace, progress } = setup([level])
    const { session } = workspace.levelSession('distinguish')
    session.getState().answerDistinguish('same')
    expect(session.getState().distinguishResult?.result).toEqual({ correct: false, kind: 'same', length: 1 })
    session.getState().tryWord(['pink'])
    session.getState().answerDistinguish('word')
    expect(session.getState().distinguishResult?.result.correct).toBe(true)
    expect(statusOf(progress.getState(), 'distinguish', 1)).toBe('completed')
  })
})
