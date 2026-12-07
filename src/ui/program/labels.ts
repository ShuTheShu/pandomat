// German labels for program elements; ids never appear in the UI.
import { decodeCase } from '../../core/automaton'
import type { Diagnostic } from '../../core/diagnostics'
import { STOP_STATE_ID } from '../../core/limits'
import {
  SENSORS,
  type ActionId,
  type Automaton,
  type ConditionValue,
  type SensorId,
  type Transition,
} from '../../core/types'
import { formatDiagnostic, t, tPlural, type DiagnosticText, type MessageKey } from '../../i18n'
import { differsText, givenDiffersText, patternErrorMessage } from '../pattern/pattern-text'

export const SENSOR_LABELS = {
  rockFront: 'sensor.rockFront',
  rockLeft: 'sensor.rockLeft',
  rockRight: 'sensor.rockRight',
  bonsaiFront: 'sensor.bonsaiFront',
  onBlossom: 'sensor.onBlossom',
  blossomKind: 'sensor.blossomKind',
} as const satisfies Record<SensorId, MessageKey>

export const ACTION_LABELS = {
  move: 'action.move',
  turnLeft: 'action.turnLeft',
  turnRight: 'action.turnRight',
  pickBlossom: 'action.pickBlossom',
  placeBlossom: 'action.placeBlossom',
} as const satisfies Record<ActionId, MessageKey>

export const CONDITION_LABELS = {
  true: 'condition.true',
  false: 'condition.false',
  any: 'condition.any',
  none: 'condition.none',
  pink: 'condition.pink',
  white: 'condition.white',
} as const satisfies Record<Exclude<ConditionValue, boolean> | 'true' | 'false', MessageKey>

export const sensorLabel = (s: SensorId): string => t(SENSOR_LABELS[s])
const isSensorId = (s: string): s is SensorId => SENSORS.some((x) => x === s)
export const actionLabel = (a: ActionId): string => t(ACTION_LABELS[a])
export const conditionLabel = (v: ConditionValue): string =>
  t(CONDITION_LABELS[String(v) as keyof typeof CONDITION_LABELS])

export function stateName(a: Automaton, id: string): string {
  if (id === STOP_STATE_ID) return t('program.stop')
  return a.states.find((s) => s.id === id)?.name ?? id
}

/**
 * `data-guide` key of a rule control (PD-013): state and rule by position, as the level guides
 * address them.
 */
export function ruleGuideKey(
  a: Automaton,
  transitionId: string,
  kind: 'condition' | 'action' | 'target',
  sensor?: SensorId,
): string | undefined {
  const transition = a.transitions.find((x) => x.id === transitionId)
  if (transition === undefined) return undefined
  const state = a.states.findIndex((s) => s.id === transition.from)
  const rule = ruleNumber(a, transition) - 1
  return `${kind}-${String(state)}-${String(rule)}${sensor === undefined ? '' : `-${sensor}`}`
}

/** 1-based number of a rule within its source state, in table order. */
export function ruleNumber(a: Automaton, transition: Transition): number {
  return a.transitions.filter((x) => x.from === transition.from).indexOf(transition) + 1
}

export function ruleLabel(a: Automaton, transitionId: string): string {
  const transition = a.transitions.find((x) => x.id === transitionId)
  if (transition === undefined) return transitionId
  return t('program.ruleIn', { n: ruleNumber(a, transition), state: stateName(a, transition.from) })
}

/** Short condition summary, e.g. "Felsen vorne: ja · Auf Bambus: egal" or "immer". */
export function conditionSummary(a: Automaton, transition: Transition): string {
  const state = a.states.find((s) => s.id === transition.from)
  const parts = (state?.selectedSensors ?? [])
    .map((s) => ({ s, v: transition.conditions[s] ?? 'any' }))
    .filter(({ v }) => v !== 'any')
    .map(({ s, v }) => `${sensorLabel(s)}: ${conditionLabel(v)}`)
  return parts.length === 0 ? t('program.always') : parts.join(' · ')
}

export function actionSummary(transition: Transition): string {
  return transition.actions.length === 0
    ? t('program.noActions')
    : transition.actions.map(actionLabel).join(', ')
}

/**
 * A whole rule as one sentence, the accessible name of a rule shown as text (concept §6.1):
 * „Regel 2 von „Entlang“: wenn Felsen links nein, dann Links drehen, weiter mit „Hindurch“, gesperrt“.
 */
export function ruleSentence(a: Automaton, transition: Transition, locked: boolean): string {
  const state = a.states.find((s) => s.id === transition.from)
  const conditions = (state?.selectedSensors ?? [])
    .map((s) => ({ s, v: transition.conditions[s] ?? 'any' }))
    .filter(({ v }) => v !== 'any')
    .map(({ s, v }) => t('programLocks.conditionPart', { sensor: sensorLabel(s), value: conditionLabel(v) }))
  const params = {
    n: ruleNumber(a, transition),
    state: stateName(a, transition.from),
    actions: actionSummary(transition),
    target: stateName(a, transition.to),
  }
  const text =
    conditions.length === 0
      ? t('programLocks.ruleSentenceAlways', params)
      : t('programLocks.ruleSentence', { ...params, conditions: conditions.join(t('programLocks.and')) })
  return locked ? t('programLocks.withLocked', { text }) : text
}

