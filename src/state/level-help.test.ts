// "Hilfe" (ADR-047) in the level session: open with a question, the first tip on request, every tip
// up to the most concrete one when stuck in a level without a guide.
import { describe, expect, it } from 'vitest'
import { createLevelLibrary } from './level-library'
import { createProgressStore } from './progress'
import { createProjectLibrary } from './projects'
import { createWorkspace } from './workspace'

function session(levelId: string) {
  const progress = createProgressStore(() => '2026-11-26T10:00:00.000Z')
  const library = createLevelLibrary({ progress })
  const workspace = createWorkspace({ library, progress, projects: createProjectLibrary() })
  return workspace.levelSession(levelId).session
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
})
