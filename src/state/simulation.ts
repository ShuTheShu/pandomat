// Sandbox simulation controller: runs on immutable snapshots, owns the clock for `running`
// (diagnostics-and-run-status.md §7, PD-005, PD-006, ADR-028). Core/simulation stay clock-free.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { applyAction } from '../core/actions'
import { error } from '../core/diagnostics'
import type { Diagnostic } from '../core/diagnostics'
import { LIMITS } from '../core/limits'
import type { AcceptorContext } from '../core/acceptor'
import type { ProgramRules } from '../core/automaton'
import type { ActionId, Automaton, RunView, World } from '../core/types'
import { runTrail, stepTrails, trailOf, type TrailMark } from '../simulation/trail'
import {
  createRun,
  isTerminal,
  jumpTo,
  pause,
  start,
  stepBack,
  stepForward,
  stop,
  type Run,
} from '../simulation/run'
import { triedRunKey, triedRunOf, wordKey, type TriedRun } from './runs'

export const SPEEDS = ['slow', 'normal', 'fast', 'veryFast', 'max'] as const
export type Speed = (typeof SPEEDS)[number]

/**
 * Milliseconds per action (a step with n actions takes n of them, ADR-103); `max` runs many steps
 * per tick without animation.
 */
export const SPEED_INTERVAL: Readonly<Record<Speed, number>> = {
  slow: 1000,
  normal: 500,
  fast: 200,
  veryFast: 60,
  max: 16,
}
const MAX_STEPS_PER_TICK = 500

/** Share of an action's time its animation takes; the rest is a short rest before the next one. */
const ANIMATION_SHARE = 0.8

/**
 * Time from one step to the next while running: one interval per action, so a step with three
 * actions plays three actions one after another (tester feedback #27, ADR-103), and a step without
 * an action takes no time (owner feedback 2026-11-27, ADR-108). The step itself stays one atomic
 * step of the engine.
 */
export function stepInterval(speed: Speed, actions: number): number {
  return speed === 'max' ? SPEED_INTERVAL.max : SPEED_INTERVAL[speed] * actions
}

/** Animation time of one action at a speed. */
export function actionAnimationMs(speed: Speed): number {
  return Math.round(SPEED_INTERVAL[speed] * ANIMATION_SHARE)
}

/** Intermediate worlds of the last forward step: one frame per executed action (for animation). */
export interface StepAnimation {
  readonly id: number
  /** Step whose snapshot the animation ends in. */
  readonly step: number
  readonly frames: readonly World[]
  /**
   * Paw trail per frame (same length as `frames`): a mark appears when its action is played, not at
   * the start of the step (ADR-108). Missing for direct control, which has one action per frame pair.
   */
  readonly trails?: readonly (readonly TrailMark[])[]
}

export interface SimulationState {
  readonly run: Run | undefined
  readonly speed: Speed
  readonly maxSteps: number
  /** Why the last start attempt was refused (validation errors of program or world). */
  readonly startErrors: readonly Diagnostic[]
  readonly animation: StepAnimation | undefined
  /** The last run was dropped because program or garden changed (ADR-103); until the next run or reset. */
  readonly discarded: boolean
  /** Direct control (PD-009): practice copy of the world, never the edited world. */
  readonly practice: World | undefined
  /** Worlds before each successful direct action, oldest first ("Schritt zurück", paw trail). */
  readonly practiceHistory: readonly World[]
  /** The successful direct actions in order (reference solution of direct-control levels). */
  readonly practiceLog: readonly ActionId[]
  readonly practiceActions: number
  readonly practiceError: Diagnostic | undefined
  /**
   * Nondeterministic acceptors (PD-079): the view the learner switched to; undefined means the
   * level's start view (`SimulationSources.runView`).
   */
  readonly runView: RunView | undefined
  /** Runs finished in „Selbst wählen“, per program and word (the Lauf-Tabelle counts them). */
  readonly tried: readonly TriedRunEntry[]
}

/** A tried run with the program and word it belongs to. */
export interface TriedRunEntry {
  /** The program as canonical text: a rebuilt but equal program keeps its tried runs. */
  readonly program: string
  readonly word: string
  readonly run: TriedRun
}

const programKeys = new WeakMap<Automaton, string>()
function programKey(a: Automaton): string {
  let key = programKeys.get(a)
  if (key === undefined) {
    key = JSON.stringify(a)
    programKeys.set(a, key)
  }
  return key
}

