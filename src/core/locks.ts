// Edit locks of levels with a start program (PD-034, ADR-096). Locks compare the learner's program
// with the start program by state and rule ids; editor commands keep ids, so a change of one cell is a
// change of exactly one id. Renaming states and moving nodes are always allowed.
import { isAcceptor, isJump } from './automaton'
import { error, type Diagnostic, type DiagnosticTarget } from './diagnostics'
import {
  SENSORS,
  type Automaton,
  type AutomatonState,
  type EditKind,
  type EditLocks,
  type SensorId,
  type Transition,
} from './types'

const sameList = <T>(a: readonly T[], b: readonly T[]): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i])

const sensorsOf = (s: AutomatonState): string[] => SENSORS.filter((x) => s.selectedSensors.includes(x))

/** Same conditions on `sensors`; by default on every sensor either rule mentions. */
function sameConditions(a: Transition, b: Transition, sensors?: readonly SensorId[]): boolean {
  const keys = sensors ?? SENSORS.filter((k) => k in a.conditions || k in b.conditions)
  return keys.every((k) => a.conditions[k] === b.conditions[k])
}

/**
 * Sensors a state selects both in the start program and now. Conditions on a sensor that was added
 * or removed belong to the change of sensors (`setSelectedSensors` adds them as „egal“).
 */
function commonSensors(start: Automaton, current: Automaton, stateId: string): SensorId[] {
  const before = start.states.find((s) => s.id === stateId)?.selectedSensors ?? []
  const now = current.states.find((s) => s.id === stateId)?.selectedSensors ?? []
  return SENSORS.filter((x) => before.includes(x) && now.includes(x))
}

/** One difference between start program and current program, by kind of change. */
export interface ProgramChange {
  readonly kind: EditKind
  readonly target: DiagnosticTarget
}

/** Every change from `start` to `current`, at most one per kind and element. */
export function programChanges(start: Automaton, current: Automaton): ProgramChange[] {
  const changes: ProgramChange[] = []
  const startStates = new Map(start.states.map((s) => [s.id, s]))
  const currentStates = new Map(current.states.map((s) => [s.id, s]))
  for (const s of current.states)
    if (!startStates.has(s.id)) changes.push({ kind: 'addStates', target: { kind: 'state', id: s.id } })
  for (const s of start.states) {
    const now = currentStates.get(s.id)
    const target = { kind: 'state', id: s.id } as const
    if (now === undefined) {
      changes.push({ kind: 'removeStates', target })
      continue
    }
    if (!sameList(sensorsOf(s), sensorsOf(now))) changes.push({ kind: 'sensors', target })
    if (s.accepting !== now.accepting) changes.push({ kind: 'accepting', target })
  }
  // A new start state changes where every run begins: it counts as a change of targets.
  if (start.startStateId !== current.startStateId)
    changes.push({ kind: 'targets', target: { kind: 'automaton' } })
  const startRules = new Map(start.transitions.map((t) => [t.id, t]))
  const currentRules = new Map(current.transitions.map((t) => [t.id, t]))
  // An acceptor's jump is a kind of change of its own (PD-096): a level may allow only jumps.
  const acceptor = isAcceptor(start) || isAcceptor(current)
  const jumpRule = (t: Transition) => acceptor && isJump(t)
  for (const t of current.transitions)
    if (!startRules.has(t.id))
      changes.push({ kind: jumpRule(t) ? 'jumps' : 'addRules', target: { kind: 'transition', id: t.id } })
  for (const t of start.transitions) {
    const now = currentRules.get(t.id)
    const target = { kind: 'transition', id: t.id } as const
    const jump = jumpRule(t)
    if (now === undefined) {
      changes.push({ kind: jump ? 'jumps' : 'removeRules', target })
      continue
    }
    // A rule that moved to another state is a different rule: one change, nothing more.
    if (now.from !== t.from) {
      changes.push({ kind: jump ? 'jumps' : 'removeRules', target })
      continue
    }
    if (!sameConditions(t, now, commonSensors(start, current, t.from)))
      changes.push({ kind: 'conditions', target })
    if (!sameList(t.actions, now.actions)) changes.push({ kind: 'actions', target })
    if (t.to !== now.to) changes.push({ kind: jump && jumpRule(now) ? 'jumps' : 'targets', target })
  }
  return changes
}

