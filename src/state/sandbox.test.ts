import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorld } from '../core/world-commands'
import { parseHash } from './navigation'
import {
  createProgramEditorStore,
  currentAutomaton,
  currentProgram,
  initialProgramEditorState,
  layoutOf,
  programRedoAvailable,
  programReport,
  programUndoAvailable,
} from './program-editor'
import { createSandbox } from './sandbox'
import { actionAnimationMs, simulationTrail, stepFrames, stepInterval } from './simulation'
import { createWorldEditorStore, initialWorldEditorState } from './world-editor'

/** Sandbox with a 5×3 world and a walker: move until a rock is ahead, then stop. */
function walkerSandbox() {
  const world = createWorldEditorStore(initialWorldEditorState(createWorld(6, 3)))
  world.getState().applyTool({ x: 5, y: 1 }) // rock (default tool)
  world.getState().selectTool('panda')
  world.getState().applyTool({ x: 0, y: 1 })
  world.getState().faceDirection('east')
  const program = createProgramEditorStore()
  const p = () => program.getState()
  p().toggleSensor('s1', 'rockFront') // t1: rockFront = true, t2: rockFront = false (PD-046)
  p().setTarget('t2', 's1')
  p().setAction('t2', 'move')
  return createSandbox(world, program)
}

describe('program editor store', () => {
  it('starts with one state and its rule; new states get generated names, a rule and the selection', () => {
    const store = createProgramEditorStore()
    const s = () => store.getState()
    expect(currentAutomaton(s()).states).toEqual([{ id: 's1', name: 'Zustand 1', selectedSensors: [] }])
    const stops = { to: 'STOP', conditions: {}, actions: [] }
    expect(currentAutomaton(s()).transitions).toEqual([{ id: 't1', from: 's1', ...stops }])
    s().addState()
    expect(currentAutomaton(s()).states[1]).toEqual({ id: 's2', name: 'Zustand 2', selectedSensors: [] })
    expect(s().selection).toEqual({ kind: 'state', id: 's2' })
    expect(currentAutomaton(s()).transitions[1]).toEqual({ id: 't2', from: 's2', ...stops })
    // Every case already has its rule: „+ Regel“ adds nothing (PD-046).
    s().addTransition('s2')
    expect(currentAutomaton(s()).transitions).toHaveLength(2)
    s().removeState('s2')
    expect(s().selection).toBeUndefined()
    expect(currentAutomaton(s()).transitions).toEqual([{ id: 't1', from: 's1', ...stops }])
  })

  it('a new arrow in the graph redirects the first rule that does nothing yet (PD-046)', () => {
    const store = createProgramEditorStore()
    const s = () => store.getState()
    s().addState()
    s().toggleSensor('s1', 'rockFront')
    s().addTransition('s1', 's2')
    expect(s().selection).toEqual({ kind: 'transition', id: 't1' })
    s().addTransition('s1', 's1')
    s().setAction('t1', 'move')
    s().setAction('t3', 'move')
    expect(currentAutomaton(s()).transitions.map((t) => [t.id, t.from, t.to])).toEqual([
      ['t1', 's1', 's2'],
      ['t3', 's1', 's1'],
      ['t2', 's2', 'STOP'],
    ])
    s().addTransition('s1', 's2')
    expect(s().rejection?.code).toBe('ALL_CASES_HAVE_RULES')
  })

  it('edits rules, keeps rejections, undoes and redoes; layout moves are undoable', () => {
    const store = createProgramEditorStore()
    const s = () => store.getState()
    s().setAction('t1', 'move')
    s().setAction('t1', 'turnLeft')
    s().setTarget('t1', 's1')
    s().renameState('s1', 'Laufen')
    expect(currentAutomaton(s()).transitions[0]).toMatchObject({ to: 's1', actions: ['turnLeft'] })
    s().setAction('t1', undefined)
    s().removeState('s1')
    expect(s().rejection?.code).toBe('CANNOT_REMOVE_LAST_STATE')
    s().dismissRejection()
    expect(s().rejection).toBeUndefined()
    s().moveNode('s1', { x: 10.4, y: 20.6 }, 'drag-1')
    s().moveNode('s1', { x: 30, y: 40 }, 'drag-1')
    s().moveNode('s1', { x: 30, y: 40 })
    expect(currentProgram(s()).layout.s1).toEqual({ x: 30, y: 40 })
    s().undo()
    expect(currentProgram(s()).layout.s1).toBeUndefined()
    expect(programRedoAvailable(s())).toBe(true)
    s().redo()
    expect(currentProgram(s()).layout.s1).toEqual({ x: 30, y: 40 })
    expect(programUndoAvailable(s())).toBe(true)
  })

  it('splits a rule with several actions into single steps where a level allows one action, undoably (PD-011)', () => {
    const store = createProgramEditorStore({
      ...initialProgramEditorState(),
      rules: { maxActionsPerRule: 1 },
    })
    const s = () => store.getState()
    // Three actions in one rule: in a level with one action per rule it loads, but cannot run.
    const legacy = currentAutomaton(s())
    store.setState({
      history: {
        ...s().history,
        present: {
          ...currentProgram(s()),
          automaton: {
            ...legacy,
            transitions: legacy.transitions.map((t) => ({ ...t, actions: ['move', 'turnLeft', 'move'] })),
          },
        },
      },
    })
    expect(programReport(s()).errors.map((e) => e.code)).toEqual(['MULTIPLE_ACTIONS'])
    s().splitActions('t1')
    const split = currentAutomaton(s())
    expect(programReport(s()).errors).toEqual([])
    expect(split.states.map((st) => st.name)).toEqual([
      'Zustand 1',
      'Zustand 1 · Schritt 2',
      'Zustand 1 · Schritt 3',
    ])
    expect(split.transitions.map((t) => [t.from, t.actions, t.to])).toEqual([
      ['s1', ['move'], 's2'],
      ['s2', ['turnLeft'], 's3'],
      ['s3', ['move'], 'STOP'],
    ])
    // An auto-arranged diagram stays auto-arranged and shows the chain from left to right.
    expect(currentProgram(s()).layout).toEqual({})
    const layout = layoutOf(currentProgram(s()))
    expect([layout.s1?.x, layout.s2?.x, layout.s3?.x, layout.STOP?.x]).toEqual([0, 480, 960, 960])
    expect(layout.STOP?.y).toBeGreaterThan(layout.s3?.y ?? 0)
    s().undo()
    expect(currentAutomaton(s()).transitions[0]?.actions).toHaveLength(3)
  })

  it('keeps every shown position on the first move and arranges again on request (ADR-039)', () => {
    const store = createProgramEditorStore()
    const s = () => store.getState()
    s().addState()
    s().setTarget('t1', 's2')
    const shown = layoutOf(currentProgram(s()))
    s().moveNode('s2', { x: 900, y: 300 })
    expect(currentProgram(s()).layout).toEqual({ ...shown, s2: { x: 900, y: 300 } })
    // A new state goes next to its neighbour, the others stay where they are.
    s().addState()
    s().setTarget('t2', 's3')
    const after = layoutOf(currentProgram(s()))
    expect(after.s1).toEqual(shown.s1)
    expect(after.s3).toEqual({ x: 1380, y: 300 })
    s().arrange()
    expect(currentProgram(s()).layout).toEqual({})
    s().undo()
    expect(currentProgram(s()).layout.s2).toEqual({ x: 900, y: 300 })
  })

  it('reports validation once per automaton and gives default positions to new nodes', () => {
    const store = createProgramEditorStore()
    const s = () => store.getState()
    expect(programReport(s())).toBe(programReport(s()))
    expect(programReport(s()).warnings).toEqual([])
    s().addState()
    s().addState()
    s().addState()
    // Without stored positions the diagram arranges itself (ADR-039): nothing is stored, and no
    // two nodes share a spot.
    expect(currentProgram(s()).layout).toEqual({})
    const spots = Object.values(layoutOf(currentProgram(s()))).map((p) => `${String(p.x)}/${String(p.y)}`)
    expect(spots).toHaveLength(5)
    expect(new Set(spots).size).toBe(5)
    s().select({ kind: 'transition', id: 'nope' })
    expect(s().selection).toBeUndefined()
    s().select({ kind: 'state', id: 's3' })
    s().setStart('s3')
    s().toggleSensor('s3', 'onBlossom')
    const rulesOfS3 = () => currentAutomaton(s()).transitions.filter((t) => t.from === 's3')
    expect(rulesOfS3().map((t) => t.conditions)).toEqual([{ onBlossom: true }, { onBlossom: false }])
    s().setCondition(rulesOfS3()[0]?.id ?? '', 'onBlossom', 'any')
    expect(rulesOfS3().map((t) => t.conditions)).toEqual([{ onBlossom: 'any' }])
    // A removed rule leaves its cases open; they get rules that stop again at once.
    s().removeTransition(rulesOfS3()[0]?.id ?? '')
    expect(currentAutomaton(s()).startStateId).toBe('s3')
    expect(rulesOfS3().map((t) => [t.conditions, t.to])).toEqual([
      [{ onBlossom: true }, 'STOP'],
      [{ onBlossom: false }, 'STOP'],
    ])
  })
})

