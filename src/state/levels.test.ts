import { afterEach, describe, expect, it, vi } from 'vitest'
import { addCriterion, addTestCase, renameTestCase, setHints, setMetadata } from '../core/level-commands'
import { isAcceptor } from '../core/automaton'
import { hasMissingCase } from '../core/rule-cases'
import type { Automaton } from '../core/types'
import { createWorld } from '../core/world-commands'
import { BUILTIN_LEVELS } from '../content/levels'
import { createLevelLibrary, findLevel, solvability } from './level-library'
import { createLevelSession, currentWorldResult, resultsCurrent, selectedTestCase } from './level-session'
import { formatRoute, parseHash } from './navigation'
import { createProgramEditorStore, currentAutomaton } from './program-editor'
import { programEditorStateFrom } from './projects'
import { createOnboardingStore, ONBOARDING_FLAG } from './onboarding'
import { createProgressStore, newVersionAvailable, statusOf } from './progress'

/** Reference solution of L01 (walk until a rock is ahead). */
const walker: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Gehen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
    { id: 't2', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] },
  ],
}

function setup() {
  let counter = 0
  const progress = createProgressStore(() => '2026-11-25T12:00:00.000Z')
  const library = createLevelLibrary({ progress, newId: () => `custom-${String(++counter)}` })
  return { progress, library }
}

/** Builds the walker through the program store, like a learner would. */
function writeWalker(session: ReturnType<typeof createLevelSession>) {
  const p = () => session.program.getState()
  p().toggleSensor('s1', 'rockFront') // t1: rock ahead, t2: free (PD-046)
  p().setTarget('t2', 's1')
  p().setAction('t2', 'move')
}

describe('progress (PD-004)', () => {
  it('PROG-01/02/03/07: notStarted -> inProgress -> completed, never downgraded', () => {
    const progress = createProgressStore(() => 'now')
    const s = () => progress.getState()
    expect(statusOf(s(), 'L01', 1)).toBe('notStarted')
    s().markStarted('L01', 1)
    expect(statusOf(s(), 'L01', 1)).toBe('inProgress')
    s().markCompleted('L01', 1)
    s().markStarted('L01', 1)
    s().markCompleted('L01', 1)
    expect(s().entries['L01@1']).toEqual({
      levelId: 'L01',
      levelRevision: 1,
      status: 'completed',
      updatedAt: 'now',
      completedAt: 'now',
    })
  })

  it('PROG-04: a new revision starts open; the old completion stays visible', () => {
    const progress = createProgressStore(() => 'now')
    progress.getState().markCompleted('L01', 1)
    expect(statusOf(progress.getState(), 'L01', 2)).toBe('notStarted')
    expect(newVersionAvailable(progress.getState(), 'L01', 2)).toBe(true)
    expect(newVersionAvailable(progress.getState(), 'L01', 1)).toBe(false)
    progress.getState().markCompleted('L01', 2)
    expect(newVersionAvailable(progress.getState(), 'L01', 2)).toBe(false)
  })
})