/** Same source, target, actions and conditions. */
function sameRule(a: Transition, b: Transition | undefined): boolean {
  if (b === undefined) return false
  return a.from === b.from && a.to === b.to && sameList(a.actions, b.actions) && sameConditions(a, b)
}

/** States and rules a learner may not touch at all (`lockedStates`, `lockedRules`). */
function lockedElementChanged(start: Automaton, current: Automaton, locks: EditLocks): Diagnostic[] {
  const out: Diagnostic[] = []
  for (const id of locks.lockedStates ?? []) {
    const before = start.states.find((s) => s.id === id)
    const now = current.states.find((s) => s.id === id)
    if (before === undefined) continue
    const rulesBefore = start.transitions.filter((t) => t.from === id)
    const rulesNow = current.transitions.filter((t) => t.from === id)
    const rulesSame =
      rulesBefore.length === rulesNow.length &&
      rulesBefore.every((t) => {
        return sameRule(
          t,
          rulesNow.find((x) => x.id === t.id),
        )
      })
    const same =
      now !== undefined &&
      sameList(sensorsOf(before), sensorsOf(now)) &&
      before.accepting === now.accepting &&
      rulesSame
    if (!same) out.push(error('LOCKED_PART_CHANGED', { kind: 'state', id }, { lock: 'state' }))
  }
  for (const id of locks.lockedRules ?? []) {
    const before = start.transitions.find((t) => t.id === id)
    const now = current.transitions.find((t) => t.id === id)
    if (before === undefined) continue
    if (!sameRule(before, now))
      out.push(error('LOCKED_PART_CHANGED', { kind: 'transition', id }, { lock: 'rule' }))
  }
  return out
}

/**
 * Every lock the current program breaks, as `LOCKED_PART_CHANGED` (param `lock`: the kind of change,
 * `state` or `rule`). A broken lock blocks completion, not running (PD-034).
 */
export function locksRespected(
  start: Automaton,
  current: Automaton,
  locks: EditLocks | undefined,
): Diagnostic[] {
  if (locks === undefined) return []
  const editable = locks.editable
  const byKind =
    editable === undefined
      ? []
      : programChanges(start, current)
          .filter((c) => !editable.includes(c.kind))
          .map((c) => error('LOCKED_PART_CHANGED', c.target, { lock: c.kind }))
  return [...byKind, ...lockedElementChanged(start, current, locks)]
}

const diagnosticKey = (d: Diagnostic): string =>
  `${d.code}|${d.target.kind}|${d.target.id ?? ''}|${String(d.params.lock ?? '')}`

/** Lock violations of `next` that `previous` did not have yet: the editor refuses such an edit. */
export function newLockViolations(
  start: Automaton,
  previous: Automaton,
  next: Automaton,
  locks: EditLocks | undefined,
): Diagnostic[] {
  const before = new Set(locksRespected(start, previous, locks).map(diagnosticKey))
  return locksRespected(start, next, locks).filter((d) => !before.has(diagnosticKey(d)))
}

/** True if the learner may change this kind of thing at all (UI: show a control or read-only text). */
export function kindEditable(locks: EditLocks | undefined, kind: EditKind): boolean {
  return locks?.editable === undefined || locks.editable.includes(kind)
}

/** True if this state of the start program is locked as a whole. */
export function stateLocked(locks: EditLocks | undefined, stateId: string): boolean {
  return locks?.lockedStates?.includes(stateId) === true
}

/** True if this rule is locked, by itself or through its state. */
export function ruleLocked(locks: EditLocks | undefined, rule: Pick<Transition, 'id' | 'from'>): boolean {
  return locks?.lockedRules?.includes(rule.id) === true || stateLocked(locks, rule.from)
}

/** Cells that differ from the start program („geändert“ badges); derived, never stored. */
export function changedTargets(start: Automaton, current: Automaton): Set<string> {
  return new Set(programChanges(start, current).map((c) => `${c.target.kind}:${c.target.id ?? ''}`))
}

/** Ids in `lockedStates`/`lockedRules` that the start program does not contain (level validation). */
export function missingLockTargets(start: Automaton, locks: EditLocks): string[] {
  const states = new Set(start.states.map((s) => s.id))
  const rules = new Set(start.transitions.map((t) => t.id))
  return [
    ...(locks.lockedStates ?? []).filter((id) => !states.has(id)),
    ...(locks.lockedRules ?? []).filter((id) => !rules.has(id)),
  ]
}