export interface SimulationSources {
  readonly world: () => World
  readonly automaton: () => Automaton
  /** Fixed step limit (level test worlds, PD-005); the sandbox limit is editable when omitted. */
  readonly maxSteps?: () => number
  /** Maximum number of direct actions (direct-control levels, ADR-035); unlimited when omitted. */
  readonly practiceLimit?: () => number | undefined
  /** Alphabet and level rule when the program is an acceptor (PD-012). */
  readonly acceptor?: () => AcceptorContext | undefined
  /** Rules of the level for its programs, e.g. one action per rule (PD-011). */
  readonly rules?: () => ProgramRules
  /** The view a nondeterministic acceptor starts in (PD-079); `all` when omitted. */
  readonly runView?: () => RunView | undefined
  /** Errors that keep the program from running although its automaton is valid: an unfinished pattern (PD-081). */
  readonly blocked?: () => readonly Diagnostic[]
}

export interface SimulationActions {
  play(): void
  pause(): void
  stepForward(): void
  /** „Selbst wählen“ (PD-079): one step with the chosen rule or jump, or `'end'`. */
  choose(choice: string): void
  /** Switches between „Selbst wählen“ and „Alle Läufe“; the run starts over. */
  setRunView(view: RunView): void
  /** The view the next run starts in: the learner's choice, else the level's, else „Alle Läufe“. */
  startView(): RunView
  /** Creates the run at step 0 if there is none (the Lauf-Tabelle needs the word and program). */
  prepare(): void
  stepBack(): void
  stop(): void
  reset(): void
  jumpTo(step: number): void
  /**
   * Shows the run at `step`, also beyond the steps played so far (it steps on without animation);
   * stops early at the end of the run. The Lauf-Tabelle („Ganzer Lauf“) and „Mitlaufen“ use it.
   */
  seek(step: number): void
  setSpeed(speed: Speed): void
  setMaxSteps(maxSteps: number): void
  /**
   * Drops the run, so the debugger starts over with the current program and garden (tester feedback
   * #17, ADR-103). A practice copy of direct control stays.
   */
  discardRun(): void
  /** Applies one action to the practice copy (created from the source world on first use). */
  directAction(action: ActionId): void
  /** Takes back the last direct action. */
  undoDirectAction(): void
  /** One clock tick (called by the timer while running). */
  tick(): void
}

export type SimulationStore = SimulationState & SimulationActions

let animationCounter = 0

/** Still running after a step without an action. */
const silent = (run: Run): boolean =>
  run.snapshot.status === 'running' && run.snapshot.lastStep?.actions.length === 0

/** The actions a step carried out: all of them, or those before the failing one (PD-049). */
function stepActions(run: Run): readonly ActionId[] | undefined {
  const failed = run.snapshot.failedStep
  if (failed !== undefined) return failed.actions.slice(0, failed.actionIndex)
  return run.snapshot.lastStep?.actions
}

/**
 * Frames for animating one step: the world before and after each action. A failed step plays up to
 * the place where the panda got stuck.
 */
export function stepFrames(before: World, run: Run): readonly World[] | undefined {
  const actions = stepActions(run)
  if (actions === undefined) return undefined
  const frames: World[] = [before]
  let current = before
  for (const action of actions) {
    const result = applyAction(current, action)
    if (!result.ok) return undefined
    current = result.world
    frames.push(current)
  }
  return frames
}

