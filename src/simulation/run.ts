// Interactive run with status model, history and immutable snapshots
// (diagnostics-and-run-status.md §7, PD-005, PD-006, ADR-028). The clock that drives `running`
// lives outside core/simulation; here every operation is a pure function Run -> Run.
import { DEFAULT_ACCEPTOR_CONTEXT, isEndOfWord, type AcceptorContext } from '../core/acceptor'
import { applyActions } from '../core/actions'
import { findState, isAcceptor, validateAutomaton, type ProgramRules } from '../core/automaton'
import { error, type Diagnostic } from '../core/diagnostics'
import { LIMITS, STOP_STATE_ID } from '../core/limits'
import { choicesAt, isNondeterministic, readSymbol, setVerdict, startSet, type Choice } from '../core/nfa'
import { readSensor } from '../core/sensors'
import type { Automaton, RunView, Verdict, World, WordSymbol } from '../core/types'
import { validateWorld } from '../core/world'
import { endOfWordOutcome, missingRuleOutcome, type AcceptorEnd, type HaltReason } from './acceptor-run'
import { appendStep, createHistory, recordAt, truncateHistory, worldAt, type History } from './history'
import { executeStep, type FailedStep, type StepRecord } from './step'

export type RunStatus =
  'ready' | 'running' | 'paused' | 'haltedNormally' | 'stoppedByUser' | 'error' | 'stepLimitExceeded'

export const TERMINAL_STATUSES: readonly RunStatus[] = [
  'haltedNormally',
  'stoppedByUser',
  'error',
  'stepLimitExceeded',
]

export function isTerminal(status: RunStatus): boolean {
  return TERMINAL_STATUSES.includes(status)
}

/** Immutable snapshot shown by the debugger (game-semantics §7). */
export interface Snapshot {
  readonly step: number
  readonly stateId: string
  readonly world: World
  readonly status: RunStatus
  /** The step that led to this snapshot (undefined for step 0). */
  readonly lastStep?: StepRecord
  /** Runtime diagnostic when `status` is `error`. */
  readonly diagnostic?: Diagnostic
  /**
   * With `error` from a failing action (PD-049): the step that failed, with the world where the
   * panda got stuck. `world` stays the world before the step (full rollback, PD-005).
   */
  readonly failedStep?: FailedStep
  /**
   * Acceptors: verdict and reason when the run halted normally (PD-012). With „Selbst wählen“
   * (PD-079) the verdict of the one chosen run, not of the automaton.
   */
  readonly verdict?: Verdict
  readonly haltReason?: HaltReason
  /**
   * Nondeterministic acceptors following all runs (PD-079): the current set of states, in program
   * order; `stateId` is its first state, or '' when no state is left.
   */
  readonly stateIds?: readonly string[]
  /** „Selbst wählen“ (PD-079): the choices the next step waits for (rules, jumps, ending the run). */
  readonly choices?: readonly Choice[]
}

export interface RunConfig {
  readonly automaton: Automaton
  readonly initialWorld: World
  readonly maxSteps: number
  /** Alphabet and level rule of an acceptor; ignored for Mealy automata. */
  readonly acceptor?: AcceptorContext
  /** Rules of the level, e.g. one action per rule (PD-011). */
  readonly rules?: ProgramRules
  /** Nondeterministic acceptors (PD-079): choose one run or follow all runs; missing = `all`. */
  readonly runView?: RunView
}

export interface Run {
  readonly config: RunConfig
  readonly snapshot: Snapshot
  readonly history: History
  /**
   * The snapshot that ended the recorded run (halted, error, step limit). Jumping back to its step
   * restores it, so the debugger never offers another step after the end (no step from STOP, no
   * step beyond `maxSteps`, the diagnostic or verdict stays visible).
   */
  readonly end?: Snapshot
}

export type CreateRunResult =
  { readonly ok: true; readonly run: Run } | { readonly ok: false; readonly errors: readonly Diagnostic[] }

/** How a run follows a nondeterministic acceptor (PD-079); undefined for every other program. */
export function runViewOf(config: RunConfig): RunView | undefined {
  if (!isAcceptor(config.automaton) || !isNondeterministic(config.acceptor)) return undefined
  return config.runView ?? 'all'
}

/** The symbol under the panda; undefined at the end of the word. */
function symbolAt(world: World): WordSymbol | undefined {
  return isEndOfWord(world) ? undefined : (readSensor(world, 'blossomKind') as WordSymbol)
}

/** The choices a step from `stateId` waits for; undefined when there is nothing to choose. */
function pendingChoices(automaton: Automaton, stateId: string, world: World): Choice[] | undefined {
  const options = choicesAt(automaton, stateId, symbolAt(world))
  return options.length > 1 ? options : undefined
}

