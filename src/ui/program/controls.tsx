// Form controls shared by the transition table and the graph details panel (one model, ADR-009).
import { useId, useState } from 'react'
import { LIMITS, STOP_STATE_ID } from '../../core/limits'
import {
  ACTIONS,
  SENSORS,
  type ActionId,
  type Automaton,
  type ConditionValue,
  type SensorId,
} from '../../core/types'
import { exclusiveSensorOf, sensorDomain } from '../../core/sensors'
import { t } from '../../i18n'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import { Icon } from '../icons'
import { actionLabel, conditionLabel, ruleGuideKey, ruleLabel, sensorLabel, stateName } from './labels'

/** Value of the choice "+ Neuer Zustand" in target selects (never a state id: ids are s1, s2 …). */
export const NEW_STATE = '__new_state__'

const conditionValues = (sensor: SensorId): readonly ConditionValue[] => [...sensorDomain(sensor), 'any']

export function StateNameInput({
  store,
  automaton,
  stateId,
}: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  stateId: string
}) {
  const current = stateName(automaton, stateId)
  // Draft follows external renames (undo, other view) without an effect: reset during render.
  const [draft, setDraft] = useState({ value: current, source: current })
  if (draft.source !== current) setDraft({ value: current, source: current })
  const value = draft.value
  const setValue = (next: string) => {
    setDraft({ value: next, source: current })
  }
  const commitName = () => {
    if (value.trim() !== current) store.getState().renameState(stateId, value)
    else setValue(current)
  }
  return (
    <input
      className="state-name-input"
      data-guide={`stateName-${String(automaton.states.findIndex((s) => s.id === stateId))}`}
      value={value}
      maxLength={40}
      aria-label={t('program.stateNameFor', { state: current })}
      onChange={(e) => {
        setValue(e.target.value)
      }}
      onBlur={commitName}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commitName()
        if (e.key === 'Escape') setValue(current)
      }}
    />
  )
}

export function SensorPicker({
  store,
  automaton,
  stateId,
}: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  stateId: string
}) {
  const state = automaton.states.find((s) => s.id === stateId)
  const hideBlossomKind = useProgramEditor(store, (s) => s.hideBlossomKind === true)
  const available = useProgramEditor(store, (s) => s.availableSensors)
  const hintId = useId()
  if (state === undefined) return null
  // Only the sensors introduced so far on the learning path (ADR-045); "Blüte?" only where white
  // blossoms are in play. A sensor a state already uses always stays, so it can be switched off.
  const sensors = SENSORS.filter(
    (s) =>
      state.selectedSensors.includes(s) ||
      ((available === undefined || available.includes(s)) && (s !== 'blossomKind' || !hideBlossomKind)),
  )
  // No sensor yet in this level: no sensor section at all.
  if (sensors.length === 0) return null
  const lockedSensor = sensors.find((s) => {
    const other = exclusiveSensorOf(s)
    return other !== undefined && state.selectedSensors.includes(other)
  })
  const lockedHint =
    lockedSensor === undefined
      ? undefined
      : t('program.exclusiveSensorHint', {
          first: sensorLabel('onBlossom'),
          second: sensorLabel('blossomKind'),
        })
  return (
    <fieldset className="sensor-picker">
      <legend>
        <span aria-hidden="true">{t('program.sensors')}</span>
        <span className="visually-hidden">{t('program.sensorsOf', { state: state.name })}</span>
      </legend>
      {sensors.map((sensor) => {
        // "Auf Blüte" and "Blüte?" exclude each other; the chip of the other one is locked.
        const other = exclusiveSensorOf(sensor)
        const locked = other !== undefined && state.selectedSensors.includes(other)
        return (
          <label
            key={sensor}
            className={`check-chip${locked ? ' is-locked' : ''}`}
            data-guide={`sensor-${String(automaton.states.indexOf(state))}-${sensor}`}
          >
            <input
              type="checkbox"
              checked={state.selectedSensors.includes(sensor)}
              disabled={locked}
              aria-describedby={locked ? `${hintId}-${sensor}` : undefined}
              onChange={() => {
                store.getState().toggleSensor(stateId, sensor)
              }}
            />
            <span>{sensorLabel(sensor)}</span>
            {locked && (
              <span id={`${hintId}-${sensor}`} className="visually-hidden">
                {t('program.exclusiveSensor', { other: sensorLabel(other) })}
              </span>
            )}
          </label>
        )
      })}
      {lockedHint !== undefined && <p className="sensor-hint muted">{lockedHint}</p>}
    </fieldset>
  )
}