describe('level library (PD-002, PD-003, PD-008)', () => {
  it('ships the built-in learning path read-only and in order', () => {
    const { library } = setup()
    expect(library.getState().builtIn).toBe(BUILTIN_LEVELS)
    expect(BUILTIN_LEVELS.length).toBeGreaterThanOrEqual(6)
    expect(findLevel(library.getState(), 'L01-vor-dem-felsen')?.builtIn).toBe(true)
    expect(() =>
      library.getState().editCustom('L01-vor-dem-felsen', (l) => ({ ok: true, level: l })),
    ).toThrow()
    expect(solvability(library.getState(), 'L01-vor-dem-felsen')).toBe('reference')
  })

  it('every given program for the panda has a rule for every case (PD-046, tester feedback on level 19)', () => {
    // Children never add a rule themselves; a given program with an open case would be the only place
    // where „+ Regel“ shows up. Acceptors keep their open cells on purpose (PD-012).
    const open = BUILTIN_LEVELS.flatMap((l) => {
      const a = l.start?.automaton
      if (a === undefined || isAcceptor(a)) return []
      return a.states.filter((s) => hasMissingCase(a, s.id)).map((s) => `${l.id}/${s.name}`)
    })
    expect(open).toEqual([])
  })

  it('„Spiegelbild“: the tip „first remove, then add“ leaves one rule per answer to change (owner feedback)', () => {
    const start = BUILTIN_LEVELS.find((l) => l.id === 'L09-spiegelbild')?.start?.automaton
    if (start === undefined) throw new Error('L09 needs its start program')
    const store = createProgramEditorStore(programEditorStateFrom({ automaton: start, layout: {} }))
    store.getState().toggleSensor('S0', 'rockLeft')
    store.getState().toggleSensor('S0', 'rockRight')
    const rules = currentAutomaton(store.getState()).transitions.filter((t) => t.from === 'S0')
    expect(rules.map((r) => [r.conditions, r.actions, r.to])).toEqual([
      [{ rockRight: true }, ['move'], 'S0'],
      [{ rockRight: false }, ['move'], 'S0'],
    ])
  })

  it('EDIT-02/03: copying creates an editable custom level and leaves the original unchanged', () => {
    const { library } = setup()
    const original = findLevel(library.getState(), 'L01-vor-dem-felsen')?.level
    const id = library.getState().copyAsCustom('L01-vor-dem-felsen')
    library.getState().editCustom(id, (l) => setMetadata(l, { title: 'Meine Variante' }))
    const copy = findLevel(library.getState(), id)
    expect(copy).toMatchObject({
      builtIn: false,
      level: { id: 'custom-1', revision: 1, sourceLevel: { id: 'L01-vor-dem-felsen', revision: 1 } },
    })
    expect(copy?.level.metadata.title).toBe('Meine Variante')
    expect(findLevel(library.getState(), 'L01-vor-dem-felsen')?.level).toBe(original)
    expect(() => library.getState().copyAsCustom('nope')).toThrow()
  })

  it('REF-05: custom levels are unconfirmed until a stored reference passes the current revision', () => {
    const { library } = setup()
    const id = library.getState().copyAsCustom('L01-vor-dem-felsen')
    expect(solvability(library.getState(), id)).toBe('unconfirmed')
    library.getState().setReference(id, walker)
    expect(solvability(library.getState(), id)).toBe('confirmed')
    library.getState().editCustom(id, (l) => addCriterion(l, 'main', { type: 'pandaAt', x: 0, y: 0 }))
    expect(solvability(library.getState(), id)).toBe('unconfirmed')
    expect(() => {
      library.getState().setReference('L01-vor-dem-felsen', walker)
    }).toThrow()
    library.getState().deleteCustom(id)
    expect(library.getState().custom).toEqual([])
    expect(library.getState().references).toEqual({})
  })

  it('bumps the revision only for success-relevant changes after work began (PD-004)', () => {
    const { library, progress } = setup()
    const id = library.getState().createCustom()
    const rev = () => findLevel(library.getState(), id)?.level.revision
    library.getState().editCustom(id, (l) => addTestCase(l, 'w2', 'Testgarten 2', createWorld(4, 4)))
    expect(rev()).toBe(1)
    progress.getState().markStarted(id, 1)
    library.getState().editCustom(id, (l) => setHints(l, ['Tipp']))
    expect(rev()).toBe(1)
    // A test world's name is display text, like the title (ADR-106).
    library.getState().editCustom(id, (l) => renameTestCase(l, 'w2', 'Am Felsen'))
    expect(rev()).toBe(1)
    library.getState().editCustom(id, (l) => addCriterion(l, 'w2', { type: 'noBlossomsRemaining' }))
    expect(rev()).toBe(2)
    expect(library.getState().editCustom(id, (l) => setMetadata(l, { title: '' }))).toBe(false)
    expect(library.getState().rejection?.code).toBe('LIMIT_EXCEEDED')
    library.getState().dismissRejection()
    expect(library.getState().rejection).toBeUndefined()
    expect(library.getState().editCustom(id, (l) => ({ ok: true, level: l }))).toBe(true)
  })
})

