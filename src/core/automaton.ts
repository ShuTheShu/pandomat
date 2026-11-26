// Mealy automaton: transition matching and two-phase validation
// (game-semantics §5, PD-006, diagnostics-and-run-status.md §3).
import { error, warning, type Diagnostic, type ValidationReport } from './diagnostics'
import { LIMITS, STOP_STATE_ID } from './limits'
import type { Automaton, AutomatonState, ConditionValue, SensorId, SensorValues, Transition } from './types'

function condition(t: Transition, sensor: SensorId): ConditionValue {
  return t.conditions[sensor] ?? 'any'
}

/** A transition matches if every selected sensor's condition is `any` or equals the sensor value. */
export function transitionMatches(
  t: Transition,
  selected: readonly SensorId[],
  values: SensorValues,
): boolean {
  return selected.every((sensor) => {
    const c = condition(t, sensor)
    return c === 'any' || c === values[sensor]
  })
}

/** Two rules overlap if for every selected sensor the values are equal or at least one is `any`. */
export function transitionsOverlap(a: Transition, b: Transition, selected: readonly SensorId[]): boolean {
  return selected.every((sensor) => {
    const ca = condition(a, sensor)
    const cb = condition(b, sensor)
    return ca === 'any' || cb === 'any' || ca === cb
  })
}

export function outgoingTransitions(automaton: Automaton, stateId: string): Transition[] {
  return automaton.transitions.filter((t) => t.from === stateId)
}

export function findState(automaton: Automaton, stateId: string): AutomatonState | undefined {
  return automaton.states.find((s) => s.id === stateId)
}

/** All 2^k assignments of the given sensors, in a fixed order. */
export function sensorAssignments(sensors: readonly SensorId[]): SensorValues[] {
  return sensors.reduce<SensorValues[]>(
    (acc, sensor) =>
      acc.flatMap((values) => [
        { ...values, [sensor]: true },
        { ...values, [sensor]: false },
      ]),
    [{}],
  )
}

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>()
  const dup = new Set<string>()
  for (const v of values) {
    if (seen.has(v)) dup.add(v)
    seen.add(v)
  }
  return [...dup]
}

/** Phase 1 only: structure, references, conditions and limits (used to accept work in progress). */
export function automatonStructureErrors(a: Automaton): Diagnostic[] {
  const errors: Diagnostic[] = []
  const automatonTarget = { kind: 'automaton' } as const
  const limit = (name: string, actual: number, max: number): void => {
    if (actual > max) errors.push(error('LIMIT_EXCEEDED', automatonTarget, { limit: name, actual, max }))
  }
  limit('statesMax', a.states.length, LIMITS.statesMax)
  for (const [from, count] of countBy(a.transitions.map((t) => t.from))) {
    if (count > LIMITS.transitionsPerStateMax) {
      errors.push(
        error(
          'LIMIT_EXCEEDED',
          { kind: 'state', id: from },
          {
            limit: 'transitionsPerStateMax',
            actual: count,
            max: LIMITS.transitionsPerStateMax,
          },
        ),
      )
    }
  }
  for (const t of a.transitions) {
    if (t.actions.length > LIMITS.actionsPerTransitionFileMax) {
      errors.push(
        error(
          'LIMIT_EXCEEDED',
          { kind: 'transition', id: t.id },
          {
            limit: 'actionsPerTransitionFileMax',
            actual: t.actions.length,
            max: LIMITS.actionsPerTransitionFileMax,
          },
        ),
      )
    }
  }

  const states = new Map(a.states.map((s) => [s.id, s]))
  if (a.startStateId === STOP_STATE_ID || !states.has(a.startStateId)) {
    errors.push(error('START_STATE_UNKNOWN', automatonTarget, { stateId: a.startStateId }))
  }
  if (states.has(STOP_STATE_ID)) {
    errors.push(error('RESERVED_STATE_ID', { kind: 'state', id: STOP_STATE_ID }))
  }
  for (const id of duplicates(a.states.map((s) => s.id))) {
    errors.push(error('DUPLICATE_STATE_ID', { kind: 'state', id }))
  }
  for (const id of duplicates(a.transitions.map((t) => t.id))) {
    errors.push(error('DUPLICATE_TRANSITION_ID', { kind: 'transition', id }))
  }
  for (const t of a.transitions) {
    const target = { kind: 'transition', id: t.id } as const
    if (t.from === STOP_STATE_ID) {
      errors.push(error('TRANSITION_FROM_STOP', target))
      continue
    }
    const source = states.get(t.from)
    if (source === undefined) {
      errors.push(error('TRANSITION_FROM_UNKNOWN', target, { stateId: t.from }))
      continue
    }
    if (t.to !== STOP_STATE_ID && !states.has(t.to)) {
      errors.push(error('TRANSITION_TO_UNKNOWN', target, { stateId: t.to }))
    }
    const selected = new Set(source.selectedSensors)
    for (const sensor of Object.keys(t.conditions) as SensorId[]) {
      if (!selected.has(sensor)) errors.push(error('CONDITION_ON_UNSELECTED_SENSOR', target, { sensor }))
    }
    for (const sensor of source.selectedSensors) {
      if (!(sensor in t.conditions)) errors.push(error('CONDITION_MISSING_SENSOR', target, { sensor }))
    }
  }
  return errors
}