export function ConditionSelect(props: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  transitionId: string
  sensor: SensorId
  value: ConditionValue
}) {
  return (
    <select
      className={`condition-select value-${String(props.value)}`}
      data-guide={ruleGuideKey(props.automaton, props.transitionId, 'condition', props.sensor)}
      value={String(props.value)}
      aria-label={t('program.conditionFor', {
        sensor: sensorLabel(props.sensor),
        rule: ruleLabel(props.automaton, props.transitionId),
      })}
      onChange={(e) => {
        const value = conditionValues(props.sensor).find((v) => String(v) === e.target.value)
        if (value !== undefined) props.store.getState().setCondition(props.transitionId, props.sensor, value)
      }}
    >
      {conditionValues(props.sensor).map((v) => (
        <option key={String(v)} value={String(v)}>
          {conditionLabel(v)}
        </option>
      ))}
    </select>
  )
}

export function TargetSelect({
  store,
  automaton,
  transitionId,
}: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  transitionId: string
}) {
  const transition = automaton.transitions.find((x) => x.id === transitionId)
  if (transition === undefined) return null
  return (
    <select
      className="target-select"
      data-guide={ruleGuideKey(automaton, transitionId, 'target')}
      value={transition.to}
      aria-label={t('program.targetFor', { rule: ruleLabel(automaton, transitionId) })}
      onChange={(e) => {
        if (e.target.value === NEW_STATE) store.getState().setTargetToNewState(transitionId)
        else store.getState().setTarget(transitionId, e.target.value)
      }}
    >
      {automaton.states.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
      <option value={STOP_STATE_ID}>{t('program.stop')}</option>
      <option value={NEW_STATE}>{t('program.newStateTarget')}</option>
    </select>
  )
}

/**
 * The actions of a rule (PD-011): one choice per action, run in this order as one step, and an
 * empty choice that adds the next one ("keine Aktion" while the rule has none). Choosing "keine
 * Aktion" or "entfernen" removes an action. Levels that allow one action per rule hide the extra
 * choice; rules with more actions than allowed offer a one-click split into single steps.
 */
export function ActionSelect({
  store,
  automaton,
  transitionId,
}: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  transitionId: string
}) {
  const max = useProgramEditor(store, (s) => s.rules?.maxActionsPerRule) ?? LIMITS.actionsPerTransitionMax
  const transition = automaton.transitions.find((x) => x.id === transitionId)
  if (transition === undefined) return null
  const rule = ruleLabel(automaton, transitionId)
  const s = () => store.getState()
  const { actions } = transition
  const key = (index: number) => {
    const base = ruleGuideKey(automaton, transitionId, 'action')
    return base === undefined ? undefined : `${base}-${String(index)}`
  }
  const choose = (index: number, value: string) => {
    s().setActionAt(transitionId, index, ACTIONS.find((a) => a === value) satisfies ActionId | undefined)
  }
  return (
    <div className="action-cell">
      {actions.map((action, index) => (
        <select
          // Position and value: a removed action never hands its select to the next one.
          key={`${String(index)}-${action}`}
          className="action-select"
          data-guide={key(index)}
          value={action}
          aria-label={
            index === 0 ? t('program.actionFor', { rule }) : t('program.actionNFor', { n: index + 1, rule })
          }
          onChange={(e) => {
            choose(index, e.target.value)
          }}
        >
          <option value="">{index === 0 ? t('program.noActions') : t('program.removeAction')}</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {actionLabel(a)}
            </option>
          ))}
        </select>
      ))}
      {actions.length < max && (
        <select
          className={`action-select is-empty${actions.length > 0 ? ' is-add' : ''}`}
          data-guide={key(actions.length)}
          value=""
          aria-label={
            actions.length === 0 ? t('program.actionFor', { rule }) : t('program.addActionFor', { rule })
          }
          onChange={(e) => {
            choose(actions.length, e.target.value)
          }}
        >
          <option value="">{actions.length === 0 ? t('program.noActions') : t('program.addAction')}</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {actionLabel(a)}
            </option>
          ))}
        </select>
      )}
      {actions.length > max && (
        <div className="split-actions">
          <p>{t('program.tooManyActions', { count: actions.length })}</p>
          <button
            type="button"
            className="tool-button"
            aria-label={t('program.splitActionsFor', { rule })}
            onClick={() => {
              s().splitActions(transitionId)
            }}
          >
            <Icon name="split" />
            <span>{t('program.splitActions')}</span>
          </button>
        </div>
      )}
    </div>
  )
}
