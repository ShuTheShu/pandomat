// What the debugger shows about the runs of a nondeterministic acceptor (PD-079, ADR-135): the run
// chosen so far, the runs tried in „Selbst wählen“ and the rows of the Lauf-Tabelle. Display data
// only; the engine decides everything.
import { readWord } from '../core/acceptor'
import { acceptingRun, isJump, runsOf, setsOf, type RunPath } from '../core/nfa'
import type { Automaton, Word } from '../core/types'
import { recordAt } from '../simulation/history'
import { runViewOf, type Run } from '../simulation/run'

/** One state of a run and the position in the word where the run is in it (symbols read so far). */
export interface RunStop {
  readonly state: string
  readonly position: number
}

/** The states of the run chosen so far, with jumps as stops at the same position. */
export function chosenStops(run: Run): RunStop[] {
  const stops: RunStop[] = [{ state: run.config.automaton.startStateId, position: 0 }]
  for (let step = 1; step <= run.snapshot.step; step++) {
    const record = recordAt(run.history, step)
    if (record === undefined) break
    const before = stops.at(-1)?.position ?? 0
    stops.push({ state: record.toStateId, position: record.actions.length === 0 ? before : before + 1 })
  }
  return stops
}

/** A run tried in „Selbst wählen“: its stops and how it ended. */
export interface TriedRun {
  readonly stops: readonly RunStop[]
  /** `over`: the run had no rule for the next symbol (`runOver`). */
  readonly outcome: 'accept' | 'reject' | 'over'
}

/** The tried run of a finished chosen run; undefined while it goes on or for any other run. */
export function triedRunOf(run: Run): TriedRun | undefined {
  const { snapshot } = run
  if (runViewOf(run.config) !== 'choose' || snapshot.status !== 'haltedNormally') return undefined
  const outcome =
    snapshot.haltReason === 'runOver' ? 'over' : snapshot.verdict === 'accept' ? 'accept' : 'reject'
  return { stops: chosenStops(run), outcome }
}

/** Two tried runs are the same run when they visit the same states at the same positions. */
export const triedRunKey = (r: TriedRun): string =>
  `${r.stops.map((s) => `${s.state}@${String(s.position)}`).join(',')}|${r.outcome}`

/**
 * „Finde alle Läufe“ (PD-088): the key of every run of the word, as `triedRunKey` names a run played
 * with „Selbst wählen“. A word is done when each of them has been played.
 */
export function allRunKeys(a: Automaton, word: Word): string[] {
  return runsOf(a, word).runs.map((path) =>
    triedRunKey({
      stops: stopsOf(a, path),
      outcome: path.over ? 'over' : path.accepted ? 'accept' : 'reject',
    }),
  )
}

/** The word an acceptor run reads, as a key (tried runs belong to one word and one program). */
export function wordKey(run: Run): string {
  return (readWord(run.config.initialWorld) ?? []).join(',')
}

/** The stops of a run of `runsOf`: each state with the position where the run is in it. */
export function stopsOf(a: Automaton, path: RunPath): RunStop[] {
  const jumps = new Set(a.transitions.filter(isJump).map((t) => t.id))
  const stops: RunStop[] = [{ state: path.states[0] ?? a.startStateId, position: 0 }]
  path.moves.forEach((move, i) => {
    const before = stops.at(-1)?.position ?? 0
    stops.push({
      state: path.states[i + 1] ?? move.to,
      position: jumps.has(move.transitionId) ? before : before + 1,
    })
  })
  return stops
}

/** One row of the Lauf-Tabelle: the states of a run in each column (position 0 … n). */
export interface RunTableRow {
  /** Per column the states the run is in there, in order (more than one after a jump). */
  readonly cells: readonly (readonly string[])[]
  /** The run is over in this column (no rule for the next symbol). */
  readonly overAt?: number
  readonly accepted: boolean
}