describe('level session', () => {
  it('tests all worlds, marks progress and invalidates results on program changes', () => {
    const { library, progress } = setup()
    const session = createLevelSession('L01-vor-dem-felsen', library, progress)
    const s = () => session.session.getState()
    expect(s().selectedTestCaseId).toBe('main')
    s().testAll()
    expect(statusOf(progress.getState(), 'L01-vor-dem-felsen', 1)).toBe('inProgress')
    expect(s().results?.check.completed).toBe(false)
    writeWalker(session)
    const level = findLevel(library.getState(), 'L01-vor-dem-felsen')?.level
    if (level === undefined) throw new Error('missing level')
    expect(resultsCurrent(s().results, session.program.getState().history.present.automaton, level)).toBe(
      false,
    )
    s().testAll()
    expect(s().results?.check.results.map((r) => r.outcome)).toEqual(['pass', 'pass'])
    expect(statusOf(progress.getState(), 'L01-vor-dem-felsen', 1)).toBe('completed')
    session.program.getState().setAction('t1', 'turnLeft')
    expect(statusOf(progress.getState(), 'L01-vor-dem-felsen', 1)).toBe('completed')
  })

  it('debugs the selected test world with its fixed step limit and reveals hints one by one', () => {
    const { library, progress } = setup()
    const session = createLevelSession('L07-durch-die-luecke', library, progress)
    const level = findLevel(library.getState(), 'L07-durch-die-luecke')?.level
    if (level === undefined) throw new Error('missing level')
    session.session.getState().selectTestCase('variant-1')
    session.session.getState().selectTestCase('variant-1')
    session.simulation.getState().stepForward()
    const run = session.simulation.getState().run
    expect(run?.config.maxSteps).toBe(selectedTestCase(level, 'variant-1').maxSteps)
    expect(run?.config.initialWorld).toEqual(selectedTestCase(level, 'variant-1').world)
    expect(statusOf(progress.getState(), level.id, 1)).toBe('inProgress')
    session.session.getState().selectTestCase('main')
    expect(session.simulation.getState().run).toBeUndefined()
    for (let i = 0; i < 5; i++) session.session.getState().revealHint()
    expect(session.session.getState().hintsShown).toBe(level.hints?.length)
    expect(selectedTestCase(level, 'nope').id).toBe('main')
  })

  it('reports validation errors of invalid programs instead of results', () => {
    const { library, progress } = setup()
    const session = createLevelSession('L01-vor-dem-felsen', library, progress)
    // An older saved program with two rules for the same case (the editor never makes one, PD-046).
    session.program.setState((s) => {
      const doc = s.history.present
      const rule = { from: 's1', conditions: {}, actions: [] }
      const transitions = [
        { id: 't1', to: 'STOP', ...rule },
        { id: 't2', to: 's1', ...rule },
      ]
      return { history: { ...s.history, present: { ...doc, automaton: { ...doc.automaton, transitions } } } }
    })
    session.session.getState().testAll()
    expect(session.session.getState().testErrors.map((e) => e.code)).toEqual(['OVERLAPPING_TRANSITIONS'])
    expect(session.session.getState().results).toBeUndefined()
  })

  it('direct control works on a practice copy and never on the level world (PD-009)', () => {
    const { library, progress } = setup()
    const session = createLevelSession('L01-vor-dem-felsen', library, progress)
    const sim = () => session.simulation.getState()
    // L01 main world: panda at (1|1) facing east, rock at (3|1).
    sim().directAction('move')
    expect(sim().practice?.panda.x).toBe(2)
    sim().directAction('move')
    expect(sim().practiceError?.code).toBe('BLOCKED_BY_ROCK')
    expect(sim().practice?.panda.x).toBe(2)
    expect(sim().practiceActions).toBe(1)
    expect(findLevel(library.getState(), 'L01-vor-dem-felsen')?.level.testCases[0]?.world.panda.x).toBe(1)
    sim().reset()
    expect(sim().practice).toBeUndefined()
    writeWalker(session)
    sim().stepForward()
    sim().directAction('turnLeft')
    expect(sim().practice).toBeUndefined()
  })

  it('#17 custom level changes reset the debugger', () => {
    const { library, progress } = setup()
    const id = library.getState().copyAsCustom('L01-vor-dem-felsen')
    const session = createLevelSession(id, library, progress)
    writeWalker(session)
    session.simulation.getState().stepForward()
    library.getState().editCustom(id, (l) => setHints(l, ['neu']))
    expect(session.simulation.getState().run).toBeUndefined()
  })

  it('#17 editing the program resets the debugger and records no result of the old run', () => {
    const { library, progress } = setup()
    const session = createLevelSession('L01-vor-dem-felsen', library, progress)
    writeWalker(session)
    const sim = () => session.simulation.getState()
    sim().stepForward()
    expect(sim().run?.snapshot).toMatchObject({ step: 1, status: 'paused' })
    const rule = currentAutomaton(session.program.getState()).transitions[0]?.id ?? ''
    session.program.getState().setAction(rule, 'turnLeft')
    expect(sim().run).toBeUndefined()
    expect(session.session.getState().worldResults).toEqual({})
    // The next step starts a new run with the changed program.
    sim().stepForward()
    expect(sim().run?.snapshot.step).toBe(1)
    expect(sim().run?.config.automaton.transitions[0]?.actions).toEqual(['turnLeft'])
  })
})

