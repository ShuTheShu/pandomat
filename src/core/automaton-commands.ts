// Pure editing commands for automata (ADR-022, PD-006, PD-007). Graph and table call the same
// commands. Ids are supplied by the caller (state layer); `nextId` derives readable free ids.
import { sensorAssignments, transitionMatches } from './automaton'
import { error, type Diagnostic } from './diagnostics'
import { LIMITS, STOP_STATE_ID } from './limits'
import {
  SENSORS,
  type ActionId,
  type Automaton,
  type AutomatonState,
  type ConditionValue,
  type Conditions,
  type SensorId,
  type Transition,
} from './types'

export type AutomatonEdit =
  | { readonly ok: true; readonly automaton: Automaton }
  | { readonly ok: false; readonly diagnostic: Diagnostic }

const ok = (automaton: Automaton): AutomatonEdit => ({ ok: true, automaton })
const limit = (name: string, max: number, target: Diagnostic['target']): AutomatonEdit => ({
  ok: false,
  diagnostic: error('LIMIT_EXCEEDED', target, { limit: name, actual: max + 1, max }),
})

/** Smallest free id of the form `${prefix}${n}` (n >= 1), never `STOP`. */
export function nextId(prefix: string, existing: Iterable<string>): string {
  const used = new Set(existing)
  for (let n = 1; ; n++) {
    const id = `${prefix}${String(n)}`
    if (!used.has(id) && id !== STOP_STATE_ID) return id
  }
}

export function createAutomaton(stateId: string, stateName: string): Automaton {
  return {
    startStateId: stateId,
    states: [{ id: stateId, name: stateName, selectedSensors: [] }],
    transitions: [],
  }
}

const mapState = (a: Automaton, id: string, fn: (s: AutomatonState) => AutomatonState): Automaton => ({
  ...a,
  states: a.states.map((s) => (s.id === id ? fn(s) : s)),
})

const mapTransition = (a: Automaton, id: string, fn: (t: Transition) => Transition): Automaton => ({
  ...a,
  transitions: a.transitions.map((t) => (t.id === id ? fn(t) : t)),
})

function hasState(a: Automaton, id: string): boolean {
  return a.states.some((s) => s.id === id)
}

function hasTransition(a: Automaton, id: string): boolean {
  return a.transitions.some((t) => t.id === id)
}

// Unknown ids are programming errors of the caller (graph and table only offer existing ids).
function unknownState(id: string): never {
  throw new Error(`automaton command: unknown state ${id}`)
}

function unknownTransition(id: string): never {
  throw new Error(`automaton command: unknown transition ${id}`)
}

export function addState(a: Automaton, id: string, name: string): AutomatonEdit {
  if (a.states.length >= LIMITS.statesMax) return limit('statesMax', LIMITS.statesMax, { kind: 'automaton' })
  if (id === STOP_STATE_ID || hasState(a, id)) throw new Error(`addState: id ${id} is reserved or taken`)
  return ok({ ...a, states: [...a.states, { id, name, selectedSensors: [] }] })
}

export function renameState(a: Automaton, id: string, name: string): AutomatonEdit {
  if (!hasState(a, id)) return unknownState(id)
  const trimmed = name.trim()
  if (trimmed.length === 0 || trimmed.length > LIMITS.stateNameMaxLength) {
    return limit('stateNameMaxLength', LIMITS.stateNameMaxLength, { kind: 'state', id })
  }
  return ok(mapState(a, id, (s) => ({ ...s, name: trimmed })))
}

/** Removes a state and every transition from or to it; the start moves to the first remaining state. */
export function removeState(a: Automaton, id: string): AutomatonEdit {
  if (!hasState(a, id)) return unknownState(id)
  if (a.states.length === 1) {
    return { ok: false, diagnostic: error('CANNOT_REMOVE_LAST_STATE', { kind: 'state', id }) }
  }
  const states = a.states.filter((s) => s.id !== id)
  const first = states[0]
  if (first === undefined) return unknownState(id)
  return ok({
    startStateId: a.startStateId === id ? first.id : a.startStateId,
    states,
    transitions: a.transitions.filter((t) => t.from !== id && t.to !== id),
  })
}

export function setStartState(a: Automaton, id: string): AutomatonEdit {
  if (!hasState(a, id)) return unknownState(id)
  return ok(a.startStateId === id ? a : { ...a, startStateId: id })
}

/**
 * Selects the active sensors of a state (PD-006): newly selected sensors become `any` in every
 * transition of the state (behaviour unchanged); deselected sensors disappear from conditions,
 * which may create overlaps that validation then reports.
 */
export function setSelectedSensors(
  a: Automaton,
  stateId: string,
  sensors: readonly SensorId[],
): AutomatonEdit {
  if (!hasState(a, stateId)) return unknownState(stateId)
  const selected = SENSORS.filter((s) => sensors.includes(s))
  const withStates = mapState(a, stateId, (s) => ({ ...s, selectedSensors: selected }))
  return ok({
    ...withStates,
    transitions: a.transitions.map((t) => {
      if (t.from !== stateId) return t
      const conditions: Partial<Record<SensorId, ConditionValue>> = {}
      for (const sensor of selected) conditions[sensor] = t.conditions[sensor] ?? 'any'
      return { ...t, conditions }
    }),
  })
}