function rowOf(stops: readonly RunStop[], columns: number, over: boolean, accepted: boolean): RunTableRow {
  const cells: string[][] = Array.from({ length: columns }, () => [])
  for (const stop of stops) cells[stop.position]?.push(stop.state)
  const last = stops.at(-1)?.position ?? 0
  return { cells, accepted, ...(over ? { overAt: last + 1 } : {}) }
}

/** The tried runs as rows. */
export function triedRows(tried: readonly TriedRun[], word: Word): RunTableRow[] {
  return tried.map((r) => rowOf(r.stops, word.length + 1, r.outcome === 'over', r.outcome === 'accept'))
}

/** All runs of the word as rows, the sets per column, and how many runs there are. */
export interface AllRuns {
  readonly rows: readonly RunTableRow[]
  readonly count: number
  /** More runs than the count limit: `count` is a lower bound. */
  readonly more: boolean
  /** The set of states per column; shorter when no state is left. */
  readonly sets: readonly (readonly string[])[]
}

export function allRuns(a: Automaton, word: Word): AllRuns {
  const list = runsOf(a, word)
  const { start, steps } = setsOf(a, word)
  return {
    rows: list.runs.map((r) => rowOf(stopsOf(a, r), word.length + 1, r.over, r.accepted)),
    count: list.count,
    more: list.more,
    sets: [start.states, ...steps.map((s) => s.to)],
  }
}

/** The run to Ja shown after an all-runs simulation with Ja (states in order), or undefined. */
export function runToYes(run: Run): readonly string[] | undefined {
  const { snapshot, config } = run
  if (runViewOf(config) !== 'all' || snapshot.verdict !== 'accept') return undefined
  const word = readWord(config.initialWorld)
  return word === undefined ? undefined : acceptingRun(config.automaton, word)?.states
}

/** The transitions of the run to Ja, for lighting up the graph. */
export function runToYesMoves(run: Run): readonly string[] {
  const { snapshot, config } = run
  if (runViewOf(config) !== 'all' || snapshot.verdict !== 'accept') return []
  const word = readWord(config.initialWorld)
  return word === undefined
    ? []
    : (acceptingRun(config.automaton, word)?.moves.map((m) => m.transitionId) ?? [])
}

/** The transitions of the run chosen so far. */
export function chosenMoves(run: Run): readonly string[] {
  const moves: string[] = []
  for (let step = 1; step <= run.snapshot.step; step++) {
    const record = recordAt(run.history, step)
    if (record !== undefined) moves.push(record.transitionId)
  }
  return moves
}

/** What graph and table mark for a run of a nondeterministic acceptor (PD-079). */
export interface RunMarks {
  /** Every current state („Alle Läufe“). */
  readonly stateIds: readonly string[]
  /** Every rule and jump the last step took. */
  readonly transitionIds: readonly string[]
  /** The run to Ja after „Ja“ (10.18) or the run chosen so far: drawn as one path. */
  readonly litTransitionIds: readonly string[]
  /** The rules and jumps the next step waits for („Selbst wählen“). */
  readonly choiceIds: readonly string[]
}

/** The marks of a run; undefined for every run that is not of a nondeterministic acceptor. */
export function runMarks(run: Run): RunMarks | undefined {
  const view = runViewOf(run.config)
  if (view === undefined) return undefined
  const { snapshot } = run
  const set = snapshot.lastStep?.set
  const transitionIds =
    set === undefined
      ? snapshot.lastStep === undefined
        ? []
        : [snapshot.lastStep.transitionId]
      : [...set.moves, ...set.jumps].map((m) => m.transitionId)
  return {
    stateIds: view === 'all' ? (snapshot.stateIds ?? []) : [snapshot.stateId],
    transitionIds,
    litTransitionIds: view === 'all' ? runToYesMoves(run) : chosenMoves(run),
    choiceIds: (snapshot.choices ?? []).flatMap((c) => (c.kind === 'rule' ? [c.transition.id] : [])),
  }
}

export { runViewOf, recordAt }
