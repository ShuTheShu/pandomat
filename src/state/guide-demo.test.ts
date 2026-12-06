// "Vorführung" (ADR-045): every guide plays to its end in a session of its own, the panda passes the
// main world, and neither the learner's program nor the progress changes.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BUILTIN_LEVELS } from '../content/levels'
import type { LevelGuide } from '../core/guide'
import { acceptorContextOf } from '../core/level'
import { taskType, type Automaton, type Level } from '../core/types'
import { createDemoStore, demoTick, followGuideStep } from './guide-demo'
import { createLevelLibrary } from './level-library'
import { currentWorldResult } from './level-session'
import { createProgramEditorStore, currentAutomaton, initialProgramEditorState } from './program-editor'
import { createProgressStore, statusOf } from './progress'
import { createProjectLibrary, programEditorStateFrom } from './projects'
import { createWorkspace } from './workspace'

// Only a level that builds a program offers a demo; „Was passiert?“ and „Lauf finden“ have nothing
// to build (PD-079).
const guided = BUILTIN_LEVELS.filter((l) => l.guide !== undefined && taskType(l) === 'build')

describe('Vorführung', () => {
  it.each(guided.map((l) => [l.id, l] as const))('%s: the demo plays the guide to the end', (_id, level) => {
    const guide = level.guide
    if (guide === undefined) throw new Error('no guide')
    const progress = createProgressStore(() => '2026-11-26T10:00:00.000Z')
    const library = createLevelLibrary({ progress })
    const workspace = createWorkspace({ library, progress, projects: createProjectLibrary() })
    const own = workspace.levelSession(level.id)
    const demos = createDemoStore(library)
    demos.getState().start(level.id)
    const session = demos.getState().session
    if (session === undefined) throw new Error('no demo session')

    let result = demoTick(level, guide, session, 'max')
    for (let i = 0; i < 200 && result !== 'finished'; i++) {
      // The clock of the animated test: one tick at "max" runs many steps.
      session.simulation.getState().tick()
      result = demoTick(level, guide, session, 'max')
    }
    expect(result).toBe('finished')
    const automaton = currentAutomaton(session.program.getState())
    const state = session.session.getState()
    expect(currentWorldResult(state.worldResults, state.selectedTestCaseId, automaton, level)?.outcome).toBe(
      'pass',
    )
    // Nothing reached the learner: own program still new (one rule that stops, PD-046; an acceptor
    // without rules) or the level's start program, no progress.
    expect(currentAutomaton(own.program.getState()).transitions).toEqual(
      level.start?.automaton.transitions ??
        currentAutomaton(initialProgramEditorState(acceptorContextOf(level))).transitions,
    )
    expect(statusOf(progress.getState(), level.id, level.revision)).toBe('notStarted')
    demos.getState().stop()
    expect(demos.getState().session).toBeUndefined()
  })

  it('a finished demo stays on screen until it is ended; a new start is not finished (ADR-102)', () => {
    const progress = createProgressStore(() => '2026-11-26T10:00:00.000Z')
    const library = createLevelLibrary({ progress })
    const demos = createDemoStore(library)
    // Without a demo there is nothing to finish.
    demos.getState().finish()
    expect(demos.getState().finished).toBe(false)
    const level = guided[0]
    if (level === undefined) throw new Error('no guided level')
    demos.getState().start(level.id)
    expect(demos.getState()).toMatchObject({ playing: true, finished: false })
    demos.getState().finish()
    expect(demos.getState()).toMatchObject({ levelId: level.id, playing: false, finished: true })
    demos.getState().start(level.id)
    expect(demos.getState().finished).toBe(false)
    demos.getState().stop()
    expect(demos.getState()).toMatchObject({ levelId: undefined, finished: false })
  })
})

/** A level whose main world the program "stop at once" fails: the panda must reach (3,1). */
function guidedLevel(guide: LevelGuide): Level {
  return {
    format: 'pandomat-level',
    schemaVersion: 1,
    id: 'demo-level',
    revision: 1,
    metadata: { title: 'Vorführung', description: '', difficulty: 1 },
    testCases: [
      {
        id: 'main',
        name: 'Hauptgarten',
        role: 'main',
        required: true,
        visibility: 'visible',
        world: {
          width: 5,
          height: 3,
          topology: 'torus',
          panda: { x: 0, y: 1, direction: 'east' },
          rocks: [{ x: 4, y: 1 }],
          bonsais: [],
          blossoms: [],
        },
        successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: 3, y: 1 }] },
        maxSteps: 50,
      },
    ],
    guide,
  }
}

const step = (done: LevelGuide['steps'][number]['done']) => ({
  text: 'Schritt',
  target: { kind: 'none' } as const,
  done,
})

