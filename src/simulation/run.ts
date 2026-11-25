// Interactive run with status model, history and immutable snapshots
// (diagnostics-and-run-status.md §7, PD-005, PD-006, ADR-028). The clock that drives `running`
// lives outside core/simulation; here every operation is a pure function Run -> Run.
import { validateAutomaton } from '../core/automaton'
import { error, type Diagnostic } from '../core/diagnostics'
import { LIMITS, STOP_STATE_ID } from '../core/limits'
import type { Automaton, World } from '../core/types'
import { validateWorld } from '../core/world'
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
}

export interface RunConfig {
  readonly automaton: Automaton
  readonly initialWorld: World
  readonly maxSteps: number
}

export interface Run {
  readonly config: RunConfig
  readonly snapshot: Snapshot
  readonly history: History
  /** Set when the program changed during the run (PD-006): only history viewing and reset remain. */
  readonly stale: boolean
}

export type CreateRunResult =
  { readonly ok: true; readonly run: Run } | { readonly ok: false; readonly errors: readonly Diagnostic[] }

function initialSnapshot(config: RunConfig): Snapshot {
  return { step: 0, stateId: config.automaton.startStateId, world: config.initialWorld, status: 'ready' }
}

/** Creates a run on immutable copies; automata or worlds with errors are not startable (PD-006). */
export function createRun(config: RunConfig): CreateRunResult {
  const errors = [...validateAutomaton(config.automaton).errors, ...validateWorld(config.initialWorld)]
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
  return { ...run, snapshot: initialSnapshot(run.config), history: createHistory(run.config.initialWorld) }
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
  if (run.stale || isTerminal(snapshot.status)) return run
  const nextStep = snapshot.step + 1
  const outcome = executeStep(config.automaton, snapshot.stateId, snapshot.world, nextStep)
  if (!outcome.ok) {
    return { ...run, snapshot: { ...snapshot, status: 'error', diagnostic: outcome.diagnostic } }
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
  return {
    ...run,
    history,
    snapshot: { step: nextStep, stateId: record.toStateId, world, status, lastStep: record },
  }
}

/** Read-only view of any recorded step (0..history length). */
export function snapshotAt(run: Run, step: number): Snapshot {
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
