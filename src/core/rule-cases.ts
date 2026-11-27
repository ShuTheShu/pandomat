// Complete rule sets for the panda's programs (PD-046, ADR-112): every state of a program has one
// rule for every combination of its sensors' answers, so „+ Regel“ (add rule) is not needed. With
// no sensor a state has one rule, with one sensor two, with two sensors four (with „Bambus?“ three
// answers instead of two).
// - Selecting a sensor splits every rule of the state into one rule per answer, each with the same
//   actions and next state: the program does exactly what it did before.
// - Removing a sensor merges rules that then stand for the same case; the earlier rule wins. Adding a
//   sensor and removing it again therefore gives back the same program.
// - „egal“ (any) in a rule takes over the cases of the rules it now covers; those rules disappear or
//   shrink. A value instead of „egal“ gives the cases it no longer covers to a copy of the rule.
//   Changing „ja“ to „nein“ swaps the two cases between the rules.
// - Cases no rule covers (older files) get a rule without action that leads to „Stopp“.
// Acceptors (PD-012) keep their own commands; none of this applies to them.
import { isAcceptor, sensorAssignments, transitionMatches } from './automaton'
import { error, type Diagnostic } from './diagnostics'
import { LIMITS, STOP_STATE_ID } from './limits'
import { sensorDomain } from './sensors'
import type {
  Automaton,
  AutomatonState,
  ConditionValue,
  Conditions,
  SensorId,
  SensorValue,
  Transition,
} from './types'

/** Supplies a fresh rule id on every call (the state layer derives them from the program). */
export type NewRuleId = () => string

export type RuleCasesEdit =
  | { readonly ok: true; readonly automaton: Automaton }
  | { readonly ok: false; readonly diagnostic: Diagnostic }

type Cube = Partial<Record<SensorId, ConditionValue>>

const valueOf = (c: Conditions, sensor: SensorId): ConditionValue => c[sensor] ?? 'any'

/** The conditions of a rule on exactly the selected sensors (missing ones are „egal“). */
const cubeOf = (c: Conditions, sensors: readonly SensorId[]): Cube =>
  Object.fromEntries(sensors.map((s) => [s, valueOf(c, s)]))

/** The cases two rules share, or `undefined` when they share none. */
function intersect(a: Conditions, b: Conditions, sensors: readonly SensorId[]): Cube | undefined {
  const out: Cube = {}
  for (const s of sensors) {
    const x = valueOf(a, s)
    const y = valueOf(b, s)
    if (x === 'any') out[s] = y
    else if (y === 'any' || y === x) out[s] = x
    else return undefined
  }
  return out
}

/** The cases of `q` that `r` does not cover, as disjoint pieces in sensor order. */
function subtract(q: Conditions, r: Conditions, sensors: readonly SensorId[]): Cube[] {
  if (intersect(q, r, sensors) === undefined) return [cubeOf(q, sensors)]
  const pieces: Cube[] = []
  let rest = cubeOf(q, sensors)
  for (const s of sensors) {
    const fixed = valueOf(r, s)
    if (fixed === 'any' || rest[s] !== 'any') continue
    for (const v of sensorDomain(s)) if (v !== fixed) pieces.push({ ...rest, [s]: v })
    rest = { ...rest, [s]: fixed }
  }
  return pieces
}

const sameCube = (a: Conditions, b: Conditions, sensors: readonly SensorId[]): boolean =>
  sensors.every((s) => valueOf(a, s) === valueOf(b, s))

/** Replaces one rule by rules for `pieces`: the first keeps its id, the others get new ones. */
function asPieces(rule: Transition, pieces: readonly Cube[], newId: NewRuleId): Transition[] {
  return pieces.map((conditions, i) => ({ ...rule, id: i === 0 ? rule.id : newId(), conditions }))
}

/** Replaces the rules of one state, keeping every other rule where it is. */
function withStateRules(a: Automaton, stateId: string, rules: readonly Transition[]): Automaton {
  const first = a.transitions.findIndex((t) => t.from === stateId)
  const others = a.transitions.filter((t) => t.from !== stateId)
  const at =
    first < 0 ? others.length : a.transitions.slice(0, first).filter((t) => t.from !== stateId).length
  return { ...a, transitions: [...others.slice(0, at), ...rules, ...others.slice(at)] }
}

const rulesOf = (a: Automaton, stateId: string): Transition[] =>
  a.transitions.filter((t) => t.from === stateId)

function tooMany(stateId: string, count: number): RuleCasesEdit {
  const max = LIMITS.transitionsPerStateMax
  return {
    ok: false,
    diagnostic: error(
      'LIMIT_EXCEEDED',
      { kind: 'state', id: stateId },
      { limit: 'transitionsPerStateMax', actual: count, max },
    ),
  }
}

/** Number of cases of a state: the product of its sensors' answers. */
export function caseCount(state: Pick<AutomatonState, 'selectedSensors'>): number {
  return state.selectedSensors.reduce((n, s) => n * sensorDomain(s).length, 1)
}

/** True while no rule does anything yet: a new program (every rule without action, „Stopp“). */
export function doesNothingYet(a: Automaton): boolean {
  return a.transitions.every((t) => t.actions.length === 0 && t.to === STOP_STATE_ID)
}