describe('onboarding (PD-009)', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('is active until finished; "seen" is stored locally and it can be restarted', () => {
    expect(createOnboardingStore().getState().active).toBe(true)
    const store = createOnboardingStore()
    store.getState().finish()
    expect(localStorage.getItem(`pandomat:${ONBOARDING_FLAG}`)).toBe('true')
    expect(createOnboardingStore().getState().active).toBe(false)
    store.getState().start()
    expect(store.getState().active).toBe(true)
  })

  it('keeps working when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const store = createOnboardingStore()
    expect(store.getState().active).toBe(true)
    store.getState().finish()
    expect(store.getState().active).toBe(false)
  })
})

describe('learn and create routes', () => {
  it('parses and formats level routes', () => {
    expect(parseHash('#/learn').route).toEqual({ area: 'learn' })
    expect(parseHash('#/learn/L01-vor-dem-felsen').route).toEqual({
      area: 'level',
      levelId: 'L01-vor-dem-felsen',
      view: 'task',
    })
    expect(parseHash('#/learn/L01/graph').route).toEqual({ area: 'level', levelId: 'L01', view: 'graph' })
    expect(parseHash('#/learn/L01/unknown').unknownRoute).toBe(true)
    expect(parseHash('#/learn/bad id').unknownRoute).toBe(true)
    expect(parseHash('#/create').route).toEqual({ area: 'create' })
    expect(parseHash('#/create/custom-1').route).toEqual({ area: 'editLevel', levelId: 'custom-1' })
    expect(parseHash('#/create/custom-1/x').unknownRoute).toBe(true)
    expect(formatRoute({ area: 'learn' })).toBe('#/learn')
    expect(formatRoute({ area: 'level', levelId: 'L01', view: 'table' })).toBe('#/learn/L01/table')
    expect(formatRoute({ area: 'create' })).toBe('#/create')
    expect(formatRoute({ area: 'editLevel', levelId: 'custom-1' })).toBe('#/create/custom-1')
  })
})

