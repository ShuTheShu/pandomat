// Level sessions are built per visit and dropped on resets and task changes (PD-034, ADR-043); a
// dropped session must leave nothing behind in the stores that live as long as the app.
import { describe, expect, it } from 'vitest'
import type { StoreApi } from 'zustand/vanilla'
import references from '../../fixtures/levels/seed-reference-automata.json'
import { BUILTIN_LEVELS } from '../content/levels'
import type { Automaton } from '../core/types'
import { setMetadata } from '../core/level-commands'
import { createWorld } from '../core/world-commands'
import { createDemoStore } from './guide-demo'
import { createLevelLibrary } from './level-library'
import { currentAutomaton } from './program-editor'
import { createProgressStore } from './progress'
import { createProjectLibrary, levelProjectFor, projectDocument } from './projects'
import { createWorkspace } from './workspace'
import { currentWorld } from './world-editor'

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
  const projects = createProjectLibrary()
  const workspace = createWorkspace({ library, progress, projects })
  return { library, listeners, projects, workspace }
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

describe('sessions follow their level (PD-034)', () => {
  it('keeps the session for a new title and drops it for a new task shape or a deleted level', () => {
    const { library, listeners, workspace } = setup()
    const id = library.getState().createCustom()
    const other = library.getState().createCustom()
    const base = listeners()
    const session = workspace.levelSession(id)
    library.getState().editCustom(id, (l) => setMetadata(l, { title: 'Neuer Titel' }))
    library.getState().editCustom(other, (l) => setMetadata(l, { title: 'Anderes Level' }))
    expect(workspace.levelSession(id)).toBe(session)
    expect(listeners()).toBe(base + 1)

    // A state limit changes what the session allows: it is dropped and built again on the next visit.
    const level = library.getState().custom.find((l) => l.id === id)
    if (level === undefined) throw new Error('level missing')
    library.getState().putCustom({ ...level, maxStates: 2 })
    expect(listeners()).toBe(base)
    expect(workspace.levelSession(id)).not.toBe(session)
    library.getState().deleteCustom(id)
    expect(listeners()).toBe(base)
  })

  it('a predict level saves the answers with its given program and brings them back (ADR-098)', () => {
    const { projects, workspace } = setup()
    const predict = BUILTIN_LEVELS.find((l) => l.task?.type === 'predict')
    const question = predict?.task?.type === 'predict' ? predict.task.questions[0] : undefined
    if (predict === undefined || question === undefined) throw new Error('no predict level')
    const session = workspace.levelSession(predict.id)
    session.session.getState().setAnswer(question.id, '1,1')
    const saved = levelProjectFor(projects.getState(), predict.id)
    expect(saved?.answers).toEqual({ [question.id]: '1,1' })
    expect(saved?.automaton).toEqual(currentAutomaton(session.program.getState()))
    workspace.dropLevelSession(predict.id)
    expect(workspace.levelSession(predict.id).session.getState().answers).toEqual({ [question.id]: '1,1' })
  })

  it('answers belong to one revision: a new revision of the level starts without them (ADR-138)', () => {
    const { library, projects, workspace } = setup()
    const table = BUILTIN_LEVELS.find((l) => l.task?.type === 'stateTable')
    if (table?.acceptor === undefined || table.task === undefined) throw new Error('no state table level')
    const id = library.getState().createCustom()
    const custom = library.getState().custom.find((l) => l.id === id)
    if (custom === undefined) throw new Error('level missing')
    library
      .getState()
      .putCustom({ ...custom, mode: 'acceptor', testCases: [], acceptor: table.acceptor, task: table.task })
    workspace.levelSession(id).session.getState().setAnswer('r0-pink', 'A')
    workspace.dropLevelSession(id)
    expect(workspace.levelSession(id).session.getState().answers).toEqual({ 'r0-pink': 'A' })
    // The rows of a new revision may mean other sets (PD-095): the old cells are not shown again.
    const revised = library.getState().custom.find((l) => l.id === id)
    if (revised === undefined) throw new Error('level missing')
    library.getState().putCustom({ ...revised, revision: revised.revision + 1 })
    workspace.dropLevelSession(id)
    expect(workspace.levelSession(id).session.getState().answers).toEqual({})
    workspace.levelSession(id).session.getState().setAnswer('r0-none', 'A')
    expect(levelProjectFor(projects.getState(), id)?.answers).toEqual({ 'r0-none': 'A' })
  })

  it('„Lauf finden“ keeps the rows of the revision across a reload (PD-079, PD-097)', () => {
    const { library, projects, workspace } = setup()
    const l64 = BUILTIN_LEVELS.find((l) => l.task?.type === 'findRun')
    if (l64?.task?.type !== 'findRun' || l64.acceptor === undefined) throw new Error('no findRun level')
    // Two words, so one found run does not complete the level yet.
    const id = library.getState().createCustom()
    const custom = library.getState().custom.find((l) => l.id === id)
    if (custom === undefined) throw new Error('level missing')
    const twoWords = {
      ...custom,
      mode: 'acceptor' as const,
      testCases: [],
      acceptor: {
        ...l64.acceptor,
        words: [
          { id: 'w1', word: ['none', 'pink', 'none'] as const, expected: 'accept' as const },
          { id: 'w2', word: ['pink', 'pink', 'none'] as const, expected: 'accept' as const },
        ],
      },
      task: l64.task,
    }
    library.getState().putCustom(twoWords)
    const first = workspace.levelSession(id)
    const s = () => first.session.getState()
    // w1 „Lücke, Bambus, Lücke“: A → A → B → C.
    s().chooseRunStep({ kind: 'read', to: 'A' })
    s().chooseRunStep({ kind: 'read', to: 'B' })
    s().chooseRunStep({ kind: 'read', to: 'C' })
    const rows = { 'run-w1-1': 'A,A,B,C' }
    expect(levelProjectFor(projects.getState(), id)?.answers).toEqual(rows)
    // A reload builds the session again from the saved project, on the word still open.
    workspace.dropLevelSession(id)
    const again = workspace.levelSession(id).session.getState()
    expect(again.answers).toEqual(rows)
    expect(again.selectedTestCaseId).toBe('w2')
    // A new revision of the level starts without rows.
    const revised = library.getState().custom.find((l) => l.id === id)
    if (revised === undefined) throw new Error('level missing')
    library.getState().putCustom({ ...revised, revision: revised.revision + 1 })
    workspace.dropLevelSession(id)
    expect(workspace.levelSession(id).session.getState().answers).toEqual({})
  })

  it('„Mit dem Beispielprogramm neu beginnen“ leaves a level without an example program alone', () => {
    const { projects, workspace } = setup()
    const session = workspace.levelSession(L01.id)
    session.program.getState().addState()
    const before = projects.getState().projects
    workspace.restartWithExample(L01.id)
    expect(projects.getState().projects).toBe(before)
    expect(workspace.levelSession(L01.id)).toBe(session)
  })
})

