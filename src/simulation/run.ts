// Interactive run with status model, history and immutable snapshots
// (diagnostics-and-run-status.md §7, PD-005, PD-006, ADR-028). The clock that drives `running`
// lives outside core/simulation; here every operation is a pure function Run -> Run.
import { DEFAULT_ACCEPTOR_CONTEXT, type AcceptorContext } from '../core/acceptor'
import { isAcceptor, validateAutomaton, type ProgramRules } from '../core/automaton'
import { error, type Diagnostic } from '../core/diagnostics'
import { LIMITS, STOP_STATE_ID } from '../core/limits'
import type { Automaton, Verdict, World } from '../core/types'
import { validateWorld } from '../core/world'
import { endOfWordOutcome, missingRuleOutcome, type AcceptorEnd, type HaltReason } from './acceptor-run'
import { appendStep, createHistory, recordAt, truncateHistory, worldAt, type History } from './history'
import { executeStep, type StepRecord } from './step'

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
  /** Acceptors: verdict and reason when the run halted normally (PD-012). */
  readonly verdict?: Verdict
  readonly haltReason?: HaltReason
}

export interface RunConfig {
  readonly automaton: Automaton
  readonly initialWorld: World
  readonly maxSteps: number
  /** Alphabet and help stage of an acceptor; ignored for Mealy automata. */
  readonly acceptor?: AcceptorContext
  /** Rules of the level, e.g. one action per rule (PD-011). */
  readonly rules?: ProgramRules
}

export interface Run {
  readonly config: RunConfig
  readonly snapshot: Snapshot
  readonly history: History
  /** Set when the program changed during the run (PD-006): only history viewing and reset remain. */
  readonly stale: boolean
  /**
   * The snapshot that ended the recorded run (halted, error, step limit). Jumping back to its step
   * restores it, so the debugger never offers another step after the end (no step from STOP, no
   * step beyond `maxSteps`, the diagnostic or verdict stays visible).
   */
  readonly end?: Snapshot
}

export type CreateRunResult =
  { readonly ok: true; readonly run: Run } | { readonly ok: false; readonly errors: readonly Diagnostic[] }

function initialSnapshot(config: RunConfig): Snapshot {
  return { step: 0, stateId: config.automaton.startStateId, world: config.initialWorld, status: 'ready' }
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
      stale: false,
    },
  }
}

const withStatus = (run: Run, status: RunStatus): Run => ({ ...run, snapshot: { ...run.snapshot, status } })

/** Sets the new current snapshot after a step; remembers it as the end when it ends the run. */
function advanced(run: Run, history: History, snapshot: Snapshot): Run {
  const next = { config: run.config, stale: run.stale, history, snapshot }
  return isTerminal(snapshot.status) ? { ...next, end: snapshot } : next
}

/** ready/paused -> running. The external clock then calls `stepForward` repeatedly. */
export function start(run: Run): Run {
  if (run.stale || (run.snapshot.status !== 'ready' && run.snapshot.status !== 'paused')) return run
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
    stale: run.stale,
    snapshot: initialSnapshot(run.config),
    history: createHistory(run.config.initialWorld),
  }
}

export function markStale(run: Run): Run {
  return run.stale ? run : { ...pause(run), stale: true }
}

/**
 * Executes one step. From `running` the run stays `running`, otherwise it becomes `paused`, unless
 * the step ends it (`haltedNormally`, `error`, `stepLimitExceeded`). Terminal or stale runs are
 * unchanged. A step after stepping back discards the previous future.
 */
export function stepForward(run: Run): Run {
  const { snapshot, config } = run
  // Defensive: no step from a terminal snapshot or from STOP (game-semantics §6.1).
  if (run.stale || isTerminal(snapshot.status) || snapshot.stateId === STOP_STATE_ID) return run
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

/** Read-only view of any recorded step (0..history length). */
export function snapshotAt(run: Run, step: number): Snapshot {
  if (run.end?.step === step) return run.end
  const world = worldAt(run.history, step)
  const lastStep = recordAt(run.history, step)
  const stateId = lastStep?.toStateId ?? run.config.automaton.startStateId
  return lastStep === undefined
    ? { step, stateId, world, status: 'paused' }
    : { step, stateId, world, status: 'paused', lastStep }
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