describe('simulation controller', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('single steps with animation frames, steps back, resets', () => {
    const sb = walkerSandbox()
    const sim = () => sb.simulation.getState()
    sim().stepForward()
    expect(sim().run?.snapshot).toMatchObject({ step: 1, status: 'paused' })
    expect(sim().animation?.frames.map((w) => w.panda.x)).toEqual([0, 1])
    sim().stepBack()
    expect(sim().run?.snapshot.step).toBe(0)
    expect(sim().animation).toBeUndefined()
    sim().jumpTo(0)
    sim().reset()
    expect(sim().run).toBeUndefined()
  })

  it('runs on the clock until STOP and stops the clock afterwards', () => {
    const sb = walkerSandbox()
    const sim = () => sb.simulation.getState()
    sim().setSpeed('fast')
    sim().play()
    expect(sim().run?.snapshot.status).toBe('running')
    // Nothing to play before the first step: it follows at once (ADR-108).
    vi.advanceTimersByTime(0)
    expect(sim().run?.snapshot.step).toBe(1)
    vi.advanceTimersByTime(200 * 2)
    expect(sim().run?.snapshot.step).toBe(3)
    vi.advanceTimersByTime(200 * 10)
    expect(sim().run?.snapshot).toMatchObject({ status: 'haltedNormally', step: 5, stateId: 'STOP' })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('#27 a step with several actions takes one interval per action; a single step stays one step', () => {
    const sb = walkerSandbox()
    sb.program.getState().setActionAt('t2', 1, 'turnLeft')
    sb.program.getState().setActionAt('t2', 2, 'turnRight')
    const sim = () => sb.simulation.getState()
    const step = () => sim().run?.snapshot.step
    sim().setSpeed('fast')
    sim().play()
    vi.advanceTimersByTime(0)
    expect(step()).toBe(1)
    // One frame per action: the renderer plays them one after another.
    expect(sim().animation?.frames).toHaveLength(4)
    vi.advanceTimersByTime(599)
    expect(step()).toBe(1)
    vi.advanceTimersByTime(1)
    expect(step()).toBe(2)
    // A new speed applies to the next wait.
    sim().setSpeed('slow')
    vi.advanceTimersByTime(2999)
    expect(step()).toBe(2)
    vi.advanceTimersByTime(1)
    expect(step()).toBe(3)
    sim().pause()
    sim().stepForward()
    expect(sim().run?.snapshot).toMatchObject({ step: 4, status: 'paused' })
    expect(sim().run?.snapshot.lastStep?.actions).toEqual(['move', 'turnLeft', 'turnRight'])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('steps without an action take no time; the debugger still records each of them (ADR-108)', () => {
    // Zustand 1 hands over to Zustand 2 without an action; Zustand 2 walks back or stops at the rock.
    const sb = walkerSandbox()
    const p = () => sb.program.getState()
    p().addState()
    p().toggleSensor('s2', 'rockFront') // t3: rockFront = true, t4: rockFront = false
    p().setTarget('t2', 's2')
    p().setAction('t2', undefined)
    p().setTarget('t1', 's2')
    p().setTarget('t4', 's1')
    p().setAction('t4', 'move')
    const sim = () => sb.simulation.getState()
    sim().setSpeed('fast')
    sim().play()
    vi.advanceTimersByTime(0)
    // Step 1 (no action) and step 2 (move) in one tick; step 2 is played.
    expect(sim().run?.snapshot).toMatchObject({ step: 2, stateId: 's1' })
    expect(sim().animation).toMatchObject({ step: 2 })
    expect(sim().run?.snapshot.world.panda.x).toBe(1)
    vi.advanceTimersByTime(199)
    expect(sim().run?.snapshot.step).toBe(2)
    vi.advanceTimersByTime(1)
    expect(sim().run?.snapshot).toMatchObject({ step: 4, stateId: 's1' })
    vi.advanceTimersByTime(200 * 3)
    // The last steps (rock ahead → Zustand 2 → Stopp) have no action: the run ends without waiting.
    expect(sim().run?.snapshot).toMatchObject({ status: 'haltedNormally', step: 10, stateId: 'STOP' })
    expect(vi.getTimerCount()).toBe(0)
    // Single steps still stop after every step.
    sim().reset()
    sim().stepForward()
    expect(sim().run?.snapshot).toMatchObject({ step: 1, stateId: 's2', status: 'paused' })
  })

  it('a loop of steps without an action runs into the step limit without waiting', () => {
    const sb = walkerSandbox()
    sb.program.getState().setAction('t2', undefined)
    const sim = () => sb.simulation.getState()
    sim().setMaxSteps(50)
    sim().play()
    vi.advanceTimersByTime(0)
    expect(sim().run?.snapshot).toMatchObject({ status: 'stepLimitExceeded' })
  })

  it('the animation of a step carries the paw trail after each of its actions (ADR-108)', () => {
    const sb = walkerSandbox()
    sb.program.getState().appendAction('t2', 'turnLeft')
    sb.program.getState().appendAction('t2', 'turnRight')
    sb.program.getState().appendAction('t2', 'move')
    const sim = () => sb.simulation.getState()
    sim().stepForward()
    const animation = sim().animation
    expect(animation?.trails?.map((t) => t.map((m) => m.x))).toEqual([[], [0], [0], [0], [0, 1]])
    expect(animation?.trails?.at(-1)).toEqual(simulationTrail(sim()))
  })

  it('#27 stepInterval and actionAnimationMs', () => {
    expect(stepInterval('normal', 0)).toBe(0)
    expect(stepInterval('normal', 1)).toBe(500)
    expect(stepInterval('normal', 3)).toBe(1500)
    expect(stepInterval('max', 3)).toBe(16)
    expect(actionAnimationMs('slow')).toBe(800)
  })

  it('pause, manual stop and the max speed without animation', () => {
    const sb = walkerSandbox()
    const sim = () => sb.simulation.getState()
    sim().play()
    sim().pause()
    expect(sim().run?.snapshot.status).toBe('paused')
    expect(vi.getTimerCount()).toBe(0)
    sim().stop()
    expect(sim().run?.snapshot.status).toBe('stoppedByUser')
    sim().reset()
    sim().setSpeed('max')
    sim().play()
    vi.advanceTimersByTime(16)
    expect(sim().run?.snapshot.status).toBe('haltedNormally')
    expect(sim().animation).toBeUndefined()
  })

  it('refuses to start invalid programs and enforces the step limit setting', () => {
    const sb = walkerSandbox()
    const sim = () => sb.simulation.getState()
    // An older file with two rules for the same case; the editor itself never makes one (PD-046).
    const valid = currentAutomaton(sb.program.getState())
    const load = (automaton: typeof valid) => {
      sb.program.setState((s) => ({
        history: { ...s.history, present: { ...s.history.present, automaton } },
      }))
    }
    load({
      ...valid,
      transitions: valid.transitions.map((t) => ({ ...t, conditions: { rockFront: 'any' } })),
    })
    sim().play()
    expect(sim().run).toBeUndefined()
    expect(sim().startErrors.map((e) => e.code)).toEqual(['OVERLAPPING_TRANSITIONS'])
    load(valid)
    sim().setMaxSteps(0)
    sim().setMaxSteps(2)
    expect(sim().maxSteps).toBe(2)
    sim().stepForward()
    sim().stepForward()
    expect(sim().run?.snapshot.status).toBe('stepLimitExceeded')
  })

  it('#17 editing the program or world resets the debugger; layout moves do not', () => {
    const sb = walkerSandbox()
    const sim = () => sb.simulation.getState()
    sim().stepForward()
    sb.program.getState().moveNode('s1', { x: 5, y: 5 })
    expect(sim().run?.snapshot.step).toBe(1)
    // Also while running: the clock stops with the run.
    sim().play()
    sb.program.getState().setAction('t2', 'turnLeft')
    expect(sim().run).toBeUndefined()
    expect(sim().animation).toBeUndefined()
    expect(sim().discarded).toBe(true)
    sim().stepForward()
    sb.world.getState().selectTool('blossom')
    sb.world.getState().applyTool({ x: 3, y: 0 })
    expect(sim().run).toBeUndefined()
    // Undo is a change as well; without a run nothing happens. A new run clears the notice.
    sb.program.getState().undo()
    expect(sim().run).toBeUndefined()
    sim().stepForward()
    expect(sim().discarded).toBe(false)
  })

  it('#17 discarding a run keeps the practice copy of direct control', () => {
    const sb = walkerSandbox()
    const sim = () => sb.simulation.getState()
    sim().directAction('turnLeft')
    expect(sim().practice).toBeDefined()
    sb.program.getState().setAction('t2', 'turnLeft')
    expect(sim().practice).toBeDefined()
    expect(sim().practiceActions).toBe(1)
  })

  it('stepFrames returns one world per action and nothing without a last step', () => {
    const sb = walkerSandbox()
    const before = sb.world.getState().history.present
    sb.simulation.getState().stepForward()
    const run = sb.simulation.getState().run
    if (run === undefined) throw new Error('no run')
    expect(stepFrames(before, run)).toHaveLength(2)
    sb.simulation.getState().stepBack()
    const back = sb.simulation.getState().run
    if (back === undefined) throw new Error('no run')
    expect(stepFrames(before, back)).toBeUndefined()
  })
})

describe('sandbox routes', () => {
  it('opens the table first and knows every view', () => {
    expect(parseHash('#/sandbox').route).toEqual({ area: 'sandbox', view: 'table' })
    for (const view of ['world', 'table', 'graph', 'debugger']) {
      expect(parseHash(`#/sandbox/${view}`).route).toEqual({ area: 'sandbox', view })
    }
  })
})