export function createSimulationStore(sources: SimulationSources): StoreApi<SimulationStore> {
  let timer: ReturnType<typeof setTimeout> | undefined

  const store = createStore<SimulationStore>()((set, get) => {
    const ensureRun = (): Run | undefined => {
      const existing = get().run
      if (existing !== undefined) return existing
      const acceptor = sources.acceptor?.()
      const rules = sources.rules?.()
      const runView = get().runView ?? sources.runView?.()
      const blocked = sources.blocked?.() ?? []
      if (blocked.length > 0) {
        set({ startErrors: blocked })
        return undefined
      }
      const created = createRun({
        automaton: sources.automaton(),
        initialWorld: sources.world(),
        maxSteps: sources.maxSteps?.() ?? get().maxSteps,
        ...(acceptor === undefined ? {} : { acceptor }),
        ...(rules === undefined ? {} : { rules }),
        ...(runView === undefined ? {} : { runView }),
      })
      if (!created.ok) {
        set({ startErrors: created.errors })
        return undefined
      }
      set({
        run: created.run,
        discarded: false,
        startErrors: [],
        practice: undefined,
        practiceHistory: [],
        practiceLog: [],
        practiceActions: 0,
        practiceError: undefined,
      })
      return created.run
    }

    /** One engine step; with `animate` also its frames (the store update is left to the caller). */
    const advance = (
      run: Run,
      animate: boolean,
      choice?: string,
    ): Pick<SimulationState, 'animation'> & { run: Run } => {
      const before = run.snapshot.world
      const next = stepForward(run, choice)
      if (
        !animate ||
        next === run ||
        (next.snapshot.status === 'error' && next.snapshot.failedStep === undefined)
      )
        return { run: next, animation: get().animation }
      const frames = stepFrames(before, next)
      const actions = stepActions(next) ?? []
      animationCounter += 1
      return {
        run: next,
        animation:
          frames === undefined
            ? undefined
            : {
                id: animationCounter,
                step: next.snapshot.step,
                frames,
                trails: stepTrails(cachedRunTrail(run), before, actions),
              },
      }
    }

    // „Start“ was pressed and not paused since (PD-097): a run that waits for a choice goes on once
    // the learner chose, instead of waiting for „Fortsetzen“.
    let playing = false
    return {
      run: undefined,
      speed: 'normal',
      maxSteps: LIMITS.defaultSandboxMaxSteps,
      startErrors: [],
      animation: undefined,
      discarded: false,
      practice: undefined,
      practiceHistory: [],
      practiceLog: [],
      practiceActions: 0,
      practiceError: undefined,
      runView: undefined,
      tried: [],
      play: () => {
        const run = ensureRun()
        playing = run !== undefined
        if (run !== undefined) set({ run: start(run) })
      },
      pause: () => {
        playing = false
        const run = get().run
        if (run !== undefined) set({ run: pause(run) })
      },
      stepForward: () => {
        playing = false
        const run = ensureRun()
        if (run === undefined) return
        set(advance(run.snapshot.status === 'running' ? pause(run) : run, true))
      },
      choose: (choice) => {
        const run = ensureRun()
        if (run === undefined) return
        const next = advance(run.snapshot.status === 'running' ? pause(run) : run, true, choice)
        set(playing && next.run.snapshot.status === 'paused' ? { ...next, run: start(next.run) } : next)
      },
      startView: () => get().runView ?? sources.runView?.() ?? 'all',
      prepare: () => {
        ensureRun()
      },
      setRunView: (view) => {
        playing = false
        set({ runView: view, run: undefined, animation: undefined, startErrors: [] })
      },
      stepBack: () => {
        playing = false
        const run = get().run
        if (run !== undefined) set({ run: stepBack(run), animation: undefined })
      },
      stop: () => {
        playing = false
        const run = get().run
        if (run !== undefined) set({ run: stop(run) })
      },
      reset: () => {
        playing = false
        set({
          run: undefined,
          startErrors: [],
          animation: undefined,
          discarded: false,
          practice: undefined,
          practiceHistory: [],
          practiceLog: [],
          practiceActions: 0,
          practiceError: undefined,
        })
      },
      jumpTo: (step) => {
        const run = get().run
        if (run !== undefined) set({ run: jumpTo(run, step), animation: undefined })
      },
      seek: (step) => {
        const created = ensureRun()
        if (created === undefined) return
        let run = created.snapshot.status === 'running' ? pause(created) : created
        if (step <= run.history.length) {
          set({ run: jumpTo(run, step), animation: undefined })
          return
        }
        run = jumpTo(run, run.history.length)
        while (run.snapshot.step < step && !isTerminal(run.snapshot.status)) {
          const next = stepForward(run)
          if (next === run) break
          run = next
        }
        set({ run, animation: undefined })
      },
      setSpeed: (speed) => {
        set({ speed })
      },
      setMaxSteps: (maxSteps) => {
        if (!Number.isInteger(maxSteps) || maxSteps < LIMITS.maxStepsMin || maxSteps > LIMITS.maxStepsMax)
          return
        // A changed limit applies to the next run; a running one keeps its snapshot of the settings.
        set({ maxSteps })
      },
      directAction: (action) => {
        if (get().run !== undefined) return
        const limit = sources.practiceLimit?.()
        if (limit !== undefined && get().practiceActions >= limit) return
        const before = get().practice ?? sources.world()
        const result = applyAction(before, action)
        if (!result.ok) {
          const params = { ...result.failure.params, step: get().practiceActions + 1 }
          set({ practice: before, practiceError: error(result.failure.code, { kind: 'world' }, params) })
          return
        }
        animationCounter += 1
        set({
          practice: result.world,
          practiceHistory: [...get().practiceHistory, before],
          practiceLog: [...get().practiceLog, action],
          practiceActions: get().practiceActions + 1,
          practiceError: undefined,
          animation: { id: animationCounter, step: -1, frames: [before, result.world] },
        })
      },
      undoDirectAction: () => {
        const history = get().practiceHistory
        const previous = history.at(-1)
        if (previous === undefined || get().run !== undefined) return
        set({
          practice: history.length === 1 ? undefined : previous,
          practiceHistory: history.slice(0, -1),
          practiceLog: get().practiceLog.slice(0, -1),
          practiceActions: get().practiceActions - 1,
          practiceError: undefined,
          animation: undefined,
        })
      },
      discardRun: () => {
        if (get().run !== undefined) set({ run: undefined, animation: undefined, discarded: true })
      },
      tick: () => {
        let run = get().run
        if (run?.snapshot.status !== 'running') return
        if (get().speed === 'max') {
          for (let i = 0; i < MAX_STEPS_PER_TICK && run.snapshot.status === 'running'; i++)
            run = advance(run, false).run
          set({ run, animation: undefined })
        } else {
          // Steps without an action take no time (ADR-108): they run on within the same tick, up to
          // the next step with an action, which is then played. The debugger still records each one.
          let update = advance(run, true)
          for (let i = 0; i < MAX_STEPS_PER_TICK && silent(update.run); i++)
            update = advance(update.run, true)
          set(update)
        }
      },
    }
  })

  // The clock runs only while the status is `running`. Each wait lasts as long as the step just made
  // needs to be played: one interval per action (#27, ADR-103).
  const syncClock = (state: SimulationStore, previous?: SimulationStore) => {
    const running = state.run?.snapshot.status === 'running'
    const intervalChanged = previous !== undefined && previous.speed !== state.speed
    if (timer !== undefined && (!running || intervalChanged)) {
      clearTimeout(timer)
      timer = undefined
    }
    if (running && timer === undefined) {
      const actions = state.run.snapshot.lastStep?.actions.length ?? 0
      timer = setTimeout(
        () => {
          // `timer` stays set during the tick, so the store updates of the tick schedule nothing.
          store.getState().tick()
          timer = undefined
          syncClock(store.getState())
        },
        stepInterval(state.speed, actions),
      )
    }
  }
  // A chosen run that ends goes into the Lauf-Tabelle of its program and word (PD-079), once.
  const rememberTriedRun = (state: SimulationStore, previous: SimulationStore) => {
    const run = state.run
    if (run === undefined || run === previous.run) return
    const tried = triedRunOf(run)
    if (tried === undefined) return
    const entry = { program: programKey(run.config.automaton), word: wordKey(run), run: tried }
    const key = triedRunKey(tried)
    const same = (e: TriedRunEntry) =>
      e.program === entry.program && e.word === entry.word && triedRunKey(e.run) === key
    if (!state.tried.some(same)) store.setState({ tried: [...state.tried, entry] })
  }
  store.subscribe((state, previous) => {
    syncClock(state, previous)
    rememberTriedRun(state, previous)
  })
  return store
}

