// "Level neu beginnen" (ADR-043): one level starts again; other levels and projects stay.
import { describe, expect, it } from 'vitest'
import { createLevelLibrary } from './level-library'
import { currentAutomaton } from './program-editor'
import { createProgressStore, statusOf } from './progress'
import { createProjectLibrary, levelProjectFor } from './projects'
import { createWorkspace } from './workspace'

const L04 = 'L04-bluete-ablegen'
const L05 = 'L05-bonsai-schieben'

function setup() {
  const progress = createProgressStore(() => '2026-11-26T10:00:00.000Z')
  const library = createLevelLibrary({ progress })
  const projects = createProjectLibrary()
  const workspace = createWorkspace({ library, progress, projects })
  return { progress, projects, workspace }
}

describe('Level neu beginnen', () => {
  it('forgets program, progress, hints and guide of this level only', () => {
    const { progress, projects, workspace } = setup()
    for (const id of [L04, L05]) {
      const { program, session } = workspace.levelSession(id)
      program.getState().setAction('t1', 'move')
      session.getState().revealHint()
      session.getState().askHelp('stuck')
      session.getState().confirmGuideStep(0)
      session.getState().hideGuide()
      progress.getState().markCompleted(id, 1)
    }
    expect(levelProjectFor(projects.getState(), L04)).toBeDefined()

    workspace.resetLevel(L04)

    const fresh = workspace.levelSession(L04)
    // A fresh program again: one state with its one rule that stops (PD-046).
    expect(currentAutomaton(fresh.program.getState()).transitions).toEqual([
      { id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: [] },
    ])
    expect(fresh.session.getState()).toMatchObject({
      hintsShown: 0,
      helpOpen: false,
      helpTopic: undefined,
      guideConfirmed: [],
      guideHidden: false,
    })
    expect(levelProjectFor(projects.getState(), L04)).toBeUndefined()
    expect(statusOf(progress.getState(), L04, 1)).toBe('notStarted')
    // The other level is untouched.
    expect(statusOf(progress.getState(), L05, 1)).toBe('completed')
    expect(levelProjectFor(projects.getState(), L05)).toBeDefined()
    expect(workspace.levelSession(L05).session.getState().hintsShown).toBe(1)
  })

  it('forgetting a level without progress changes nothing', () => {
    const { progress } = setup()
    const before = progress.getState().entries
    progress.getState().forget(L04)
    expect(progress.getState().entries).toBe(before)
  })
})