/** Adds what a snapshot of a nondeterministic acceptor shows: the set or the waiting choices. */
function decorate(config: RunConfig, snapshot: Snapshot): Snapshot {
  const view = runViewOf(config)
  if (view === 'all') {
    const stateIds = snapshot.lastStep?.set?.to ?? startSet(config.automaton).states
    return { ...snapshot, stateId: stateIds[0] ?? '', stateIds }
  }
  if (view === 'choose' && !isTerminal(snapshot.status)) {
    const choices = pendingChoices(config.automaton, snapshot.stateId, snapshot.world)
    return choices === undefined ? snapshot : { ...snapshot, choices }
  }
  return snapshot
}

function initialSnapshot(config: RunConfig): Snapshot {
  const snapshot: Snapshot = {
    step: 0,
    stateId: config.automaton.startStateId,
    world: config.initialWorld,
    status: 'ready',
  }
  return decorate(config, snapshot)
}

/** Creates a run on immutable copies; automata or worlds with errors are not startable (PD-006). */
export function createRun(config: RunConfig): CreateRunResult {
  const acceptor = config.acceptor ?? DEFAULT_ACCEPTOR_CONTEXT
  // Beds of acceptors are generated and may be wider than stored worlds (PD-012).
  const bed =
    isAcceptor(config.automaton) &&
    config.initialWorld.height === 3 &&
    config.initialWorld.width <= LIMITS.wordLengthMax + 2
  const worldErrors = validateWorld(config.initialWorld).filter(
    (d) => !(bed && d.code === 'WORLD_SIZE_OUT_OF_RANGE'),
  )
  const errors = [...validateAutomaton(config.automaton, acceptor, config.rules).errors, ...worldErrors]
  if (
    !Number.isInteger(config.maxSteps) ||
    config.maxSteps < LIMITS.maxStepsMin ||
    config.maxSteps > LIMITS.maxStepsMax
  ) {
    errors.push(
      error(
        'LIMIT_EXCEEDED',
        { kind: 'automaton' },
        { limit: 'maxSteps', actual: config.maxSteps, max: LIMITS.maxStepsMax },
      ),
    )
  }
  if (errors.length > 0) return { ok: false, errors }
  // Detached copy: later edits of the source documents cannot reach the running simulation.
  const frozen = JSON.parse(JSON.stringify(config)) as RunConfig
  return {
    ok: true,
    run: {
      config: frozen,
      snapshot: initialSnapshot(frozen),
      history: createHistory(frozen.initialWorld),
    },
  }
}

const withStatus = (run: Run, status: RunStatus): Run => ({ ...run, snapshot: { ...run.snapshot, status } })

/** Sets the new current snapshot after a step; remembers it as the end when it ends the run. */
function advanced(run: Run, history: History, snapshot: Snapshot): Run {
  const next = { config: run.config, history, snapshot }
  return isTerminal(snapshot.status) ? { ...next, end: snapshot } : next
}

/** ready/paused -> running. The external clock then calls `stepForward` repeatedly. */
export function start(run: Run): Run {
  if (run.snapshot.status !== 'ready' && run.snapshot.status !== 'paused') return run
  return withStatus(run, 'running')
}

export function pause(run: Run): Run {
  return run.snapshot.status === 'running' ? withStatus(run, 'paused') : run
}

/** Manual stop; never counts as `haltedNormally`. */
export function stop(run: Run): Run {
  const { status } = run.snapshot
  return status === 'running' || status === 'paused' ? withStatus(run, 'stoppedByUser') : run
}

/** Back to the defined initial snapshot, not to the last edited world. */
export function reset(run: Run): Run {
  return {
    config: run.config,
    snapshot: initialSnapshot(run.config),
    history: createHistory(run.config.initialWorld),
  }
}

/**
 * Executes one step. From `running` the run stays `running`, otherwise it becomes `paused`, unless
 * the step ends it (`haltedNormally`, `error`, `stepLimitExceeded`). Terminal runs are
 * unchanged. A step after stepping back discards the previous future.
 */
