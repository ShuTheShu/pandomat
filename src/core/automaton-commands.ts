// Pure editing commands for automata (ADR-022, PD-006, PD-007). Graph and table call the same
// commands. Ids are supplied by the caller (state layer); `nextId` derives readable free ids.
import { isAcceptor, isJump, sensorAssignments, transitionMatches } from './automaton'
import { error, type Diagnostic } from './diagnostics'
import { LIMITS, STOP_STATE_ID } from './limits'
import { hasExclusiveSensors } from './sensors'
import {
  SENSORS,
  type ActionId,
  type Automaton,
  type AutomatonState,
  type ConditionValue,
  type Conditions,
  type SensorId,
  type Transition,
  type WordSymbol,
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

/**
 * A new acceptor (PD-012): one state that reads the symbol. With `decided`, the end of the word is
 * already "no" („Ohne Falle“); otherwise („Mit Falle“) it is open and the learner decides.
 */
export function createAcceptor(stateId: string, stateName: string, decided: boolean): Automaton {
  return {
    kind: 'acceptor',
    startStateId: stateId,
    states: [acceptorState(stateId, stateName, decided)],
    transitions: [],
  }
}

function acceptorState(id: string, name: string, decided: boolean): AutomatonState {
  return decided
    ? { id, name, selectedSensors: ['blossomKind'], accepting: false }
    : { id, name, selectedSensors: ['blossomKind'] }
}

/** Adds a state; in an acceptor it reads the symbol and `decided` sets its end of word to "no". */
export function addState(a: Automaton, id: string, name: string, decided = false): AutomatonEdit {
  if (a.states.length >= LIMITS.statesMax) return limit('statesMax', LIMITS.statesMax, { kind: 'automaton' })
  if (id === STOP_STATE_ID || hasState(a, id)) throw new Error(`addState: id ${id} is reserved or taken`)
  const state: AutomatonState = isAcceptor(a)
    ? acceptorState(id, name, decided)
    : { id, name, selectedSensors: [] }
  return ok({ ...a, states: [...a.states, state] })
}

/** Ja-Zustand (`true`), Nein (`false`) or still open (`undefined`; „Ohne Falle“: Nein). */
export function setAccepting(a: Automaton, id: string, accepting: boolean | undefined): AutomatonEdit {
  if (!hasState(a, id)) return unknownState(id)
  return ok(
    mapState(a, id, (s) => {
      const rest: AutomatonState = { id: s.id, name: s.name, selectedSensors: s.selectedSensors }
      return accepting === undefined ? rest : { ...rest, accepting }
    }),
  )
}

/** Uncovered symbols per state of an acceptor (table cells, "Fangzustand ergänzen"); a jump reads none. */
export function missingCases(
  a: Automaton,
  alphabet: readonly WordSymbol[],
): { readonly stateId: string; readonly symbol: WordSymbol }[] {
  return a.states.flatMap((s) =>
    alphabet
      .filter(
        (symbol) =>
          !a.transitions.some(
            (t) =>
              t.from === s.id && !isJump(t) && transitionMatches(t, ['blossomKind'], { blossomKind: symbol }),
          ),
      )
      .map((symbol) => ({ stateId: s.id, symbol })),
  )
}

/** Ids and name of the trap state `addTrapState` creates (supplied by the caller). */
export interface TrapIds {
  readonly stateId: string
  readonly stateName: string
  /** One for the loop, then one per missing case. */
  readonly transitionIds: readonly string[]
}

/**
 * "Fangzustand ergänzen" (concept §3.5): a state that is never a Ja-Zustand and never leaves; every
 * missing case leads there. The language stays the same as with „Nein“ „Ohne Falle“.
 */
export function addTrapState(a: Automaton, alphabet: readonly WordSymbol[], ids: TrapIds): AutomatonEdit {
  const missing = missingCases(a, alphabet)
  if (missing.length === 0) return ok(a)
  if (ids.transitionIds.length < missing.length + 1) {
    throw new Error(`addTrapState: ${String(missing.length + 1)} transition ids needed`)
  }
  if (a.states.length >= LIMITS.statesMax) return limit('statesMax', LIMITS.statesMax, { kind: 'automaton' })
  const [loopId, ...caseIds] = ids.transitionIds
  const trap: AutomatonState = acceptorState(ids.stateId, ids.stateName, true)
  const loop: Transition = {
    id: loopId ?? ids.stateId,
    from: ids.stateId,
    to: ids.stateId,
    conditions: { blossomKind: 'any' },
    actions: ['move'],
  }
  const cases: Transition[] = missing.map((m, i) => ({
    id: caseIds[i] ?? `${ids.stateId}-${String(i)}`,
    from: m.stateId,
    to: ids.stateId,
    conditions: { blossomKind: m.symbol },
    actions: ['move'],
  }))
  return ok({ ...a, states: [...a.states, trap], transitions: [...a.transitions, ...cases, loop] })
}

/** Number of fresh ids `setSymbolTarget` may need (split of an "egal" rule plus one new rule). */
export const symbolTargetIdCount = (alphabet: readonly WordSymbol[]): number => alphabet.length + 1

/**
 * Table cell "bei ‹Zeichen›" of an acceptor (concept §5.6): sets the target for one symbol of one
 * state, or removes the rule (`to` undefined). A rule "egal" is first split into one rule per symbol
 * of the alphabet; `newIds` supplies ids for that and for a new rule.
 */
export function setSymbolTarget(
  a: Automaton,
  stateId: string,
  symbol: WordSymbol,
  to: string | undefined,
  alphabet: readonly WordSymbol[],
  newIds: readonly string[],
): AutomatonEdit {
  if (!hasState(a, stateId)) return unknownState(stateId)
  if (to !== undefined && !hasState(a, to)) return unknownState(to)
  const fresh = [...newIds]
  const take = (): string => {
    const id = fresh.shift()
    if (id === undefined) throw new Error('setSymbolTarget: not enough ids')
    return id
  }
  let current = a
  const anyRule = current.transitions.find((t) => t.from === stateId && t.conditions.blossomKind === 'any')
  if (anyRule !== undefined) {
    const covered = (s: WordSymbol): boolean =>
      current.transitions.some(
        (t) => t.from === stateId && t.id !== anyRule.id && t.conditions.blossomKind === s,
      )
    const split: Transition[] = alphabet
      .filter((s) => !covered(s))
      .map((s) => ({ ...anyRule, id: take(), conditions: { blossomKind: s } }))
    const index = current.transitions.indexOf(anyRule)
    current = {
      ...current,
      transitions: [
        ...current.transitions.slice(0, index),
        ...split,
        ...current.transitions.slice(index + 1),
      ],
    }
  }
  const rule = current.transitions.find((t) => t.from === stateId && t.conditions.blossomKind === symbol)
  if (to === undefined) {
    if (rule === undefined) return ok(current)
    return ok({ ...current, transitions: current.transitions.filter((t) => t !== rule) })
  }
  if (rule !== undefined) return ok(mapTransition(current, rule.id, (t) => ({ ...t, to })))
  if (current.transitions.filter((t) => t.from === stateId).length >= LIMITS.transitionsPerStateMax) {
    return limit('transitionsPerStateMax', LIMITS.transitionsPerStateMax, { kind: 'state', id: stateId })
  }
  const created: Transition = {
    id: take(),
    from: stateId,
    to,
    conditions: { blossomKind: symbol },
    actions: ['move'],
  }
  return ok({ ...current, transitions: [...current.transitions, created] })
}

/** What a rule of a nondeterministic acceptor reads: a symbol, or nothing (a jump, PD-079). */
export type RuleRead = WordSymbol | 'jump'

/**
 * „+ Regel“ of a nondeterministic acceptor (PD-079): one more rule from `from` to `to` that reads
 * `read` and moves forward, or a jump that reads nothing. The same rule twice adds nothing.
 */
export function addAcceptorRule(
  a: Automaton,
  id: string,
  from: string,
  to: string,
  read: RuleRead,
): AutomatonEdit {
  if (!hasState(a, from)) return unknownState(from)
  if (!hasState(a, to)) return unknownState(to)
  if (hasTransition(a, id)) throw new Error(`addAcceptorRule: id ${id} is taken`)
  const jump = read === 'jump'
  const blossomKind = jump ? 'any' : read
  const same = a.transitions.some(
    (t) =>
      t.from === from &&
      t.to === to &&
      t.conditions.blossomKind === blossomKind &&
      (t.actions.length === 0) === jump,
  )
  if (same) return ok(a)
  if (a.transitions.filter((t) => t.from === from).length >= LIMITS.transitionsPerStateMax) {
    return limit('transitionsPerStateMax', LIMITS.transitionsPerStateMax, { kind: 'state', id: from })
  }
  const created: Transition = { id, from, to, conditions: { blossomKind }, actions: jump ? [] : ['move'] }
  return ok({ ...a, transitions: [...a.transitions, created] })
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
    ...a,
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
  // "Auf Bambus" and "Bambus?" are never selected together (sensors.ts).
  if (hasExclusiveSensors(selected)) {
    return { ok: false, diagnostic: error('EXCLUSIVE_SENSORS', { kind: 'state', id: stateId }) }
  }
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
export function suggestedConditions(
  a: Automaton,
  stateId: string,
  alphabet?: readonly WordSymbol[],
): Conditions {
  const state = a.states.find((s) => s.id === stateId)
  if (state === undefined) return {}
  const outgoing = a.transitions.filter((t) => t.from === stateId)
  const domains = alphabet === undefined ? {} : { blossomKind: alphabet }
  const free = sensorAssignments(state.selectedSensors, domains).find(
    (values) => !outgoing.some((t) => transitionMatches(t, state.selectedSensors, values)),
  )
  if (free !== undefined) return free
  return Object.fromEntries(state.selectedSensors.map((s) => [s, 'any' as const]))
}

/** Adds a rule; in an acceptor it reads the first uncovered symbol of `alphabet` and moves forward. */
export function addTransition(
  a: Automaton,
  id: string,
  from: string,
  to: string,
  alphabet?: readonly WordSymbol[],
): AutomatonEdit {
  if (!hasState(a, from)) return unknownState(from)
  if (to !== STOP_STATE_ID && !hasState(a, to)) return unknownState(to)
  if (hasTransition(a, id)) throw new Error(`addTransition: id ${id} is taken`)
  if (a.transitions.filter((t) => t.from === from).length >= LIMITS.transitionsPerStateMax) {
    return limit('transitionsPerStateMax', LIMITS.transitionsPerStateMax, { kind: 'state', id: from })
  }
  const transition: Transition = {
    id,
    from,
    to,
    conditions: suggestedConditions(a, from, alphabet),
    actions: isAcceptor(a) ? ['move'] : [],
  }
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

/** Replaces all actions of a rule by one action; `undefined` means "no action". */
export function setAction(a: Automaton, id: string, action: ActionId | undefined): AutomatonEdit {
  if (!hasTransition(a, id)) return unknownTransition(id)
  return ok(mapTransition(a, id, (t) => ({ ...t, actions: action === undefined ? [] : [action] })))
}

/**
 * Sets the action at `index` of a rule's action sequence (PD-011); `index` equal to the length
 * appends, `undefined` removes the action there. The sequence runs atomically as one step.
 */
export function setActionAt(
  a: Automaton,
  id: string,
  index: number,
  action: ActionId | undefined,
): AutomatonEdit {
  const t = a.transitions.find((x) => x.id === id)
  if (t === undefined) return unknownTransition(id)
  if (!Number.isInteger(index) || index < 0 || index > t.actions.length) {
    throw new Error(`setActionAt: index ${String(index)} outside 0..${String(t.actions.length)}`)
  }
  if (action === undefined) {
    if (index === t.actions.length) return ok(a)
    return ok(mapTransition(a, id, (x) => ({ ...x, actions: x.actions.filter((_, i) => i !== index) })))
  }
  if (index === t.actions.length && t.actions.length >= LIMITS.actionsPerTransitionMax) {
    return limit('actionsPerTransitionMax', LIMITS.actionsPerTransitionMax, { kind: 'transition', id })
  }
  const actions = [...t.actions]
  actions[index] = action
  return ok(mapTransition(a, id, (x) => ({ ...x, actions })))
}

/**
 * Moves the action at `from` of a rule's sequence to position `to` (owner feedback after PD-049: a
 * missing action in the middle had to be appended and then three selects changed one by one).
 */
export function moveAction(a: Automaton, id: string, from: number, to: number): AutomatonEdit {
  const t = a.transitions.find((x) => x.id === id)
  if (t === undefined) return unknownTransition(id)
  const inside = (i: number) => Number.isInteger(i) && i >= 0 && i < t.actions.length
  if (!inside(from) || !inside(to)) {
    throw new Error(`moveAction: ${String(from)} -> ${String(to)} outside 0..${String(t.actions.length - 1)}`)
  }
  if (from === to) return ok(a)
  const actions = [...t.actions]
  const [moved] = actions.splice(from, 1)
  if (moved === undefined) return ok(a)
  actions.splice(to, 0, moved)
  return ok(mapTransition(a, id, (x) => ({ ...x, actions })))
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