function startDemo(level: Level) {
  const library = createLevelLibrary({ progress: createProgressStore(), builtIn: [level] })
  const demos = createDemoStore(library)
  demos.getState().start(level.id)
  const session = demos.getState().session
  if (session === undefined) throw new Error('no demo session')
  return { demos, session }
}

describe('Vorführung: steps about runs', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('takes a single step for „Mach einen Schritt“ and stops at a failed test instead of repeating it', () => {
    const level = guidedLevel({ mode: 'tutorial', steps: [step({ type: 'ran' }), step({ type: 'passed' })] })
    const { session } = startDemo(level)
    const guide = level.guide!
    expect(demoTick(level, guide, session, 'max')).toBe('acted')
    expect(session.simulation.getState().run?.snapshot.step).toBe(1)
    // The program stops at once and fails the world: the demo ends here.
    expect(demoTick(level, guide, session, 'max')).toBe('finished')
  })

  it('waits while the panda walks the test run', () => {
    vi.useFakeTimers()
    const level = guidedLevel({ mode: 'tutorial', steps: [step({ type: 'passed' })] })
    const { session } = startDemo(level)
    const guide = level.guide!
    expect(demoTick(level, guide, session, 'fast')).toBe('acted')
    expect(session.simulation.getState().speed).toBe('fast')
    expect(demoTick(level, guide, session, 'fast')).toBe('waiting')
    session.simulation.getState().tick()
    expect(demoTick(level, guide, session, 'fast')).toBe('finished')
  })

  it('pauses and resumes', () => {
    const { demos } = startDemo(guidedLevel({ mode: 'tutorial', steps: [step({ type: 'confirm' })] }))
    demos.getState().setPlaying(false)
    expect(demos.getState().playing).toBe(false)
    demos.getState().setPlaying(true)
    expect(demos.getState().playing).toBe(true)
    demos.getState().stop()
  })
})

describe('followGuideStep', () => {
  it('adds a rule where a step asks for one more (a case an older program left open)', () => {
    const open: Automaton = {
      startStateId: 's1',
      states: [{ id: 's1', name: 'Zustand 1', selectedSensors: ['rockFront'] }],
      transitions: [{ id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] }],
    }
    const program = createProgramEditorStore(programEditorStateFrom({ automaton: open, layout: {} }))
    expect(followGuideStep(step({ type: 'ruleCount', state: 0, min: 2 }), program)).toBe(true)
    expect(currentAutomaton(program.getState()).transitions).toHaveLength(2)
  })

  it('removes the actions from the given position on for „keine Aktion“', () => {
    const program = createProgramEditorStore()
    program.getState().setAction('t1', 'move')
    program.getState().appendAction('t1', 'turnLeft')
    program.getState().appendAction('t1', 'move')
    expect(
      followGuideStep(step({ type: 'action', state: 0, rule: 0, index: 1, action: null }), program),
    ).toBe(true)
    expect(currentAutomaton(program.getState()).transitions[0]?.actions).toEqual(['move'])
  })

  it('leads a rule to „Stopp“ for the target -1 and to a state by its position otherwise', () => {
    const program = createProgramEditorStore()
    program.getState().addState()
    expect(followGuideStep(step({ type: 'target', state: 0, rule: 0, to: 1 }), program)).toBe(true)
    expect(currentAutomaton(program.getState()).transitions[0]?.to).toBe('s2')
    followGuideStep(step({ type: 'target', state: 0, rule: 0, to: -1 }), program)
    expect(currentAutomaton(program.getState()).transitions[0]?.to).toBe('STOP')
  })

  it('adds a jump or one more rule for a symbol, to a new state where it does not exist yet (PD-079)', () => {
    const program = createProgramEditorStore(
      initialProgramEditorState({ alphabet: ['none', 'pink'], trap: 'optional', nondeterminism: 'jumps' }),
    )
    expect(followGuideStep(step({ type: 'rule', state: 0, read: 'jump', to: 1 }), program)).toBe(true)
    expect(followGuideStep(step({ type: 'rule', state: 0, read: 'pink', to: 1 }), program)).toBe(true)
    expect(followGuideStep(step({ type: 'rule', state: 0, read: 'pink', to: 0 }), program)).toBe(true)
    const a = currentAutomaton(program.getState())
    const [s0, s1] = a.states.map((s) => s.id)
    expect(a.states).toHaveLength(2)
    expect(
      a.transitions.map((t) => [t.from, t.conditions.blossomKind ?? 'any', t.actions.length, t.to]),
    ).toEqual([
      [s0, 'any', 0, s1],
      [s0, 'pink', 1, s1],
      [s0, 'pink', 1, s0],
    ])
  })

  it('is no program step for confirmations and runs', () => {
    const program = createProgramEditorStore()
    for (const done of [{ type: 'confirm' }, { type: 'ran' }, { type: 'passed' }] as const)
      expect(followGuideStep(step(done), program)).toBe(false)
  })
})