export function stepForward(run: Run, choice?: string): Run {
  const { snapshot, config } = run
  // Defensive: no step from a terminal snapshot or from STOP (game-semantics §6.1).
  if (isTerminal(snapshot.status) || snapshot.stateId === STOP_STATE_ID) return run
  const view = runViewOf(config)
  if (view === 'all') return stepAllRuns(run)
  if (view === 'choose') return stepChosenRun(run, choice)
  const acceptor = isAcceptor(config.automaton) ? (config.acceptor ?? DEFAULT_ACCEPTOR_CONTEXT) : undefined
  const ended = (base: Snapshot, end: AcceptorEnd): Snapshot =>
    end.status === 'error'
      ? { ...base, status: 'error', diagnostic: end.diagnostic }
      : { ...base, status: 'haltedNormally', verdict: end.verdict, haltReason: end.haltReason }
  // The empty word ends the run before any step; so does a word read to the end.
  if (acceptor !== undefined) {
    const end = endOfWordOutcome(config.automaton, acceptor, snapshot.stateId, snapshot.world, snapshot.step)
    if (end !== undefined) {
      return advanced(run, truncateHistory(run.history, snapshot.step), ended(snapshot, end))
    }
  }
  const nextStep = snapshot.step + 1
  const outcome = executeStep(config.automaton, snapshot.stateId, snapshot.world, nextStep)
  if (!outcome.ok) {
    if (acceptor !== undefined) {
      const end = missingRuleOutcome(acceptor, outcome.diagnostic)
      return advanced(run, truncateHistory(run.history, snapshot.step), ended(snapshot, end))
    }
    // The failed step is not recorded (PD-005); the history ends with the last successful step.
    return advanced(run, truncateHistory(run.history, snapshot.step), {
      ...snapshot,
      status: 'error',
      diagnostic: outcome.diagnostic,
      ...(outcome.failed === undefined ? {} : { failedStep: outcome.failed }),
    })
  }
  const { record, world } = outcome
  const history = appendStep(truncateHistory(run.history, snapshot.step), record, world)
  const status: RunStatus =
    record.toStateId === STOP_STATE_ID
      ? 'haltedNormally'
      : nextStep >= config.maxSteps
        ? 'stepLimitExceeded'
        : snapshot.status === 'running'
          ? 'running'
          : 'paused'
  const next: Snapshot = { step: nextStep, stateId: record.toStateId, world, status, lastStep: record }
  // An acceptor answers as soon as the last symbol is read, without waiting for another step.
  if (acceptor !== undefined) {
    const end = endOfWordOutcome(config.automaton, acceptor, next.stateId, next.world, nextStep)
    if (end !== undefined) return advanced(run, history, ended(next, end))
  }
  return advanced(run, history, next)
}

/** The status after a step that does not end the run. */
function statusAfter(run: Run, nextStep: number): RunStatus {
  if (nextStep >= run.config.maxSteps) return 'stepLimitExceeded'
  return run.snapshot.status === 'running' ? 'running' : 'paused'
}

/**
 * The end of a run that follows all runs (PD-079, game-semantics §5b): at the end of the word Ja if a
 * current state is a Ja-state; before it Nein once no state is left.
 */
function allRunsEnd(
  automaton: Automaton,
  states: readonly string[],
  world: World,
): Partial<Snapshot> | undefined {
  if (isEndOfWord(world)) {
    return { status: 'haltedNormally', verdict: setVerdict(automaton, states), haltReason: 'endOfWord' }
  }
  if (states.length === 0) return { status: 'haltedNormally', verdict: 'reject', haltReason: 'noStateLeft' }
  return undefined
}

/** One step from one set of states to the next: every current state reads the symbol at once. */
function stepAllRuns(run: Run): Run {
  const { snapshot, config } = run
  const automaton = config.automaton
  const states = snapshot.stateIds ?? []
  const before = allRunsEnd(automaton, states, snapshot.world)
  if (before !== undefined) {
    return advanced(run, truncateHistory(run.history, snapshot.step), { ...snapshot, ...before })
  }
  const nextStep = snapshot.step + 1
  const symbol = readSensor(snapshot.world, 'blossomKind') as WordSymbol
  const set = readSymbol(automaton, states, symbol)
  const moved = applyActions(snapshot.world, ['move'])
  if (!moved.ok) {
    const diagnostic = error(
      moved.failure.code,
      { kind: 'automaton' },
      { ...moved.failure.params, step: nextStep },
    )
    return advanced(run, truncateHistory(run.history, snapshot.step), {
      ...snapshot,
      status: 'error',
      diagnostic,
    })
  }
  const record = {
    step: nextStep,
    fromStateId: set.from[0] ?? '',
    toStateId: set.to[0] ?? '',
    transitionId: set.moves[0]?.transitionId ?? '',
    sensorValues: { blossomKind: symbol },
    actions: ['move'] as const,
    set,
  }
  const history = appendStep(truncateHistory(run.history, snapshot.step), record, moved.world)
  const next: Snapshot = {
    step: nextStep,
    stateId: set.to[0] ?? '',
    stateIds: set.to,
    world: moved.world,
    status: statusAfter(run, nextStep),
    lastStep: record,
  }
  return advanced(run, history, { ...next, ...allRunsEnd(automaton, set.to, moved.world) })
}