function countBy(values: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  return counts
}

function reachableStates(a: Automaton): Set<string> {
  const reachable = new Set([a.startStateId])
  const todo = [a.startStateId]
  for (let current = todo.pop(); current !== undefined; current = todo.pop()) {
    for (const t of outgoingTransitions(a, current)) {
      if (!reachable.has(t.to)) {
        reachable.add(t.to)
        if (t.to !== STOP_STATE_ID) todo.push(t.to)
      }
    }
  }
  return reachable
}

function semanticDiagnostics(a: Automaton): ValidationReport {
  const errors: Diagnostic[] = []
  const warnings: Diagnostic[] = []
  for (const state of a.states) {
    const outgoing = outgoingTransitions(a, state.id)
    for (const [i, first] of outgoing.entries()) {
      for (const second of outgoing.slice(i + 1)) {
        if (transitionsOverlap(first, second, state.selectedSensors)) {
          const [x, y] = [first.id, second.id].sort()
          errors.push(
            error(
              'OVERLAPPING_TRANSITIONS',
              { kind: 'state', id: state.id },
              { first: x ?? '', second: y ?? '' },
            ),
          )
        }
      }
    }
    const missing = sensorAssignments(state.selectedSensors).filter(
      (values) => !outgoing.some((t) => transitionMatches(t, state.selectedSensors, values)),
    ).length
    if (missing > 0) {
      warnings.push(
        warning('INCOMPLETE_COVERAGE', { kind: 'state', id: state.id }, { missingCount: missing }),
      )
    }
  }
  // One action per rule (PD-011). Older files may hold more; they load, but cannot run until split.
  for (const t of a.transitions) {
    if (t.actions.length > LIMITS.actionsPerTransitionMax) {
      errors.push(
        error(
          'MULTIPLE_ACTIONS',
          { kind: 'transition', id: t.id },
          { count: t.actions.length, max: LIMITS.actionsPerTransitionMax },
        ),
      )
    }
  }
  const reachable = reachableStates(a)
  for (const state of a.states) {
    if (!reachable.has(state.id)) warnings.push(warning('UNREACHABLE_STATE', { kind: 'state', id: state.id }))
  }
  if (!reachable.has(STOP_STATE_ID)) warnings.push(warning('STOP_UNREACHABLE', { kind: 'automaton' }))
  const names = new Map<string, string>()
  for (const state of a.states) {
    const key = state.name.trim().toLocaleLowerCase('de-DE')
    const other = names.get(key)
    if (other !== undefined) {
      warnings.push(warning('DUPLICATE_STATE_NAME', { kind: 'state', id: state.id }, { otherStateId: other }))
    } else {
      names.set(key, state.id)
    }
  }
  return { errors, warnings }
}

/**
 * Validates an automaton in two phases. Phase 2 (overlap, coverage, reachability, names) only runs
 * when phase 1 (structure, references, conditions, limits) found no errors.
 */
export function validateAutomaton(automaton: Automaton): ValidationReport {
  const structural = automatonStructureErrors(automaton)
  if (structural.length > 0) return { errors: structural, warnings: [] }
  return semanticDiagnostics(automaton)
}