/** True if some case of the state has no rule (older files; never after an edit). */
export function hasMissingCase(a: Automaton, stateId: string): boolean {
  const state = a.states.find((s) => s.id === stateId)
  if (state === undefined || isAcceptor(a)) return false
  const own = rulesOf(a, stateId)
  return sensorAssignments(state.selectedSensors).some(
    (values) => !own.some((t) => transitionMatches(t, state.selectedSensors, values)),
  )
}

/** A rule for every case no rule covers: no action, next state „Stopp“. Unchanged if complete. */
export function completeRules(a: Automaton, newId: NewRuleId): Automaton {
  if (isAcceptor(a)) return a
  let next = a
  for (const state of a.states) {
    const own = rulesOf(next, state.id)
    const missing = sensorAssignments(state.selectedSensors).filter(
      (values) => !own.some((t) => transitionMatches(t, state.selectedSensors, values)),
    )
    if (missing.length === 0) continue
    const added: Transition[] = missing.map((values) => ({
      id: newId(),
      from: state.id,
      to: STOP_STATE_ID,
      conditions: values,
      actions: [],
    }))
    next = withStateRules(next, state.id, [...own, ...added])
  }
  return next
}

/**
 * After `sensor` was selected in a state (`setSelectedSensors` made it „egal“ everywhere): every
 * rule becomes one rule per answer of the sensor, right after each other, with the same actions and
 * next state.
 */
export function splitOnSensor(
  a: Automaton,
  stateId: string,
  sensor: SensorId,
  newId: NewRuleId,
): RuleCasesEdit {
  const own = rulesOf(a, stateId)
  const answers: readonly SensorValue[] = sensorDomain(sensor)
  const split = own.flatMap((rule) =>
    valueOf(rule.conditions, sensor) === 'any'
      ? asPieces(
          rule,
          answers.map((v) => ({ ...rule.conditions, [sensor]: v })),
          newId,
        )
      : [rule],
  )
  if (split.length > LIMITS.transitionsPerStateMax) return tooMany(stateId, split.length)
  return { ok: true, automaton: withStateRules(a, stateId, split) }
}

/**
 * After a sensor was removed from a state: where rules now stand for the same cases, the earlier
 * rule keeps them; a later rule keeps only what is left, or disappears.
 */
export function mergeOverlaps(a: Automaton, stateId: string, newId: NewRuleId): Automaton {
  const state = a.states.find((s) => s.id === stateId)
  if (state === undefined) return a
  const sensors = state.selectedSensors
  const kept: Transition[] = []
  for (const rule of rulesOf(a, stateId)) {
    let pieces: Cube[] = [cubeOf(rule.conditions, sensors)]
    for (const earlier of kept) pieces = pieces.flatMap((p) => subtract(p, earlier.conditions, sensors))
    kept.push(...asPieces(rule, pieces, newId))
  }
  const before = rulesOf(a, stateId)
  const same =
    kept.length === before.length &&
    before.every((t, i) => {
      const now = kept[i]
      return now?.id === t.id && sameCube(now.conditions, t.conditions, sensors)
    })
  return same ? a : withStateRules(a, stateId, kept)
}

/**
 * Sets the condition of one rule on one sensor and keeps every case covered exactly once:
 * - „egal“: the rule takes over the cases of the other answers; rules that had them shrink or go.
 * - an answer instead of „egal“: a copy of the rule keeps the cases of the other answers.
 * - another answer: the rule and the rules of the new answer swap their cases.
 */
export function setRuleCondition(
  a: Automaton,
  id: string,
  sensor: SensorId,
  value: ConditionValue,
  newId: NewRuleId,
): RuleCasesEdit {
  const rule = a.transitions.find((t) => t.id === id)
  if (rule === undefined) throw new Error(`setRuleCondition: unknown transition ${id}`)
  const state = a.states.find((s) => s.id === rule.from)
  if (!state?.selectedSensors.includes(sensor)) {
    throw new Error(`setRuleCondition: sensor ${sensor} is not selected in state ${rule.from}`)
  }
  const sensors = state.selectedSensors
  const old = valueOf(rule.conditions, sensor)
  if (old === value) return { ok: true, automaton: a }
  const changed: Transition = { ...rule, conditions: { ...rule.conditions, [sensor]: value } }
  const rules: Transition[] = []
  for (const q of rulesOf(a, rule.from)) {
    if (q.id === rule.id) {
      rules.push(changed)
      // The cases the rule gives up keep its behaviour in a copy right after it.
      if (old === 'any') {
        const rest = sensorDomain(sensor)
          .filter((v) => v !== value)
          .map((v) => ({ ...rule.conditions, [sensor]: v }))
        rules.push(...rest.map((conditions) => ({ ...rule, id: newId(), conditions })))
      }
      continue
    }
    const shared = intersect(q.conditions, changed.conditions, sensors)
    if (shared === undefined) {
      rules.push(q)
      continue
    }
    const stay = subtract(q.conditions, changed.conditions, sensors)
    // Swapping two answers: what `q` had of the new answer moves to the answer the rule left.
    const moved = old === 'any' || value === 'any' ? [] : [{ ...shared, [sensor]: old }]
    rules.push(...asPieces(q, [...stay, ...moved], newId))
  }
  if (rules.length > LIMITS.transitionsPerStateMax) return tooMany(rule.from, rules.length)
  return { ok: true, automaton: withStateRules(a, rule.from, rules) }
}