export function toggleSensor(a: Automaton, stateId: string, sensor: SensorId): AutomatonEdit {
  const state = a.states.find((s) => s.id === stateId)
  if (state === undefined) return unknownState(stateId)
  const has = state.selectedSensors.includes(sensor)
  return setSelectedSensors(
    a,
    stateId,
    has ? state.selectedSensors.filter((s) => s !== sensor) : [...state.selectedSensors, sensor],
  )
}

/**
 * Conditions for a new rule: the first sensor assignment not covered yet, so that a new rule does
 * not overlap; if everything is covered, all `any` (validation will then show the overlap).
 */
export function suggestedConditions(a: Automaton, stateId: string): Conditions {
  const state = a.states.find((s) => s.id === stateId)
  if (state === undefined) return {}
  const outgoing = a.transitions.filter((t) => t.from === stateId)
  const free = sensorAssignments(state.selectedSensors).find(
    (values) => !outgoing.some((t) => transitionMatches(t, state.selectedSensors, values)),
  )
  if (free !== undefined) return free
  return Object.fromEntries(state.selectedSensors.map((s) => [s, 'any' as const]))
}

export function addTransition(a: Automaton, id: string, from: string, to: string): AutomatonEdit {
  if (!hasState(a, from)) return unknownState(from)
  if (to !== STOP_STATE_ID && !hasState(a, to)) return unknownState(to)
  if (hasTransition(a, id)) throw new Error(`addTransition: id ${id} is taken`)
  if (a.transitions.filter((t) => t.from === from).length >= LIMITS.transitionsPerStateMax) {
    return limit('transitionsPerStateMax', LIMITS.transitionsPerStateMax, { kind: 'state', id: from })
  }
  const transition: Transition = { id, from, to, conditions: suggestedConditions(a, from), actions: [] }
  return ok({ ...a, transitions: [...a.transitions, transition] })
}

export function removeTransition(a: Automaton, id: string): AutomatonEdit {
  if (!hasTransition(a, id)) return unknownTransition(id)
  return ok({ ...a, transitions: a.transitions.filter((t) => t.id !== id) })
}

export function setTransitionTarget(a: Automaton, id: string, to: string): AutomatonEdit {
  if (!hasTransition(a, id)) return unknownTransition(id)
  if (to !== STOP_STATE_ID && !hasState(a, to)) return unknownState(to)
  return ok(mapTransition(a, id, (t) => ({ ...t, to })))
}

export function setCondition(
  a: Automaton,
  id: string,
  sensor: SensorId,
  value: ConditionValue,
): AutomatonEdit {
  const t = a.transitions.find((x) => x.id === id)
  if (t === undefined) return unknownTransition(id)
  const state = a.states.find((s) => s.id === t.from)
  if (!state?.selectedSensors.includes(sensor)) {
    throw new Error(`setCondition: sensor ${sensor} is not selected in state ${t.from}`)
  }
  return ok(mapTransition(a, id, (x) => ({ ...x, conditions: { ...x.conditions, [sensor]: value } })))
}

/** Sets the one action of a rule (PD-011); `undefined` means "no action". */
export function setAction(a: Automaton, id: string, action: ActionId | undefined): AutomatonEdit {
  if (!hasTransition(a, id)) return unknownTransition(id)
  return ok(mapTransition(a, id, (t) => ({ ...t, actions: action === undefined ? [] : [action] })))
}

/** Ids and names for the helper states and rules `splitActions` creates (supplied by the caller). */
export interface SplitIds {
  readonly stateIds: readonly string[]
  readonly stateNames: readonly string[]
  readonly transitionIds: readonly string[]
}

/** Number of helper states (and rules) `splitActions` needs for a rule. */
export function splitCount(a: Automaton, id: string): number {
  const t = a.transitions.find((x) => x.id === id)
  return t === undefined ? 0 : Math.max(0, t.actions.length - 1)
}

/**
 * Splits a rule with several actions (older files, PD-011) into a chain of single-action steps: the
 * rule keeps its conditions and its first action and leads to a new helper state; each helper state
 * has no sensors and one unconditional rule with the next action; the last one leads to the original
 * target. The panda does the same, but each action is now a step of its own.
 */
export function splitActions(a: Automaton, id: string, ids: SplitIds): AutomatonEdit {
  const t = a.transitions.find((x) => x.id === id)
  if (t === undefined) return unknownTransition(id)
  const count = splitCount(a, id)
  if (count === 0) return ok(a)
  if (ids.stateIds.length < count || ids.stateNames.length < count || ids.transitionIds.length < count) {
    throw new Error(`splitActions: ${String(count)} ids needed`)
  }
  if (a.states.length + count > LIMITS.statesMax) {
    return limit('statesMax', LIMITS.statesMax, { kind: 'automaton' })
  }
  const stateIds = ids.stateIds.slice(0, count)
  const helpers: AutomatonState[] = stateIds.map((sid, i) => ({
    id: sid,
    name: ids.stateNames[i] ?? sid,
    selectedSensors: [],
  }))
  const chain: Transition[] = stateIds.map((sid, i) => ({
    id: ids.transitionIds[i] ?? sid,
    from: sid,
    to: stateIds[i + 1] ?? t.to,
    conditions: {},
    actions: t.actions.slice(i + 1, i + 2),
  }))
  const first: Transition = { ...t, to: stateIds[0] ?? t.to, actions: t.actions.slice(0, 1) }
  const index = a.transitions.indexOf(t)
  return ok({
    ...a,
    states: [...a.states, ...helpers],
    transitions: [...a.transitions.slice(0, index), first, ...a.transitions.slice(index + 1), ...chain],
  })
}