describe('the sessions of the app', () => {
  it('„Lernpfad zurücksetzen“ forgets every level session at once', () => {
    const { listeners, workspace } = setup()
    const base = listeners()
    const first = workspace.levelSession(L01.id)
    workspace.levelSession(guided.id)
    expect(listeners()).toBe(base + 2)
    workspace.dropAllLevelSessions()
    expect(listeners()).toBe(base)
    expect(workspace.levelSession(L01.id)).not.toBe(first)
  })

  it('has no session for an unknown level', () => {
    const { workspace } = setup()
    expect(() => workspace.levelSession('missing')).toThrow('unknown level missing')
  })

  it('„Baue weiter“ keeps the program it took over from the previous level on the next visit (ADR-097)', () => {
    const { projects, workspace } = setup()
    const level = BUILTIN_LEVELS.find((l) => l.id === 'L50-kehrtwende-einzeln')
    const from = level?.start?.fromLevel
    const solution = (references.solutions as { levelId: string; automaton?: Automaton }[]).find(
      (r) => r.levelId === from,
    )?.automaton
    const fromLevel = BUILTIN_LEVELS.find((l) => l.id === from)
    if (level === undefined || solution === undefined || fromLevel === undefined) throw new Error('fixture')
    // The learner's own solution of the previous level: it passes there, but is not the example.
    const previous: Automaton = {
      ...solution,
      states: [...solution.states, { id: 'notiz', name: 'Notiz', selectedSensors: [] }],
      transitions: [
        ...solution.transitions,
        { id: 'notiz-1', from: 'notiz', to: 'STOP', conditions: {}, actions: [] },
      ],
    }
    projects.getState().upsert(
      projectDocument({
        id: 'project-previous',
        title: fromLevel.metadata.title,
        program: { automaton: previous, layout: {} },
        level: { id: fromLevel.id, revision: fromLevel.revision },
      }),
    )
    expect(workspace.levelSession(level.id).session.getState().startSource).toBe('previous')
    workspace.dropLevelSession(level.id)
    const again = workspace.levelSession(level.id)
    expect(again.session.getState().startSource).toBe('previous')
    expect(currentAutomaton(again.program.getState())).toEqual(previous)
  })
})

describe('sandbox projects', () => {
  it('opens only sandbox projects', () => {
    const { projects, workspace } = setup()
    workspace.levelSession(L01.id).program.getState().addState()
    const levelProject = levelProjectFor(projects.getState(), L01.id)
    if (levelProject === undefined) throw new Error('level project missing')
    expect(() => {
      workspace.openSandboxProject(levelProject.id)
    }).toThrow('not a sandbox project')
  })

  it('reloading the open sandbox project shows its replaced content', () => {
    const { projects, workspace } = setup()
    const { projectId, sandbox } = workspace.sandbox.getState()
    sandbox.world.getState().applyTool({ x: 0, y: 0 })
    const stored = projects.getState().projects[projectId]
    if (stored === undefined) throw new Error('project missing')
    const replaced = createWorld(3, 3)
    projects.getState().upsert(
      projectDocument({
        id: projectId,
        title: stored.title,
        program: { automaton: stored.automaton, layout: {} },
        world: replaced,
      }),
    )
    workspace.reloadProject(projectId)
    const reopened = workspace.sandbox.getState()
    expect(reopened.projectId).toBe(projectId)
    expect(reopened.sandbox).not.toBe(sandbox)
    expect(currentWorld(reopened.sandbox.world.getState())).toEqual(replaced)
  })
})