/**
 * The end of the one chosen run (PD-079): with no rule and no jump left it is over before the end
 * of the word, or it ends in its state at the end. The verdict is the verdict of this run.
 */
function chosenRunEnd(automaton: Automaton, stateId: string, world: World): Partial<Snapshot> | undefined {
  const symbol = symbolAt(world)
  if (choicesAt(automaton, stateId, symbol).length > 0) return undefined
  if (symbol !== undefined) return { status: 'haltedNormally', verdict: 'reject', haltReason: 'runOver' }
  const verdict = findState(automaton, stateId)?.accepting === true ? 'accept' : 'reject'
  return { status: 'haltedNormally', verdict, haltReason: 'endOfWord' }
}

/**
 * One step of the chosen run: the only possible move, or the one the learner chose (a rule id, a
 * jump id or `end`). Without a needed choice the run waits; a choice is input, so the step stays
 * deterministic and atomic.
 */
function stepChosenRun(run: Run, choice: string | undefined): Run {
  const { snapshot, config } = run
  const automaton = config.automaton
  const symbol = symbolAt(snapshot.world)
  const options = choicesAt(automaton, snapshot.stateId, symbol)
  const before = chosenRunEnd(automaton, snapshot.stateId, snapshot.world)
  if (before !== undefined) {
    return advanced(run, truncateHistory(run.history, snapshot.step), { ...snapshot, ...before })
  }
  const pick =
    options.length === 1
      ? options[0]
      : options.find((o) => (o.kind === 'end' ? choice === 'end' : o.transition.id === choice))
  if (pick === undefined) {
    const status = snapshot.status === 'running' ? 'paused' : snapshot.status
    return { ...run, snapshot: { ...snapshot, status, choices: options } }
  }
  if (pick.kind === 'end') {
    const verdict = findState(automaton, snapshot.stateId)?.accepting === true ? 'accept' : 'reject'
    const ended: { -readonly [K in keyof Snapshot]: Snapshot[K] } = {
      ...snapshot,
      status: 'haltedNormally',
      verdict,
      haltReason: 'endOfWord',
    }
    delete ended.choices
    return advanced(run, truncateHistory(run.history, snapshot.step), ended)
  }
  const t = pick.transition
  const nextStep = snapshot.step + 1
  const moved = applyActions(snapshot.world, t.actions)
  if (!moved.ok) {
    const diagnostic = error(
      moved.failure.code,
      { kind: 'transition', id: t.id },
      { ...moved.failure.params, step: nextStep },
    )
    return advanced(run, truncateHistory(run.history, snapshot.step), {
      ...snapshot,
      status: 'error',
      diagnostic,
    })
  }
  const record = {
    step: nextStep,
    fromStateId: snapshot.stateId,
    toStateId: t.to,
    transitionId: t.id,
    sensorValues: symbol === undefined ? {} : { blossomKind: symbol },
    actions: t.actions,
  }
  const history = appendStep(truncateHistory(run.history, snapshot.step), record, moved.world)
  const next: Snapshot = {
    step: nextStep,
    stateId: t.to,
    world: moved.world,
    status: statusAfter(run, nextStep),
    lastStep: record,
  }
  const end = chosenRunEnd(automaton, t.to, moved.world)
  return advanced(run, history, end === undefined ? decorate(config, next) : { ...next, ...end })
}

/** Read-only view of any recorded step (0..history length). */
export function snapshotAt(run: Run, step: number): Snapshot {
  if (run.end?.step === step) return run.end
  const world = worldAt(run.history, step)
  const lastStep = recordAt(run.history, step)
  const stateId = lastStep?.toStateId ?? run.config.automaton.startStateId
  const snapshot: Snapshot =
    lastStep === undefined
      ? { step, stateId, world, status: 'paused' }
      : { step, stateId, world, status: 'paused', lastStep }
  return decorate(run.config, snapshot)
}

/** Restores the previous snapshot exactly; the run is then `paused` (also from terminal statuses). */
export function stepBack(run: Run): Run {
  if (run.snapshot.step === 0) return run
  return { ...run, snapshot: snapshotAt(run, run.snapshot.step - 1) }
}

/**
 * Jumps to any recorded step (debugger history slider). The run is then `paused`; the future stays
 * available until a new step is executed (game-semantics §7). Out-of-range steps are clamped.
 */
export function jumpTo(run: Run, step: number): Run {
  const target = Math.max(0, Math.min(run.history.length, Math.round(step)))
  if (target === run.snapshot.step && run.snapshot.status === 'paused') return run
  return { ...run, snapshot: snapshotAt(run, target) }
}