/** True when the world shown should be the simulation snapshot rather than the editable world. */
export function simulationActive(s: SimulationState): boolean {
  return s.run !== undefined
}

export function runFinished(s: SimulationState): boolean {
  return s.run !== undefined && isTerminal(s.run.snapshot.status)
}

// Re-exported for the UI, which may not import simulation/ directly (ADR-019).
export { isTerminal, type Run, type RunStatus } from '../simulation/run'

const EMPTY_TRAIL: readonly TrailMark[] = []
const runTrails = new WeakMap<object, readonly TrailMark[]>()
const practiceTrails = new WeakMap<object, readonly TrailMark[]>()

/** Trail of the step a run shows, cached per snapshot. */
function cachedRunTrail(run: Run): readonly TrailMark[] {
  let trail = runTrails.get(run.snapshot)
  if (trail === undefined) {
    trail = runTrail(run)
    runTrails.set(run.snapshot, trail)
  }
  return trail
}

/**
 * Paw trail of what the world currently shows (ADR-035): the running snapshot or the practice copy.
 * Cached per snapshot / practice log, so selectors get stable references.
 */
export function simulationTrail(s: SimulationState): readonly TrailMark[] {
  const run = s.run
  if (run !== undefined) return cachedRunTrail(run)
  const start = s.practiceHistory[0]
  if (start === undefined) return EMPTY_TRAIL
  let trail = practiceTrails.get(s.practiceLog)
  if (trail === undefined) {
    trail = trailOf(start, s.practiceLog)
    practiceTrails.set(s.practiceLog, trail)
  }
  return trail
}

/** The runs tried for the word and program of a run (PD-079), in the order they were played. */
export function triedRunsFor(tried: readonly TriedRunEntry[], run: Run): readonly TriedRun[] {
  const word = wordKey(run)
  const program = programKey(run.config.automaton)
  return tried.filter((e) => e.program === program && e.word === word).map((e) => e.run)
}