/** Diagnostic text with names instead of ids (state names, "Regel 2 in „Start“"). */
/**
 * The missing case of `INCOMPLETE_COVERAGE` in words a child understands (tester feedback #18,
 * ADR-103): „Was soll der Panda tun bei „Felsen vorne: ja“? Dafür fehlt eine Regel.“
 */
function missingCaseText(a: Automaton, d: Diagnostic): string | undefined {
  const { missing, moreCount } = d.params
  if (typeof missing !== 'string') return undefined
  const parts = decodeCase(missing)
  if (parts === undefined) return undefined
  const state = stateName(a, d.target.id ?? '')
  if (parts.length === 0) return t('program.missingAllRules', { state })
  const text = parts.map(([sensor, value]) => `${sensorLabel(sensor)}: ${conditionLabel(value)}`).join(' · ')
  const more = typeof moreCount === 'number' ? moreCount : 0
  return more > 0
    ? tPlural('program.missingCaseMore', more, { state, case: text })
    : t('program.missingCase', { state, case: text })
}

/** Where a failing action happened (PD-049): „Schritt 3, Regel 1 in „Zustand 1“, 6. Aktion „Vorwärts““. */
export function runErrorAt(a: Automaton, d: Diagnostic): string | undefined {
  const p = d.params
  if (typeof p.transitionId !== 'string' || typeof p.actionIndex !== 'number' || typeof p.step !== 'number')
    return undefined
  const action = a.transitions.find((x) => x.id === p.transitionId)?.actions[p.actionIndex]
  if (action === undefined) return undefined
  return t('runError.atAction', {
    step: p.step,
    rule: ruleLabel(a, p.transitionId),
    n: p.actionIndex + 1,
    action: actionLabel(action),
  })
}

export function describeDiagnostic(a: Automaton, d: Diagnostic): DiagnosticText {
  if (d.code === 'INCOMPLETE_COVERAGE') {
    const text = formatDiagnostic(d)
    return { title: text.title, detail: missingCaseText(a, d) ?? text.detail }
  }
  const p = d.params
  // Patterns (PD-081): the parser's error and the differing word in words.
  if (d.code === 'PATTERN_INCOMPLETE')
    return formatDiagnostic(d, { reason: patternErrorMessage(String(p.reason)) })
  if (d.code === 'PATTERN_LANGUAGE_DIFFERS') {
    return { title: formatDiagnostic(d).title, detail: differsText(String(p.word), p.fits === true) }
  }
  if (d.code === 'GIVEN_LANGUAGE_DIFFERS') {
    return {
      title: formatDiagnostic(d).title,
      detail: givenDiffersText(String(p.word), p.fits === true, p.pattern === true),
    }
  }
  const extra: Record<string, string> = {}
  const at = runErrorAt(a, d)
  if (at !== undefined) extra.at = at
  if (typeof p.stateId === 'string') extra.stateId = t('ui.quoted', { text: stateName(a, p.stateId) })
  if (typeof p.first === 'string') extra.first = ruleLabel(a, p.first)
  if (typeof p.second === 'string') extra.second = ruleLabel(a, p.second)
  if (typeof p.sensor === 'string' && isSensorId(p.sensor))
    extra.sensor = t('ui.quoted', { text: sensorLabel(p.sensor) })
  if (typeof p.transitionIds === 'string') {
    extra.transitionIds = p.transitionIds
      .split(',')
      .map((id) => ruleLabel(a, id))
      .join(', ')
  }
  return formatDiagnostic(d, extra)
}

/** Diagnostics that concern a given state or one of its rules. */
export function diagnosticsFor(
  a: Automaton,
  diagnostics: readonly Diagnostic[],
  stateId: string,
): Diagnostic[] {
  const ruleIds = new Set(a.transitions.filter((x) => x.from === stateId).map((x) => x.id))
  return diagnostics.filter(
    (d) =>
      (d.target.kind === 'state' && d.target.id === stateId) ||
      (d.target.kind === 'transition' && d.target.id !== undefined && ruleIds.has(d.target.id)),
  )
}

/** Rules involved in an overlap error (for marking rows and edges). */
export function overlappingRules(diagnostics: readonly Diagnostic[]): Set<string> {
  const ids = new Set<string>()
  for (const d of diagnostics) {
    if (d.code !== 'OVERLAPPING_TRANSITIONS') continue
    if (typeof d.params.first === 'string') ids.add(d.params.first)
    if (typeof d.params.second === 'string') ids.add(d.params.second)
  }
  return ids
}
