// Form controls shared by the transition table and the graph details panel (one model, ADR-009).
import { useId, useState } from 'react'
import { STOP_STATE_ID } from '../../core/limits'
import {
  ACTIONS,
  SENSORS,
  type ActionId,
  type Automaton,
  type ConditionValue,
  type SensorId,
} from '../../core/types'
import { t } from '../../i18n'
import type { ProgramEditorStoreApi } from '../../state/hooks'
import { Icon } from '../icons'
import { actionLabel, conditionLabel, ruleLabel, sensorLabel, stateName } from './labels'

const CONDITION_VALUES: readonly ConditionValue[] = [true, false, 'any']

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
  if (state === undefined) return null
  return (
    <fieldset className="sensor-picker">
      <legend>{t('program.sensorsOf', { state: state.name })}</legend>
      {SENSORS.map((sensor) => (
        <label key={sensor} className="check-chip">
          <input
            type="checkbox"
            checked={state.selectedSensors.includes(sensor)}
            onChange={() => {
              store.getState().toggleSensor(stateId, sensor)
            }}
          />
          <span>{sensorLabel(sensor)}</span>
        </label>
      ))}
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
      value={String(props.value)}
      aria-label={t('program.conditionFor', {
        sensor: sensorLabel(props.sensor),
        rule: ruleLabel(props.automaton, props.transitionId),
      })}
      onChange={(e) => {
        const raw = e.target.value
        props.store
          .getState()
          .setCondition(props.transitionId, props.sensor, raw === 'any' ? 'any' : raw === 'true')
      }}
    >
      {CONDITION_VALUES.map((v) => (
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
      value={transition.to}
      aria-label={t('program.targetFor', { rule: ruleLabel(automaton, transitionId) })}
      onChange={(e) => {
        store.getState().setTarget(transitionId, e.target.value)
      }}
    >
      {automaton.states.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
      <option value={STOP_STATE_ID}>{t('program.stop')}</option>
    </select>
  )
}

export function ActionListEditor({
  store,
  automaton,
  transitionId,
}: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  transitionId: string
}) {
  const transition = automaton.transitions.find((x) => x.id === transitionId)
  const addId = useId()
  if (transition === undefined) return null
  const rule = ruleLabel(automaton, transitionId)
  const s = () => store.getState()
  return (
    <div className="action-list">
      {transition.actions.length === 0 ? (
        <p className="muted">{t('program.noActions')}</p>
      ) : (
        <ol>
          {transition.actions.map((action, index) => (
            <li key={`${String(index)}-${action}`} className="action-item">
              <span>{actionLabel(action)}</span>
              <span className="action-buttons">
                <button
                  type="button"
                  className="mini-button"
                  disabled={index === 0}
                  aria-label={t('program.moveActionUp', { action: actionLabel(action) })}
                  title={t('program.moveActionUp', { action: actionLabel(action) })}
                  onClick={() => {
                    s().moveAction(transitionId, index, index - 1)
                  }}
                >
                  <Icon name="arrowUp" />
                </button>
                <button
                  type="button"
                  className="mini-button"
                  disabled={index === transition.actions.length - 1}
                  aria-label={t('program.moveActionDown', { action: actionLabel(action) })}
                  title={t('program.moveActionDown', { action: actionLabel(action) })}
                  onClick={() => {
                    s().moveAction(transitionId, index, index + 1)
                  }}
                >
                  <Icon name="arrowDown" />
                </button>
                <button
                  type="button"
                  className="mini-button"
                  aria-label={t('program.removeAction', { action: actionLabel(action) })}
                  title={t('program.removeAction', { action: actionLabel(action) })}
                  onClick={() => {
                    s().removeAction(transitionId, index)
                  }}
                >
                  <Icon name="close" />
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}
      <select
        id={addId}
        className="add-action"
        value=""
        aria-label={t('program.addActionFor', { rule })}
        onChange={(e) => {
          const action = ACTIONS.find((a) => a === e.target.value)
          if (action !== undefined) s().appendAction(transitionId, action satisfies ActionId)
        }}
      >
        <option value="">{t('program.addActionPlaceholder')}</option>
        {ACTIONS.map((a) => (
          <option key={a} value={a}>
            {actionLabel(a)}
          </option>
        ))}
      </select>
    </div>
  )
}
