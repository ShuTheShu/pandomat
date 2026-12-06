// Mealy automaton: transition matching and two-phase validation
// (game-semantics §5, PD-006, diagnostics-and-run-status.md §3).
import { DEFAULT_ACCEPTOR_CONTEXT, rulesOf, type AcceptorContext } from './acceptor'
import { error, warning, type Diagnostic, type ValidationReport } from './diagnostics'
import { LIMITS, STOP_STATE_ID } from './limits'
import { hasExclusiveSensors, sensorDomain } from './sensors'
import {
  SENSORS,
  type Automaton,
  type AutomatonState,
  type ConditionValue,
  type SensorId,
  type SensorValue,
  type SensorValues,
  type Transition,
} from './types'

export const isAcceptor = (a: Pick<Automaton, 'kind'>): boolean => a.kind === 'acceptor'

/** An acceptor's jump (PD-079): a rule without an action that reads nothing (`blossomKind` is `any`). */
export function isJump(t: Transition): boolean {
  return t.actions.length === 0 && (t.conditions.blossomKind ?? 'any') === 'any'
}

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

/**
 * All assignments of the given sensors (2^k for yes/no sensors, times 3 with "Bambus?"), in a fixed
 * order. `domains` may narrow a sensor, e.g. `blossomKind` to the alphabet of an acceptor level.
 */
export function sensorAssignments(
  sensors: readonly SensorId[],
  domains: Partial<Record<SensorId, readonly SensorValue[]>> = {},
): SensorValues[] {
  return sensors.reduce<SensorValues[]>(
    (acc, sensor) =>
      acc.flatMap((values) =>
        (domains[sensor] ?? sensorDomain(sensor)).map((v) => ({ ...values, [sensor]: v })),
      ),
    [{}],
  )
}

/** One sensor condition of a missing case, e.g. `['rockFront', true]` („Felsen vorne: ja“). */
export type CasePart = readonly [SensorId, SensorValue]

/**
 * The first uncovered sensor assignment of a state, made as short as possible: a sensor is left out
 * (any value) when every assignment it then stands for is uncovered too, in the state's sensor order
 * (tester feedback #18, ADR-103). An empty result means that no assignment is covered at all.
 * Returns the parts and how many uncovered assignments the case stands for.
 */
export function missingCase(
  selected: readonly SensorId[],
  uncovered: readonly SensorValues[],
  domains: Partial<Record<SensorId, readonly SensorValue[]>> = {},
): { readonly parts: readonly CasePart[]; readonly covers: number } | undefined {
  const first = uncovered[0]
  if (first === undefined) return undefined
  const key = (values: SensorValues) => selected.map((s) => String(values[s])).join('|')
  const open = new Set(uncovered.map(key))
  const all = sensorAssignments(selected, domains)
  const kept = new Set(selected)
  const matches = (values: SensorValues) => selected.every((s) => !kept.has(s) || values[s] === first[s])
  for (const sensor of selected) {
    kept.delete(sensor)
    if (!all.filter(matches).every((values) => open.has(key(values)))) kept.add(sensor)
  }
  const parts = selected.flatMap((s): CasePart[] => {
    const value = first[s]
    return kept.has(s) && value !== undefined ? [[s, value]] : []
  })
  return { parts, covers: all.filter(matches).length }
}

/** `missing` parameter of `INCOMPLETE_COVERAGE`: „rockFront=true,onBlossom=false“; empty for „no rule“. */
export function encodeCase(parts: readonly CasePart[]): string {
  return parts.map(([sensor, value]) => `${sensor}=${String(value)}`).join(',')
}