describe('testing one world first (owner feedback on M5)', () => {
  const L01 = 'L01-vor-dem-felsen'
  const playToEnd = (session: ReturnType<typeof createLevelSession>) => {
    session.simulation.getState().setSpeed('max')
    session.session.getState().testSelected()
    for (let i = 0; i < 10 && session.simulation.getState().run?.snapshot.status === 'running'; i++)
      session.simulation.getState().tick()
  }

  it('"Diesen Garten testen" plays the run; its end is the result of that world', () => {
    const { progress, library } = setup()
    const session = createLevelSession(L01, library, progress)
    writeWalker(session)
    const level = findLevel(library.getState(), L01)?.level
    if (level === undefined) throw new Error('missing level')
    const automaton = session.program.getState().history.present.automaton
    const s = () => session.session.getState()
    expect(currentWorldResult(s().worldResults, 'variant-1', automaton, level)).toBeUndefined()
    playToEnd(session)
    expect(session.simulation.getState().run?.snapshot.status).toBe('haltedNormally')
    expect(currentWorldResult(s().worldResults, 'main', automaton, level)?.outcome).toBe('pass')
    // The chosen world passed, so the others were checked at once (PD-051) and the level is done.
    expect(currentWorldResult(s().worldResults, 'variant-1', automaton, level)?.outcome).toBe('pass')
    expect(statusOf(progress.getState(), L01, 1)).toBe('completed')
  })

  it('a failing run checks no other world (PD-051)', () => {
    const { progress, library } = setup()
    const session = createLevelSession(L01, library, progress)
    const level = findLevel(library.getState(), L01)?.level
    if (level === undefined) throw new Error('missing level')
    // The empty program stops at once and misses the goal: no other world is checked.
    playToEnd(session)
    const empty = session.program.getState().history.present.automaton
    const results = () => session.session.getState().worldResults
    expect(currentWorldResult(results(), 'main', empty, level)?.outcome).toBe('fail')
    expect(currentWorldResult(results(), 'variant-1', empty, level)).toBeUndefined()
    expect(statusOf(progress.getState(), L01, 1)).toBe('inProgress')
  })

  it('a manual stop is no result; changing the program makes results outdated', () => {
    const { progress, library } = setup()
    const session = createLevelSession(L01, library, progress)
    writeWalker(session)
    session.simulation.getState().setSpeed('slow')
    session.session.getState().testSelected()
    session.simulation.getState().tick()
    session.simulation.getState().stop()
    expect(session.session.getState().worldResults).toEqual({})

    playToEnd(session)
    const level = findLevel(library.getState(), L01)?.level
    if (level === undefined) throw new Error('missing level')
    session.program.getState().addState()
    const changed = session.program.getState().history.present.automaton
    expect(
      currentWorldResult(session.session.getState().worldResults, 'main', changed, level),
    ).toBeUndefined()
  })

  it('a failing world records the failed goal', () => {
    const { progress, library } = setup()
    const session = createLevelSession(L01, library, progress)
    session.program.getState().addTransition('s1', 'STOP')
    playToEnd(session)
    expect(session.session.getState().worldResults.main?.result.outcome).toBe('fail')
    expect(session.session.getState().worldResults.main?.result.failedCriteria[0]?.type).toBe('pandaAt')
  })
})

describe('reduce motion switch (PD-010)', () => {
  afterEach(() => {
    localStorage.clear()
  })
  it('is off by default and remembered on this device', async () => {
    const { createMotionStore, REDUCE_MOTION_FLAG } = await import('./motion')
    expect(createMotionStore().getState().reduceMotion).toBe(false)
    createMotionStore().getState().setReduceMotion(true)
    expect(localStorage.getItem(`pandomat:${REDUCE_MOTION_FLAG}`)).toBe('true')
    expect(createMotionStore().getState().reduceMotion).toBe(true)
  })
})

