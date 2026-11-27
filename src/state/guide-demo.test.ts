// "Vorführung" (ADR-045): every guide plays to its end in a session of its own, the panda passes the
// main world, and neither the learner's program nor the progress changes.
import { describe, expect, it } from 'vitest'
import { BUILTIN_LEVELS } from '../content/levels'
import { createDemoStore, demoTick } from './guide-demo'
import { createLevelLibrary } from './level-library'
import { currentWorldResult } from './level-session'
import { currentAutomaton } from './program-editor'
import { createProgressStore, statusOf } from './progress'
import { createProjectLibrary } from './projects'
import { createWorkspace } from './workspace'

const guided = BUILTIN_LEVELS.filter((l) => l.guide !== undefined)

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
    // Nothing reached the learner: own program still new (one rule that stops, PD-046) or the
    // level's start program, no progress.
    expect(currentAutomaton(own.program.getState()).transitions).toEqual(
      level.start?.automaton.transitions ?? [
        { id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: [] },
      ],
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
