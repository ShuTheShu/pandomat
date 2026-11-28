// Level sessions are built per visit and dropped on resets and task changes (PD-034, ADR-043); a
// dropped session must leave nothing behind in the stores that live as long as the app.
import { describe, expect, it } from 'vitest'
import type { StoreApi } from 'zustand/vanilla'
import { BUILTIN_LEVELS } from '../content/levels'
import { createDemoStore } from './guide-demo'
import { createLevelLibrary } from './level-library'
import { createProgressStore } from './progress'
import { createProjectLibrary } from './projects'
import { createWorkspace } from './workspace'

const L01 = BUILTIN_LEVELS[0]!
const guided = BUILTIN_LEVELS.find((l) => l.guide !== undefined)!

/** Counts the active listeners of a store. */
function countListeners<T>(store: StoreApi<T>): () => number {
  let count = 0
  const subscribe = store.subscribe.bind(store)
  store.subscribe = (listener) => {
    count++
    const off = subscribe(listener)
    let active = true
    return () => {
      if (active) count--
      active = false
      off()
    }
  }
  return () => count
}

function setup() {
  const progress = createProgressStore(() => '2026-11-28T10:00:00.000Z')
  const library = createLevelLibrary({ progress })
  const listeners = countListeners(library)
  const workspace = createWorkspace({ library, progress, projects: createProjectLibrary() })
  return { library, listeners, workspace }
}

describe('dropping a level session', () => {
  it('leaves the level library, however often a level is restarted', () => {
    const { listeners, workspace } = setup()
    const base = listeners()
    for (let i = 0; i < 5; i++) {
      workspace.levelSession(L01.id)
      expect(listeners()).toBe(base + 1)
      workspace.resetLevel(L01.id)
      expect(listeners()).toBe(base)
    }
  })

  it('stops the simulation of the dropped session', () => {
    const { workspace } = setup()
    const session = workspace.levelSession(L01.id)
    session.simulation.getState().stepForward()
    expect(session.simulation.getState().run).toBeDefined()
    workspace.dropLevelSession(L01.id)
    expect(session.simulation.getState().run).toBeUndefined()
    expect(workspace.levelSession(L01.id)).not.toBe(session)
  })

  it('the demo leaves the library when it starts again or stops', () => {
    const { library, listeners } = setup()
    const demos = createDemoStore(library)
    const base = listeners()
    demos.getState().start(guided.id)
    demos.getState().start(guided.id)
    expect(listeners()).toBe(base + 1)
    demos.getState().stop()
    expect(listeners()).toBe(base)
  })
})