describe('direct-control levels (ADR-035)', () => {
  const L10 = 'L10-erste-schritte'
  const L14 = 'L14-ueber-den-rand'

  it('"Fertig" checks the goals on the steered world and completes the level', () => {
    const { library, progress } = setup()
    const session = createLevelSession(L10, library, progress)
    const sim = () => session.simulation.getState()
    const level = findLevel(library.getState(), L10)?.level
    if (level === undefined) throw new Error('missing level')
    const automaton = session.program.getState().history.present.automaton
    session.session.getState().finishDirect()
    expect(
      currentWorldResult(session.session.getState().worldResults, 'main', automaton, level),
    ).toMatchObject({
      outcome: 'fail',
      steps: 0,
      failedCriteria: [{ type: 'noBlossomsRemaining' }],
    })
    expect(statusOf(progress.getState(), L10, 1)).toBe('inProgress')
    for (const action of ['move', 'move', 'move', 'pickBlossom'] as const) sim().directAction(action)
    expect(level.testCases[0]?.world.blossoms).toHaveLength(1)
    session.session.getState().finishDirect()
    expect(
      currentWorldResult(session.session.getState().worldResults, 'main', automaton, level)?.outcome,
    ).toBe('pass')
    expect(statusOf(progress.getState(), L10, 1)).toBe('completed')
  })

  it('"Schritt zurück" takes back actions; the step limit stops further actions', () => {
    const { library, progress } = setup()
    const session = createLevelSession(L14, library, progress)
    const sim = () => session.simulation.getState()
    sim().directAction('turnLeft')
    sim().directAction('turnLeft')
    expect(sim().practice?.panda.direction).toBe('west')
    sim().undoDirectAction()
    expect(sim().practice?.panda.direction).toBe('north')
    sim().undoDirectAction()
    expect(sim().practice).toBeUndefined()
    expect(sim().practiceActions).toBe(0)
    for (let i = 0; i < 6; i++) sim().directAction('turnLeft')
    expect(sim().practiceActions).toBe(4)
    expect(sim().practiceHistory).toHaveLength(4)
    sim().reset()
    expect(sim().practiceActions).toBe(0)
    expect(sim().practiceHistory).toEqual([])
  })

  it('a rejected action changes nothing and is not counted', () => {
    const { library, progress } = setup()
    const session = createLevelSession('L11-blueten-pflanzen', library, progress)
    const sim = () => session.simulation.getState()
    sim().directAction('pickBlossom')
    expect(sim().practiceError?.code).toBe('NO_BLOSSOM_HERE')
    expect(sim().practiceActions).toBe(0)
  })
})

describe('reference solutions of direct-control levels (ADR-035)', () => {
  it('turns a steered sequence into a program without sensors that solves the level', async () => {
    const { actionSequenceAutomaton } = await import('./level-session')
    const { checkLevel } = await import('../simulation/level-checker')
    const level = BUILTIN_LEVELS.find((l) => l.id === 'L12-um-die-ecke')
    if (level === undefined) throw new Error('missing level')
    const steps = ['move', 'turnRight', 'move', 'move', 'turnLeft', 'move', 'move', 'pickBlossom'] as const
    const result = checkLevel(level, actionSequenceAutomaton(steps))
    expect(result.ok && result.check.completed).toBe(true)
    // 20 actions per rule (PD-011): 60 steered actions fit in three states, far below 50 states.
    const long = actionSequenceAutomaton(Array.from({ length: 60 }, () => 'turnLeft' as const))
    expect(long.states).toHaveLength(3)
    expect(long.transitions.map((t) => t.actions.length)).toEqual([20, 20, 20])
    expect(long.transitions.map((t) => t.to)).toEqual(['S2', 'S3', 'STOP'])
    expect(actionSequenceAutomaton([]).transitions[0]?.actions).toEqual([])
  })
})