/** Reads the `missing` parameter back; `undefined` for anything that is not such a case. */
export function decodeCase(text: string): CasePart[] | undefined {
  if (text === '') return []
  const parts: CasePart[] = []
  for (const item of text.split(',')) {
    const [name, raw] = item.split('=')
    const sensor = SENSORS.find((s) => s === name)
    if (sensor === undefined) return undefined
    const value = sensorDomain(sensor).find((v) => String(v) === raw)
    if (value === undefined) return undefined
    parts.push([sensor, value])
  }
  return parts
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
    if (t.actions.length > LIMITS.actionsPerTransitionMax) {
      errors.push(
        error(
          'LIMIT_EXCEEDED',
          { kind: 'transition', id: t.id },
          {
            limit: 'actionsPerTransitionMax',
            actual: t.actions.length,
            max: LIMITS.actionsPerTransitionMax,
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
  for (const s of a.states) {
    if (hasExclusiveSensors(s.selectedSensors)) {
      errors.push(error('EXCLUSIVE_SENSORS', { kind: 'state', id: s.id }))
    }
    for (const sensor of duplicates(s.selectedSensors)) {
      errors.push(error('DUPLICATE_SENSOR', { kind: 'state', id: s.id }, { sensor }))
    }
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
  errors.push(...kindStructureErrors(a))
  return errors
}

/** Restrictions of an acceptor (PD-012) and the Mealy counterpart (`accepting` is acceptor-only). */
function kindStructureErrors(a: Automaton): Diagnostic[] {
  const errors: Diagnostic[] = []
  if (!isAcceptor(a)) {
    for (const s of a.states) {
      if (s.accepting !== undefined) errors.push(error('ACCEPTING_ON_MEALY', { kind: 'state', id: s.id }))
    }
    return errors
  }
  for (const s of a.states) {
    if (s.selectedSensors.length !== 1 || s.selectedSensors[0] !== 'blossomKind') {
      errors.push(error('ACCEPTOR_SENSOR_NOT_ALLOWED', { kind: 'state', id: s.id }))
    }
  }
  for (const t of a.transitions) {
    const target = { kind: 'transition', id: t.id } as const
    if (t.to === STOP_STATE_ID) errors.push(error('ACCEPTOR_STOP_NOT_ALLOWED', target))
    // A rule moves one cell forward; a jump (PD-079) has no action and reads nothing.
    if (!isJump(t) && (t.actions.length !== 1 || t.actions[0] !== 'move')) {
      errors.push(error('ACCEPTOR_ACTION_NOT_ALLOWED', target))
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

function semanticDiagnostics(
  a: Automaton,
  context: AcceptorContext,
  programRules: ProgramRules,
): ValidationReport {
  const errors: Diagnostic[] = []
  const warnings: Diagnostic[] = []
  const acceptor = isAcceptor(a)
  const rules = rulesOf(context)
  for (const state of a.states) {
    const all = outgoingTransitions(a, state.id)
    // Jumps read nothing: they never cover a symbol and never overlap a rule (PD-079).
    const outgoing = acceptor ? all.filter((t) => !isJump(t)) : all
    for (const [i, first] of outgoing.entries()) {
      for (const second of outgoing.slice(i + 1)) {
        // Several next states for one symbol are the point of a nondeterministic acceptor.
        if (acceptor && rules.nextStates) continue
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
    const uncovered = sensorAssignments(
      state.selectedSensors,
      acceptor ? { blossomKind: context.alphabet } : {},
    ).filter((values) => !outgoing.some((t) => transitionMatches(t, state.selectedSensors, values)))
    if (acceptor) {
      const target = { kind: 'state', id: state.id } as const
      if (rules.missingRule === 'error') {
        for (const values of uncovered) {
          warnings.push(warning('ACCEPTOR_INCOMPLETE', target, { symbol: String(values.blossomKind) }))
        }
      }
      if (rules.endOfWord === 'decide' && state.accepting === undefined) {
        warnings.push(warning('END_OF_WORD_UNDECIDED', target, { stateId: state.id }))
      }
      if (!rules.jumps) {
        for (const t of all.filter(isJump)) {
          errors.push(error('JUMP_NOT_ALLOWED', { kind: 'transition', id: t.id }))
        }
      }
      for (const t of outgoing) {
        const symbol = t.conditions.blossomKind
        if (symbol !== undefined && symbol !== 'any' && !context.alphabet.some((s) => s === symbol)) {
          warnings.push(
            warning('SYMBOL_NOT_IN_ALPHABET', { kind: 'transition', id: t.id }, { symbol: String(symbol) }),
          )
        }
      }
    } else {
      // Name one missing case in words instead of a count of "combinations" (#18, ADR-103).
      const missing = missingCase(state.selectedSensors, uncovered)
      if (missing !== undefined) {
        warnings.push(
          warning(
            'INCOMPLETE_COVERAGE',
            { kind: 'state', id: state.id },
            {
              missingCount: uncovered.length,
              missing: encodeCase(missing.parts),
              moreCount: uncovered.length - missing.covers,
            },
          ),
        )
      }
    }
  }
  // A level may allow fewer actions per rule, usually one (PD-011): such programs load, but run
  // only after the rule is split into single steps.
  const max = programRules.maxActionsPerRule
  if (max !== undefined) {
    for (const t of a.transitions) {
      if (t.actions.length > max) {
        errors.push(
          error('MULTIPLE_ACTIONS', { kind: 'transition', id: t.id }, { count: t.actions.length, max }),
        )
      }
    }
  }
  // A level may withhold sensors (PD-037, ADR-105): the panda has no such sensor there.
  const allowed = programRules.sensors
  if (allowed !== undefined) {
    for (const state of a.states) {
      for (const sensor of state.selectedSensors) {
        if (!allowed.includes(sensor))
          errors.push(error('SENSOR_NOT_AVAILABLE', { kind: 'state', id: state.id }, { sensor }))
      }
    }
  }
  const reachable = reachableStates(a)
  for (const state of a.states) {
    if (!reachable.has(state.id)) warnings.push(warning('UNREACHABLE_STATE', { kind: 'state', id: state.id }))
  }
  if (acceptor) {
    const yes = a.states.some((s) => reachable.has(s.id) && s.accepting === true)
    if (!yes) warnings.push(warning('NO_ACCEPTING_STATE', { kind: 'automaton' }))
  } else if (!reachable.has(STOP_STATE_ID)) {
    warnings.push(warning('STOP_UNREACHABLE', { kind: 'automaton' }))
  }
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

/** Rules a level sets for the programs that solve it (PD-011). Empty: everything the format allows. */
export interface ProgramRules {
  /** At most this many actions per rule; a chain of states replaces longer action sequences. */
  readonly maxActionsPerRule?: number
  /** Only these sensors may be selected (PD-037, ADR-105); missing: every sensor. */
  readonly sensors?: readonly SensorId[]
}

export const NO_PROGRAM_RULES: ProgramRules = {}

/**
 * Validates an automaton in two phases. Phase 2 (overlap, coverage, reachability, names, the rules
 * of the level) only runs when phase 1 (structure, references, conditions, limits) found no errors.
 * Acceptors are checked against the alphabet and level rule of their level or project (PD-012).
 */
export function validateAutomaton(
  automaton: Automaton,
  context: AcceptorContext = DEFAULT_ACCEPTOR_CONTEXT,
  rules: ProgramRules = NO_PROGRAM_RULES,
): ValidationReport {
  const structural = automatonStructureErrors(automaton)
  if (structural.length > 0) return { errors: structural, warnings: [] }
  return semanticDiagnostics(automaton, context, rules)
}

/** Missing rules and undecided ends that block completion „Mit Falle“ (PD-076). */
export function openCasesOf(automaton: Automaton, context: AcceptorContext): Diagnostic[] {
  if (!rulesOf(context).completeToFinish) return []
  return validateAutomaton(automaton, context).warnings.filter(
    (d) => d.code === 'ACCEPTOR_INCOMPLETE' || d.code === 'END_OF_WORD_UNDECIDED',
  )
}
