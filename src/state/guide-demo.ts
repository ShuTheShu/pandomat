// "Vorführung" (tester feedback, ADR-045): before learners build a program with new concepts
// themselves, the panda shows it once. The demo plays the steps of the level's guide with the real
// editor commands in a session of its own: nothing is saved and no progress counts. Afterwards the
// learner's own, untouched session comes back.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { currentGuideStep, type GuideStep, type LevelGuide } from '../core/guide'
import { STOP_STATE_ID } from '../core/limits'
import type { Level } from '../core/types'
import { createLevelSession, currentWorldResult, type LevelSession } from './level-session'
import type { LevelLibraryStore } from './level-library'
import { createProgressStore } from './progress'
import type { ProgramEditorStore } from './program-editor'
import { currentAutomaton } from './program-editor'
import type { Speed } from './simulation'

/**
 * Does in the program what a building step asks for, like a learner who follows the guide.
 * Returns false for steps that are not about the program (confirm, run, test).
 */
export function followGuideStep(step: GuideStep, program: StoreApi<ProgramEditorStore>): boolean {
  const s = program.getState()
  const a = currentAutomaton(s)
  const stateId = (i: number) => a.states[i]?.id ?? ''
  const ruleId = (state: number, rule: number) =>
    a.transitions.filter((t) => t.from === stateId(state))[rule]?.id ?? ''
  const d = step.done
  switch (d.type) {
    case 'stateCount':
      for (let n = a.states.length; n < d.min; n++) program.getState().addState()
      return true
    case 'sensors': {
      const selected = a.states[d.state]?.selectedSensors ?? []
      for (const sensor of new Set([...selected, ...d.sensors]))
        if (selected.includes(sensor) !== d.sensors.includes(sensor)) s.toggleSensor(stateId(d.state), sensor)
      return true
    }
    case 'ruleCount':
      s.addTransition(stateId(d.state))
      return true
    case 'condition':
      s.setCondition(ruleId(d.state, d.rule), d.sensor, d.value)
      return true
    case 'action': {
      const id = ruleId(d.state, d.rule)
      const index = d.index ?? 0
      const rule = a.transitions.find((t) => t.id === id)
      if (d.action === null) {
        // No action from here on: remove the rest of the sequence.
        for (let i = (rule?.actions.length ?? 0) - 1; i >= index; i--)
          program.getState().setActionAt(id, i, undefined)
      } else program.getState().setActionAt(id, Math.min(index, rule?.actions.length ?? 0), d.action)
      return true
    }
    case 'target':
      s.setTarget(ruleId(d.state, d.rule), d.to < 0 ? STOP_STATE_ID : stateId(d.to))
      return true
    case 'stateName':
      s.renameState(stateId(d.state), d.name)
      return true
    case 'symbolTarget':
      // A state that does not exist yet comes with „+ Neuer Zustand“, as the learner makes it.
      if (a.states[d.to] === undefined) s.setSymbolTargetToNewState(stateId(d.state), d.symbol)
      else s.setSymbolTarget(stateId(d.state), d.symbol, stateId(d.to))
      return true
    case 'accepting':
      s.setAccepting(stateId(d.state), d.value)
      return true
    case 'rule':
      if (a.states[d.to] === undefined) s.addAcceptorRuleToNewState(stateId(d.state), d.read)
      else s.addAcceptorRule(stateId(d.state), d.read, stateId(d.to))
      return true
    case 'confirm':
    case 'ran':
    case 'passed':
      return false
  }
}

export type DemoTick = 'acted' | 'waiting' | 'finished'

/**
 * One step of the demo: waits while the panda walks, otherwise does the current step of the guide.
 * The caller decides the pace (the UI waits so the step can be read before it happens).
 */
export function demoTick(level: Level, guide: LevelGuide, demo: LevelSession, speed: Speed): DemoTick {
  const { program, simulation, session } = demo
  const automaton = currentAutomaton(program.getState())
  const sim = simulation.getState()
  const running = sim.run?.snapshot.status === 'running'
  const ran = sim.run !== undefined && sim.run.history.length > 0
  const state = session.getState()
  const result = currentWorldResult(state.worldResults, state.selectedTestCaseId, automaton, level)
  const index = currentGuideStep(
    guide,
    automaton,
    { ran, passed: result?.outcome === 'pass' },
    new Set(state.guideConfirmed),
  )
  const step = guide.steps[index]
  if (step === undefined) return 'finished'
  if (running) return 'waiting'
  if (followGuideStep(step, program)) return 'acted'
  switch (step.done.type) {
    case 'confirm':
      session.getState().confirmGuideStep(index)
      return 'acted'
    case 'ran':
      sim.stepForward()
      return 'acted'
    default:
      // A failed demo test would repeat forever: then the demo stops here.
      if (result !== undefined) return 'finished'
      sim.setSpeed(speed)
      session.getState().testSelected()
      return 'acted'
  }
}

export interface DemoState {
  /** Level whose demo is shown; undefined when none runs. */
  readonly levelId: string | undefined
  readonly session: LevelSession | undefined
  readonly playing: boolean
  /** Every step is done (ADR-102): the page says where the learner's own turn begins. */
  readonly finished: boolean
}

export interface DemoActions {
  start(levelId: string): void
  setPlaying(playing: boolean): void
  /** The demo has nothing left to do; it stays on screen until the learner ends it. */
  finish(): void
  stop(): void
}

export type DemoStore = DemoState & DemoActions

export function createDemoStore(library: StoreApi<LevelLibraryStore>) {
  return createStore<DemoStore>()((set, get) => ({
    levelId: undefined,
    session: undefined,
    playing: false,
    finished: false,
    start: (levelId) => {
      get().session?.dispose()
      // Its own progress store: a passed demo test never completes the level.
      const session = createLevelSession(levelId, library, createProgressStore())
      set({ levelId, session, playing: true, finished: false })
    },
    setPlaying: (playing) => {
      set({ playing })
    },
    finish: () => {
      if (get().session !== undefined) set({ playing: false, finished: true })
    },
    stop: () => {
      get().session?.dispose()
      set({ levelId: undefined, session: undefined, playing: false, finished: false })
    },
  }))
}
