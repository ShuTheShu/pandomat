// "Hilfe" (ADR-047) in the level session: open with a question, the first tip on request, every tip
// up to the most concrete one when stuck in a level without a guide.
import { describe, expect, it } from 'vitest'
import { createLevelLibrary } from './level-library'
import { currentAutomaton } from './program-editor'
import { createProgressStore, statusOf } from './progress'
import { createProjectLibrary } from './projects'
import { createWorkspace } from './workspace'

function setup() {
  const progress = createProgressStore(() => '2026-11-26T10:00:00.000Z')
  const library = createLevelLibrary({ progress })
  const workspace = createWorkspace({ library, progress, projects: createProjectLibrary() })
  return { progress, workspace }
}

function session(levelId: string) {
  return setup().workspace.levelSession(levelId).session
}

describe('Hilfe in a level', () => {
  it('opens without a question and closes again', () => {
    const s = session('L06-bluete-vor-felsen')
    s.getState().askHelp()
    expect(s.getState()).toMatchObject({ helpOpen: true, helpTopic: undefined, hintsShown: 0 })
    s.getState().closeHelp()
    expect(s.getState().helpOpen).toBe(false)
  })

  it('"Gib mir einen Tipp" reveals the first tip once; further tips come one at a time', () => {
    const s = session('L06-bluete-vor-felsen')
    s.getState().askHelp('hint')
    expect(s.getState()).toMatchObject({ helpTopic: 'hint', hintsShown: 1 })
    s.getState().askHelp('task')
    s.getState().askHelp('hint')
    expect(s.getState().hintsShown).toBe(1)
    s.getState().revealHint()
    expect(s.getState().hintsShown).toBe(2)
  })

  it('"Ich komme gar nicht weiter" without a guide shows every tip up to the most concrete one', () => {
    const s = session('L06-bluete-vor-felsen')
    s.getState().askHelp('stuck')
    expect(s.getState()).toMatchObject({ helpTopic: 'stuck', hintsShown: 2 })
  })

  it('"Ich komme gar nicht weiter" with a guide leaves the tips alone (the guide shows the step)', () => {
    const s = session('L04-bluete-ablegen')
    s.getState().askHelp('stuck')
    expect(s.getState()).toMatchObject({ helpTopic: 'stuck', hintsShown: 0 })
  })

  it('a guide level can hide its step-by-step card and show it again; hiding is no help (ADR-102)', () => {
    const s = session('L47-anleitung-zwei-schritte')
    expect(s.getState().guideHidden).toBe(false)
    s.getState().hideGuide()
    expect(s.getState()).toMatchObject({ guideHidden: true, strongHelp: 0, helpOpen: false })
    s.getState().showGuide()
    expect(s.getState()).toMatchObject({ guideHidden: false, strongHelp: 0 })
  })
})

describe('much help and "Nochmal allein versuchen" (ADR-048)', () => {
  it('counts the demo and each new "Ich komme gar nicht weiter", not the help the app opened itself', () => {
    const s = session('L04-bluete-ablegen')
    s.getState().askHelp('stuck', { count: false })
    expect(s.getState().strongHelp).toBe(0)
    s.getState().askHelp('task')
    s.getState().askHelp('stuck')
    s.getState().askHelp('stuck')
    expect(s.getState().strongHelp).toBe(1)
    s.getState().noteDemo()
    expect(s.getState().strongHelp).toBe(2)
  })

  it('empties the program and the session but keeps the level completed', () => {
    const { progress, workspace } = setup()
    const id = 'L04-bluete-ablegen'
    const first = workspace.levelSession(id)
    first.program.getState().addTransition('s1', 'STOP')
    first.session.getState().noteDemo()
    progress.getState().markCompleted(id, 1)
    workspace.retryLevel(id)
    const fresh = workspace.levelSession(id)
    expect(currentAutomaton(fresh.program.getState()).transitions).toEqual([
      { id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: [] },
    ])
    expect(fresh.session.getState().strongHelp).toBe(0)
    expect(statusOf(progress.getState(), id, 1)).toBe('completed')
  })
})
